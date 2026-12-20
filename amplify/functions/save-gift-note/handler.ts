import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { ddb, GetCommand, PutCommand, UpdateCommand } from '../shared/ddb';
import {
  checkRateLimit,
  getAuthenticatedCaller,
  jsonResponse,
  logger,
  parseJsonBody,
  sanitizePlainText,
} from '../shared/security';
import type {
  AssignmentRecord,
  ExchangeRecord,
  GiftNoteRecord,
  ParticipantRecord,
  SignatureMode,
} from '../shared/types';
import { exchangeIdParamSchema, saveGiftNoteSchema } from '../shared/validation';

const EXCHANGE_TABLE = process.env.EXCHANGE_TABLE_NAME!;
const PARTICIPANT_TABLE = process.env.PARTICIPANT_TABLE_NAME!;
const ASSIGNMENT_TABLE = process.env.ASSIGNMENT_TABLE_NAME!;
const GIFT_NOTE_TABLE = process.env.GIFT_NOTE_TABLE_NAME!;

function resolveEffectiveSignature(
  policy: ExchangeRecord['letterSignaturePolicy'],
  requested: SignatureMode,
): SignatureMode {
  if (policy === 'ALWAYS_ANONYMOUS') return 'ANONYMOUS';
  if (policy === 'ALWAYS_REVEAL') return 'REVEAL';
  return requested;
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const caller = getAuthenticatedCaller(event);
  if (!caller) return jsonResponse(401, { error: 'Unauthorized' });

  const method = event.requestContext.http.method;
  const idCheck = exchangeIdParamSchema.safeParse({ exchangeId: event.pathParameters?.exchangeId });
  if (!idCheck.success) return jsonResponse(400, { error: 'Invalid exchangeId' });
  const { exchangeId } = idCheck.data;

  const [exRes, meRes, assignRes] = await Promise.all([
    ddb.send(new GetCommand({ TableName: EXCHANGE_TABLE, Key: { id: exchangeId } })),
    ddb.send(
      new GetCommand({
        TableName: PARTICIPANT_TABLE,
        Key: { id: `${exchangeId}#${caller.userId}` },
      }),
    ),
    ddb.send(
      new GetCommand({ TableName: ASSIGNMENT_TABLE, Key: { exchangeId, giverId: caller.userId } }),
    ),
  ]);

  const exchange = exRes.Item as ExchangeRecord | undefined;
  const me = meRes.Item as ParticipantRecord | undefined;
  if (!exchange) return jsonResponse(404, { error: 'Exchange not found' });
  if (!me || me.status !== 'ACTIVE') {
    return jsonResponse(403, { error: 'Not an active participant in this exchange' });
  }

  const assignment = assignRes.Item as AssignmentRecord | undefined;

  if (method === 'GET') {
    if (!assignment) {
      return jsonResponse(200, {
        note: null,
        letterSignaturePolicy: exchange.letterSignaturePolicy ?? 'GIVER_CHOICE',
        locked: false,
      });
    }
    const noteRes = await ddb.send(
      new GetCommand({ TableName: GIFT_NOTE_TABLE, Key: { exchangeId, giverId: caller.userId } }),
    );
    const note = (noteRes.Item as GiftNoteRecord | undefined) ?? null;
    const isRevealOpen =
      exchange.status === 'REVEAL_OPEN' ||
      exchange.status === 'CLOSED' ||
      Boolean(exchange.revealOpenAt && Date.now() >= Date.parse(exchange.revealOpenAt));

    return jsonResponse(200, {
      note: note
        ? {
            body: note.body,
            signatureMode: note.signatureMode,
            giftDescription: note.giftDescription ?? '',
            status: note.status,
            thankYouText: note.thankYouText,
            thankYouAt: note.thankYouAt,
            needsReaddressing: Boolean(note.needsReaddressing),
            updatedAt: note.updatedAt,
          }
        : null,
      letterSignaturePolicy: exchange.letterSignaturePolicy ?? 'GIVER_CHOICE',
      locked: isRevealOpen,
    });
  }

  if (method === 'PUT') {
    if (!checkRateLimit(`save-note:${caller.userId}`, 25, 60_000)) {
      return jsonResponse(429, { error: 'Too many save requests. Please slow down.' });
    }

    if (
      exchange.status === 'REVEAL_OPEN' ||
      exchange.status === 'CLOSED' ||
      (exchange.revealOpenAt && Date.now() >= Date.parse(exchange.revealOpenAt))
    ) {
      return jsonResponse(403, {
        error: 'Gifts are already open; Santa letters can no longer be edited.',
      });
    }

    if (exchange.status !== 'DRAWN' || !assignment) {
      return jsonResponse(409, {
        error: 'Draw must be completed before writing your Santa letter.',
      });
    }

    const rawBody = parseJsonBody(event);
    const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
    const parsed = saveGiftNoteSchema.safeParse({ ...bodyObj, exchangeId });
    if (!parsed.success) {
      return jsonResponse(400, { error: 'Invalid Santa letter', details: parsed.error.flatten() });
    }

    const cleanBody = sanitizePlainText(parsed.data.body);
    const cleanDescription = sanitizePlainText(parsed.data.giftDescription);
    const signatureMode = resolveEffectiveSignature(
      exchange.letterSignaturePolicy,
      parsed.data.signatureMode,
    );

    const existingRes = await ddb.send(
      new GetCommand({ TableName: GIFT_NOTE_TABLE, Key: { exchangeId, giverId: caller.userId } }),
    );
    const existing = existingRes.Item as GiftNoteRecord | undefined;
    const now = new Date().toISOString();

    const record: GiftNoteRecord = {
      exchangeId,
      giverId: caller.userId,
      // Server-side Assignment dictates receiverId; client never supplies it
      receiverId: assignment.receiverId,
      body: cleanBody,
      signatureMode,
      giftDescription: cleanDescription,
      status: parsed.data.status,
      needsReaddressing: false,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    const letterWritten = cleanBody.length > 0;
    await Promise.all([
      ddb.send(new PutCommand({ TableName: GIFT_NOTE_TABLE, Item: record })),
      ddb.send(
        new UpdateCommand({
          TableName: PARTICIPANT_TABLE,
          Key: { id: `${exchangeId}#${caller.userId}` },
          UpdateExpression: 'SET letterWritten = :lw',
          ExpressionAttributeValues: { ':lw': letterWritten },
        }),
      ),
    ]);

    logger.info('Santa letter saved', { exchangeId, letterWritten });
    return jsonResponse(200, {
      saved: true,
      letterWritten,
      signatureMode,
      updatedAt: now,
    });
  }

  return jsonResponse(404, { error: 'Route not found' });
};
