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
  generateInviteCode,
  getAuthenticatedCaller,
  jsonResponse,
  logger,
  parseJsonBody,
  pickRibbonColor,
  recordBusinessMetric,
} from '../shared/security';
import type { ExchangeRecord, ForbiddenPairRecord, ParticipantRecord } from '../shared/types';
import { createExchangeSchema, updateForbiddenPairsSchema } from '../shared/validation';

const EXCHANGE_TABLE = process.env.EXCHANGE_TABLE_NAME!;
const PARTICIPANT_TABLE = process.env.PARTICIPANT_TABLE_NAME!;
const FORBIDDEN_TABLE = process.env.FORBIDDEN_PAIR_TABLE_NAME!;
const AUDIT_TABLE = process.env.AUDIT_LOG_TABLE_NAME!;

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const caller = getAuthenticatedCaller(event);
  if (!caller) return jsonResponse(401, { error: 'Unauthorized' });

  const method = event.requestContext.http.method;
  const path = event.rawPath;
  const exchangeId = event.pathParameters?.exchangeId;

  // GET /exchanges -> list exchanges where caller participates
  if (method === 'GET' && !exchangeId) {
    const myMemberships = await ddb.send(
      new ScanCommand({
        TableName: PARTICIPANT_TABLE,
        FilterExpression: 'userId = :uid AND #st = :active',
        ExpressionAttributeNames: { '#st': 'status' },
        ExpressionAttributeValues: { ':uid': caller.userId, ':active': 'ACTIVE' },
      }),
    );
    const exchangeIds = [...new Set((myMemberships.Items ?? []).map((p) => String(p.exchangeId)))];
    const exchanges: ExchangeRecord[] = [];
    for (const id of exchangeIds) {
      const res = await ddb.send(new GetCommand({ TableName: EXCHANGE_TABLE, Key: { id } }));
      if (res.Item) exchanges.push(res.Item as ExchangeRecord);
    }
    return jsonResponse(200, { exchanges });
  }

  // GET /exchanges/{exchangeId} -> exchange overview (never exposes assignments)
  if (method === 'GET' && exchangeId) {
    const [exRes, partRes, forbRes, auditRes] = await Promise.all([
      ddb.send(new GetCommand({ TableName: EXCHANGE_TABLE, Key: { id: exchangeId } })),
      ddb.send(
        new QueryCommand({
          TableName: PARTICIPANT_TABLE,
          IndexName: 'participantsByExchange',
          KeyConditionExpression: 'exchangeId = :eid',
          ExpressionAttributeValues: { ':eid': exchangeId },
        }),
      ),
      ddb.send(
        new QueryCommand({
          TableName: FORBIDDEN_TABLE,
          IndexName: 'forbiddenPairsByExchange',
          KeyConditionExpression: 'exchangeId = :eid',
          ExpressionAttributeValues: { ':eid': exchangeId },
        }),
      ),
      ddb.send(
        new QueryCommand({
          TableName: AUDIT_TABLE,
          IndexName: 'auditLogsByExchange',
          KeyConditionExpression: 'exchangeId = :eid',
          ExpressionAttributeValues: { ':eid': exchangeId },
        }),
      ),
    ]);

    if (!exRes.Item) return jsonResponse(404, { error: 'Exchange not found' });
    const participants = (partRes.Items ?? []) as ParticipantRecord[];
    const isMember = participants.some((p) => p.userId === caller.userId && p.status === 'ACTIVE');
    if (!isMember) return jsonResponse(403, { error: 'Forbidden: not a member of this exchange' });

    const exchange = exRes.Item as ExchangeRecord;
    const isOrganizer = exchange.organizerId === caller.userId;

    return jsonResponse(200, {
      exchange: {
        ...exchange,
        // Only organizer sees inviteCode & forbiddenPairs
        inviteCode: isOrganizer ? exchange.inviteCode : undefined,
      },
      participants: participants.map((p) => ({
        id: p.id,
        exchangeId: p.exchangeId,
        userId: p.userId,
        displayName: p.displayName,
        email: isOrganizer ? p.email : undefined,
        city: p.city,
        status: p.status,
        wishlistReady: Boolean(p.wishlistReady),
        letterWritten: isOrganizer ? Boolean(p.letterWritten) : false,
        ribbonColor: p.ribbonColor,
        joinedAt: p.joinedAt,
      })),
      forbiddenPairs: isOrganizer ? ((forbRes.Items ?? []) as ForbiddenPairRecord[]) : [],
      auditLogs: auditRes.Items ?? [],
    });
  }

  // POST /exchanges -> create exchange + organizer participant + audit log
  if (method === 'POST' && !exchangeId) {
    if (!checkRateLimit(`create:${caller.userId}`, 10, 60_000)) {
      return jsonResponse(429, { error: 'Too many requests. Please try again in a minute.' });
    }
    const parsed = createExchangeSchema.safeParse(parseJsonBody(event));
    if (!parsed.success) {
      return jsonResponse(400, { error: 'Validation failed', details: parsed.error.flatten() });
    }

    const now = new Date().toISOString();
    const newExchangeId = randomUUID();
    const inviteCode = generateInviteCode();

    const exchange: ExchangeRecord = {
      id: newExchangeId,
      name: parsed.data.name,
      organizerId: caller.userId,
      budgetAmount: parsed.data.budgetAmount,
      currency: parsed.data.currency,
      exchangeDate: parsed.data.exchangeDate,
      inviteCode,
      status: 'OPEN',
      drawVersion: 0,
      singleCycleMode: parsed.data.singleCycleMode,
      letterSignaturePolicy: parsed.data.letterSignaturePolicy,
      revealOpenAt: parsed.data.revealOpenAt,
      createdAt: now,
    };

    const organizerParticipant: ParticipantRecord = {
      id: `${newExchangeId}#${caller.userId}`,
      exchangeId: newExchangeId,
      userId: caller.userId,
      displayName: parsed.data.displayName,
      email: caller.email,
      city: parsed.data.city,
      status: 'ACTIVE',
      wishlistReady: false,
      letterWritten: false,
      ribbonColor: pickRibbonColor(0),
      joinedAt: now,
    };

    await Promise.all([
      ddb.send(new PutCommand({ TableName: EXCHANGE_TABLE, Item: exchange })),
      ddb.send(new PutCommand({ TableName: PARTICIPANT_TABLE, Item: organizerParticipant })),
      ddb.send(
        new PutCommand({
          TableName: AUDIT_TABLE,
          Item: {
            id: randomUUID(),
            exchangeId: newExchangeId,
            eventType: 'EXCHANGE_CREATED',
            details: 'Exchange created by organizer.',
            timestamp: now,
          },
        }),
      ),
    ]);

    logger.info('Exchange created', { exchangeId: newExchangeId });
    recordBusinessMetric('ExchangeCreated');
    return jsonResponse(201, { exchange });
  }

  // POST /exchanges/{exchangeId}/rotate-invite -> revoke & regenerate invite code
  if (method === 'POST' && exchangeId && path.endsWith('/rotate-invite')) {
    const exRes = await ddb.send(
      new GetCommand({ TableName: EXCHANGE_TABLE, Key: { id: exchangeId } }),
    );
    const exchange = exRes.Item as ExchangeRecord | undefined;
    if (!exchange) return jsonResponse(404, { error: 'Exchange not found' });
    if (exchange.organizerId !== caller.userId) {
      return jsonResponse(403, { error: 'Only the organizer can rotate the invite code' });
    }
    const newCode = generateInviteCode();
    await ddb.send(
      new UpdateCommand({
        TableName: EXCHANGE_TABLE,
        Key: { id: exchangeId },
        UpdateExpression: 'SET inviteCode = :code',
        ExpressionAttributeValues: { ':code': newCode },
      }),
    );
    return jsonResponse(200, { inviteCode: newCode });
  }

  // PUT /exchanges/{exchangeId}/forbidden-pairs -> update off-limits pairs before draw
  if (method === 'PUT' && exchangeId && path.endsWith('/forbidden-pairs')) {
    const rawBody = parseJsonBody(event);
    const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
    const parsed = updateForbiddenPairsSchema.safeParse({ ...bodyObj, exchangeId });
    if (!parsed.success) {
      return jsonResponse(400, { error: 'Invalid forbidden pairs payload' });
    }
    const exRes = await ddb.send(
      new GetCommand({ TableName: EXCHANGE_TABLE, Key: { id: exchangeId } }),
    );
    const exchange = exRes.Item as ExchangeRecord | undefined;
    if (!exchange) return jsonResponse(404, { error: 'Exchange not found' });
    if (exchange.organizerId !== caller.userId) {
      return jsonResponse(403, { error: 'Only the organizer can update off-limits pairs' });
    }
    if (exchange.status !== 'OPEN') {
      return jsonResponse(409, { error: 'Cannot modify off-limits pairs after draw has started' });
    }

    const existing = await ddb.send(
      new QueryCommand({
        TableName: FORBIDDEN_TABLE,
        IndexName: 'forbiddenPairsByExchange',
        KeyConditionExpression: 'exchangeId = :eid',
        ExpressionAttributeValues: { ':eid': exchangeId },
      }),
    );
    const existingIds = new Set((existing.Items ?? []).map((i) => String(i.id)));
    const nextPairs = parsed.data.pairs.filter((p) => p.userAId !== p.userBId);

    for (const pair of nextPairs) {
      const sorted = [pair.userAId, pair.userBId].sort();
      const pairId = `${exchangeId}#${sorted[0]}#${sorted[1]}`;
      if (!existingIds.has(pairId)) {
        await ddb.send(
          new PutCommand({
            TableName: FORBIDDEN_TABLE,
            Item: {
              id: pairId,
              exchangeId,
              userAId: sorted[0],
              userBId: sorted[1],
            },
          }),
        );
      }
    }

    return jsonResponse(200, { updated: true, count: nextPairs.length });
  }

  return jsonResponse(404, { error: 'Route not found' });
};
