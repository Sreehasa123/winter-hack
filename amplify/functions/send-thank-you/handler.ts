import { randomUUID } from 'node:crypto';
import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import {
  ddb,
  GetCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
  UpdateCommand,
} from '../shared/ddb';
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
} from '../shared/types';
import { reportMessageSchema, sendThankYouSchema } from '../shared/validation';

const EXCHANGE_TABLE = process.env.EXCHANGE_TABLE_NAME!;
const PARTICIPANT_TABLE = process.env.PARTICIPANT_TABLE_NAME!;
const ASSIGNMENT_TABLE = process.env.ASSIGNMENT_TABLE_NAME!;
const GIFT_NOTE_TABLE = process.env.GIFT_NOTE_TABLE_NAME!;
const QUESTION_TABLE = process.env.GIFT_QUESTION_TABLE_NAME!;
const AUDIT_TABLE = process.env.AUDIT_LOG_TABLE_NAME!;

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const caller = getAuthenticatedCaller(event);
  if (!caller) return jsonResponse(401, { error: 'Unauthorized' });

  const path = event.rawPath;
  const rawBody = parseJsonBody(event);
  const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
  const exchangeId =
    event.pathParameters?.exchangeId ?? (bodyObj as Record<string, unknown>).exchangeId;

  if (typeof exchangeId !== 'string' || !exchangeId) {
    return jsonResponse(400, { error: 'Invalid exchangeId' });
  }

  const [exRes, meRes] = await Promise.all([
    ddb.send(new GetCommand({ TableName: EXCHANGE_TABLE, Key: { id: exchangeId } })),
    ddb.send(
      new GetCommand({
        TableName: PARTICIPANT_TABLE,
        Key: { id: `${exchangeId}#${caller.userId}` },
      }),
    ),
  ]);

  const exchange = exRes.Item as ExchangeRecord | undefined;
  const me = meRes.Item as ParticipantRecord | undefined;
  if (!exchange) return jsonResponse(404, { error: 'Exchange not found' });
  if (!me || me.status !== 'ACTIVE') {
    return jsonResponse(403, { error: 'Not an active participant in this exchange' });
  }

  // POST /exchanges/{exchangeId}/report -> abuse/profanity report without revealing sender
  if (path.endsWith('/report')) {
    if (!checkRateLimit(`report:${caller.userId}`, 10, 60_000)) {
      return jsonResponse(429, { error: 'Too many reports submitted. Please wait a minute.' });
    }
    const parsed = reportMessageSchema.safeParse({ ...bodyObj, exchangeId });
    if (!parsed.success) return jsonResponse(400, { error: 'Invalid report payload' });

    const now = new Date().toISOString();
    const cleanReason = sanitizePlainText(parsed.data.reason);

    if (parsed.data.targetType === 'QUESTION') {
      await ddb.send(
        new UpdateCommand({
          TableName: QUESTION_TABLE,
          Key: { id: parsed.data.targetId },
          UpdateExpression: 'SET reportedAt = :ts',
          ExpressionAttributeValues: { ':ts': now },
        }),
      );
    } else {
      const noteLookup = await ddb.send(
        new QueryCommand({
          TableName: GIFT_NOTE_TABLE,
          IndexName: 'giftNoteByReceiver',
          KeyConditionExpression: 'exchangeId = :eid AND receiverId = :rid',
          ExpressionAttributeValues: { ':eid': exchangeId, ':rid': caller.userId },
          Limit: 1,
        }),
      );
      const note = noteLookup.Items?.[0] as GiftNoteRecord | undefined;
      if (note) {
        await ddb.send(
          new UpdateCommand({
            TableName: GIFT_NOTE_TABLE,
            Key: { exchangeId, giverId: note.giverId },
            UpdateExpression: 'SET reportedAt = :ts, reportReason = :rs',
            ExpressionAttributeValues: { ':ts': now, ':rs': cleanReason },
          }),
        );
      }
    }

    await ddb.send(
      new PutCommand({
        TableName: AUDIT_TABLE,
        Item: {
          id: randomUUID(),
          exchangeId,
          eventType: 'MESSAGE_REPORTED',
          details: `A ${parsed.data.targetType.toLowerCase()} message was flagged for organizer review (${cleanReason}).`,
          timestamp: now,
        },
      }),
    );

    logger.warn('Message reported for moderation', {
      exchangeId,
      targetType: parsed.data.targetType,
    });
    return jsonResponse(200, { reported: true });
  }

  // POST /exchanges/{exchangeId}/thank-you
  if (!checkRateLimit(`thankyou:${caller.userId}`, 10, 60_000)) {
    return jsonResponse(429, { error: 'Too many thank-you requests. Please wait a minute.' });
  }

  const revealOpen =
    exchange.status === 'REVEAL_OPEN' ||
    exchange.status === 'CLOSED' ||
    Boolean(exchange.revealOpenAt && Date.now() >= Date.parse(exchange.revealOpenAt));
  if (!revealOpen) {
    return jsonResponse(403, { error: 'Thank-you notes open once gifts are revealed.' });
  }

  const parsed = sendThankYouSchema.safeParse({ ...bodyObj, exchangeId });
  if (!parsed.success) return jsonResponse(400, { error: 'Invalid thank-you note' });

  const cleanText = sanitizePlainText(parsed.data.thankYouText);
  const now = new Date().toISOString();

  const noteLookup = await ddb.send(
    new QueryCommand({
      TableName: GIFT_NOTE_TABLE,
      IndexName: 'giftNoteByReceiver',
      KeyConditionExpression: 'exchangeId = :eid AND receiverId = :rid',
      ExpressionAttributeValues: { ':eid': exchangeId, ':rid': caller.userId },
      Limit: 1,
    }),
  );

  let note = noteLookup.Items?.[0] as GiftNoteRecord | undefined;

  if (!note) {
    // Giver used default Santa note; look up giver via AssignmentTable so thank-you still reaches them
    const assignScan = await ddb.send(
      new ScanCommand({
        TableName: ASSIGNMENT_TABLE,
        FilterExpression: 'exchangeId = :eid AND receiverId = :rid',
        ExpressionAttributeValues: { ':eid': exchangeId, ':rid': caller.userId },
        Limit: 1,
      }),
    );
    const assign = assignScan.Items?.[0] as AssignmentRecord | undefined;
    if (!assign) return jsonResponse(404, { error: 'Could not locate gift assignment' });

    note = {
      exchangeId,
      giverId: assign.giverId,
      receiverId: caller.userId,
      body: '',
      signatureMode: 'ANONYMOUS',
      status: 'DELIVERED',
      thankYouText: cleanText,
      thankYouAt: now,
      createdAt: now,
      updatedAt: now,
      openedAt: now,
    };
    await ddb.send(new PutCommand({ TableName: GIFT_NOTE_TABLE, Item: note }));
  } else {
    await ddb.send(
      new UpdateCommand({
        TableName: GIFT_NOTE_TABLE,
        Key: { exchangeId, giverId: note.giverId },
        UpdateExpression: 'SET thankYouText = :txt, thankYouAt = :ts',
        ExpressionAttributeValues: { ':txt': cleanText, ':ts': now },
      }),
    );
  }

  logger.info('Thank-you note delivered through app', { exchangeId });
  return jsonResponse(200, { sent: true, thankYouAt: now });
};
