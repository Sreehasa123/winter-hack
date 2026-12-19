import { randomUUID } from 'node:crypto';
import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda';
import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { ddb, GetCommand, QueryCommand, TransactWriteCommand } from '../shared/ddb';
import { DrawInfeasibleError, generateDraw } from '../shared/drawAlgorithm';
import {
  getAuthenticatedCaller,
  jsonResponse,
  logger,
  parseJsonBody,
  recordBusinessMetric,
} from '../shared/security';
import type { ExchangeRecord, ForbiddenPairRecord, ParticipantRecord } from '../shared/types';
import { runDrawSchema } from '../shared/validation';

const EXCHANGE_TABLE = process.env.EXCHANGE_TABLE_NAME!;
const PARTICIPANT_TABLE = process.env.PARTICIPANT_TABLE_NAME!;
const FORBIDDEN_TABLE = process.env.FORBIDDEN_PAIR_TABLE_NAME!;
const ASSIGNMENT_TABLE = process.env.ASSIGNMENT_TABLE_NAME!;
const AUDIT_TABLE = process.env.AUDIT_LOG_TABLE_NAME!;
const NOTIFY_FN_NAME = process.env.SEND_NOTIFICATIONS_FN_NAME;

const lambdaClient = new LambdaClient({});

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const caller = getAuthenticatedCaller(event);
  if (!caller) return jsonResponse(401, { error: 'Unauthorized' });

  const rawBody = parseJsonBody(event);
  const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
  const exchangeId =
    event.pathParameters?.exchangeId ?? (bodyObj as Record<string, unknown>).exchangeId;
  const parsed = runDrawSchema.safeParse({ ...bodyObj, exchangeId });
  if (!parsed.success) {
    return jsonResponse(400, { error: 'Invalid draw request' });
  }

  const exRes = await ddb.send(
    new GetCommand({ TableName: EXCHANGE_TABLE, Key: { id: parsed.data.exchangeId } }),
  );
  const exchange = exRes.Item as ExchangeRecord | undefined;
  if (!exchange) return jsonResponse(404, { error: 'Exchange not found' });
  if (exchange.organizerId !== caller.userId) {
    return jsonResponse(403, { error: 'Only the exchange organizer can run the draw' });
  }
  if (exchange.status !== 'OPEN') {
    return jsonResponse(409, { error: 'Draw has already been completed for this exchange' });
  }

  const [partRes, forbRes] = await Promise.all([
    ddb.send(
      new QueryCommand({
        TableName: PARTICIPANT_TABLE,
        IndexName: 'participantsByExchange',
        KeyConditionExpression: 'exchangeId = :eid',
        ExpressionAttributeValues: { ':eid': exchange.id },
      }),
    ),
    ddb.send(
      new QueryCommand({
        TableName: FORBIDDEN_TABLE,
        IndexName: 'forbiddenPairsByExchange',
        KeyConditionExpression: 'exchangeId = :eid',
        ExpressionAttributeValues: { ':eid': exchange.id },
      }),
    ),
  ]);

  const activeParticipants = ((partRes.Items ?? []) as ParticipantRecord[]).filter(
    (p) => p.status === 'ACTIVE',
  );
  const forbiddenPairs = (forbRes.Items ?? []) as ForbiddenPairRecord[];
  const singleCycleMode = parsed.data.singleCycleMode ?? exchange.singleCycleMode;

  let draw;
  try {
    draw = generateDraw(
      activeParticipants.map((p) => p.userId),
      forbiddenPairs,
      { singleCycleMode },
    );
  } catch (err) {
    if (err instanceof DrawInfeasibleError) {
      return jsonResponse(422, {
        error: err.message,
        blockingParticipantIds: err.blockingParticipantIds,
      });
    }
    throw err;
  }

  const now = new Date().toISOString();
  const nextVersion = exchange.drawVersion + 1;

  // Atomic transaction: update Exchange status + write all encrypted Assignment records + AuditLog
  const transactItems = [
    {
      Update: {
        TableName: EXCHANGE_TABLE,
        Key: { id: exchange.id },
        UpdateExpression: 'SET #st = :drawn, drawVersion = :ver, singleCycleMode = :scm',
        ConditionExpression: '#st = :open AND drawVersion = :prevVer',
        ExpressionAttributeNames: { '#st': 'status' },
        ExpressionAttributeValues: {
          ':drawn': 'DRAWN',
          ':open': 'OPEN',
          ':ver': nextVersion,
          ':prevVer': exchange.drawVersion,
          ':scm': singleCycleMode,
        },
      },
    },
    ...Object.entries(draw.assignments).map(([giverId, receiverId]) => ({
      Put: {
        TableName: ASSIGNMENT_TABLE,
        Item: {
          exchangeId: exchange.id,
          giverId,
          receiverId,
          drawVersion: nextVersion,
          updatedAt: now,
        },
      },
    })),
    {
      Put: {
        TableName: AUDIT_TABLE,
        Item: {
          id: randomUUID(),
          exchangeId: exchange.id,
          eventType: 'DRAW_COMPLETED',
          details: `Draw completed for ${activeParticipants.length} active participants (v${nextVersion}).`,
          timestamp: now,
        },
      },
    },
  ];

  await ddb.send(new TransactWriteCommand({ TransactItems: transactItems }));

  if (NOTIFY_FN_NAME) {
    await lambdaClient.send(
      new InvokeCommand({
        FunctionName: NOTIFY_FN_NAME,
        InvocationType: 'Event',
        Payload: Buffer.from(
          JSON.stringify({
            exchangeId: exchange.id,
            type: 'DRAW_READY',
            exchangeName: exchange.name,
            recipientEmails: activeParticipants.map((p) => p.email),
          }),
        ),
      }),
    );
  }

  logger.info('Secret Santa draw completed', {
    exchangeId: exchange.id,
    participantCount: activeParticipants.length,
    drawVersion: nextVersion,
  });
  recordBusinessMetric('DrawCompleted');

  // Never return pairings to organizer or client
  return jsonResponse(200, {
    success: true,
    status: 'DRAWN',
    drawVersion: nextVersion,
    participantCount: activeParticipants.length,
  });
};
