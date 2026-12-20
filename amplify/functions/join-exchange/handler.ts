import { randomUUID } from 'node:crypto';
import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { ddb, GetCommand, PutCommand, QueryCommand } from '../shared/ddb';
import {
  checkRateLimit,
  getAuthenticatedCaller,
  jsonResponse,
  logger,
  parseJsonBody,
  pickRibbonColor,
  recordBusinessMetric,
} from '../shared/security';
import type { ExchangeRecord, ParticipantRecord } from '../shared/types';
import { joinExchangeSchema } from '../shared/validation';

const EXCHANGE_TABLE = process.env.EXCHANGE_TABLE_NAME!;
const PARTICIPANT_TABLE = process.env.PARTICIPANT_TABLE_NAME!;
const AUDIT_TABLE = process.env.AUDIT_LOG_TABLE_NAME!;

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const caller = getAuthenticatedCaller(event);
  if (!caller) return jsonResponse(401, { error: 'Unauthorized' });

  // Strict rate limit to prevent invite code brute forcing
  if (!checkRateLimit(`join:${caller.userId}`, 8, 60_000)) {
    return jsonResponse(429, { error: 'Too many join attempts. Please wait a minute.' });
  }

  const parsed = joinExchangeSchema.safeParse(parseJsonBody(event));
  if (!parsed.success) {
    return jsonResponse(400, { error: 'Invalid invite details', details: parsed.error.flatten() });
  }

  const exLookup = await ddb.send(
    new QueryCommand({
      TableName: EXCHANGE_TABLE,
      IndexName: 'exchangeByInviteCode',
      KeyConditionExpression: 'inviteCode = :code',
      ExpressionAttributeValues: { ':code': parsed.data.inviteCode },
      Limit: 1,
    }),
  );

  const exchange = exLookup.Items?.[0] as ExchangeRecord | undefined;
  if (!exchange) {
    return jsonResponse(404, { error: 'Invite code not found or revoked' });
  }

  if (exchange.status !== 'OPEN') {
    return jsonResponse(409, { error: 'This exchange has already completed its draw' });
  }

  const participantId = `${exchange.id}#${caller.userId}`;
  const existing = await ddb.send(
    new GetCommand({ TableName: PARTICIPANT_TABLE, Key: { id: participantId } }),
  );
  if (existing.Item && (existing.Item as ParticipantRecord).status === 'ACTIVE') {
    return jsonResponse(200, { exchange, alreadyJoined: true });
  }

  const currentParticipants = await ddb.send(
    new QueryCommand({
      TableName: PARTICIPANT_TABLE,
      IndexName: 'participantsByExchange',
      KeyConditionExpression: 'exchangeId = :eid',
      ExpressionAttributeValues: { ':eid': exchange.id },
    }),
  );

  const now = new Date().toISOString();
  const participant: ParticipantRecord = {
    id: participantId,
    exchangeId: exchange.id,
    userId: caller.userId,
    displayName: parsed.data.displayName,
    email: caller.email,
    city: parsed.data.city,
    status: 'ACTIVE',
    wishlistReady: false,
    letterWritten: false,
    ribbonColor: pickRibbonColor((currentParticipants.Items ?? []).length),
    joinedAt: now,
  };

  await Promise.all([
    ddb.send(new PutCommand({ TableName: PARTICIPANT_TABLE, Item: participant })),
    ddb.send(
      new PutCommand({
        TableName: AUDIT_TABLE,
        Item: {
          id: randomUUID(),
          exchangeId: exchange.id,
          eventType: 'PARTICIPANT_JOINED',
          details: 'A participant joined the exchange.',
          timestamp: now,
        },
      }),
    ),
  ]);

  logger.info('Participant joined exchange', { exchangeId: exchange.id });
  recordBusinessMetric('ParticipantJoined');

  return jsonResponse(200, { exchange, participantId });
};
