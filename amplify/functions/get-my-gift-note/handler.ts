import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { ddb, GetCommand, QueryCommand, UpdateCommand } from '../shared/ddb';
import { getAuthenticatedCaller, jsonResponse, logger } from '../shared/security';
import type { ExchangeRecord, GiftNoteRecord, ParticipantRecord } from '../shared/types';
import { exchangeIdParamSchema } from '../shared/validation';

const EXCHANGE_TABLE = process.env.EXCHANGE_TABLE_NAME!;
const PARTICIPANT_TABLE = process.env.PARTICIPANT_TABLE_NAME!;
const GIFT_NOTE_TABLE = process.env.GIFT_NOTE_TABLE_NAME!;

const DEFAULT_SANTA_NOTE = 'Merry Christmas! Your Secret Santa picked this with love.';

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const caller = getAuthenticatedCaller(event);
  if (!caller) return jsonResponse(401, { error: 'Unauthorized' });

  const idCheck = exchangeIdParamSchema.safeParse({ exchangeId: event.pathParameters?.exchangeId });
  if (!idCheck.success) return jsonResponse(400, { error: 'Invalid exchangeId' });
  const { exchangeId } = idCheck.data;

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

  const scheduledReached = Boolean(
    exchange.status === 'DRAWN' &&
    exchange.revealOpenAt &&
    Date.now() >= Date.parse(exchange.revealOpenAt),
  );
  const revealOpen =
    exchange.status === 'REVEAL_OPEN' || exchange.status === 'CLOSED' || scheduledReached;

  if (!revealOpen) {
    return jsonResponse(403, {
      error: 'Your Secret Santa has a surprise for you — gifts have not been opened yet.',
    });
  }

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
  const now = new Date().toISOString();

  if (!note || !note.body.trim()) {
    return jsonResponse(200, {
      body: DEFAULT_SANTA_NOTE,
      signatureMode: 'ANONYMOUS',
      signatureLabel: 'Your Secret Santa',
      giftDescription: note?.giftDescription ?? '',
      openedAt: note?.openedAt ?? now,
      thankYouText: note?.thankYouText,
      isDefaultNote: true,
    });
  }

  if (!note.openedAt) {
    await ddb.send(
      new UpdateCommand({
        TableName: GIFT_NOTE_TABLE,
        Key: { exchangeId, giverId: note.giverId },
        UpdateExpression: 'SET openedAt = :ts, #st = :deliv',
        ExpressionAttributeNames: { '#st': 'status' },
        ExpressionAttributeValues: { ':ts': now, ':deliv': 'DELIVERED' },
      }),
    );
  }

  let signatureLabel = 'Your Secret Santa';
  if (note.signatureMode === 'REVEAL') {
    const giverRes = await ddb.send(
      new GetCommand({
        TableName: PARTICIPANT_TABLE,
        Key: { id: `${exchangeId}#${note.giverId}` },
      }),
    );
    const giver = giverRes.Item as ParticipantRecord | undefined;
    if (giver?.displayName) signatureLabel = giver.displayName;
  }

  logger.info('Incoming Santa letter opened by recipient', {
    exchangeId,
    signatureMode: note.signatureMode,
  });

  // Never include giverId or giver name when signatureMode is ANONYMOUS
  return jsonResponse(200, {
    body: note.body,
    signatureMode: note.signatureMode,
    signatureLabel,
    giftDescription: note.giftDescription ?? '',
    openedAt: note.openedAt ?? now,
    thankYouText: note.thankYouText,
    isDefaultNote: false,
  });
};
