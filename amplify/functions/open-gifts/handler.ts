import { randomUUID } from 'node:crypto';
import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { ddb, GetCommand, PutCommand, UpdateCommand } from '../shared/ddb';
import {
  getAuthenticatedCaller,
  jsonResponse,
  logger,
  parseJsonBody,
  recordBusinessMetric,
} from '../shared/security';
import type { ExchangeRecord } from '../shared/types';
import { openGiftsSchema } from '../shared/validation';

const EXCHANGE_TABLE = process.env.EXCHANGE_TABLE_NAME!;
const AUDIT_TABLE = process.env.AUDIT_LOG_TABLE_NAME!;

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const caller = getAuthenticatedCaller(event);
  if (!caller) return jsonResponse(401, { error: 'Unauthorized' });

  const rawBody = parseJsonBody(event);
  const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
  const exchangeId =
    event.pathParameters?.exchangeId ?? (bodyObj as Record<string, unknown>).exchangeId;
  const parsed = openGiftsSchema.safeParse({ ...bodyObj, exchangeId });
  if (!parsed.success) return jsonResponse(400, { error: 'Invalid open-gifts request' });

  const exRes = await ddb.send(
    new GetCommand({ TableName: EXCHANGE_TABLE, Key: { id: parsed.data.exchangeId } }),
  );
  const exchange = exRes.Item as ExchangeRecord | undefined;
  if (!exchange) return jsonResponse(404, { error: 'Exchange not found' });
  if (exchange.organizerId !== caller.userId) {
    return jsonResponse(403, { error: 'Only the organizer can open the gifts' });
  }
  if (exchange.status === 'OPEN') {
    return jsonResponse(409, { error: 'Run the Secret Santa draw before opening gifts' });
  }

  const now = new Date().toISOString();

  // Optional scheduled reveal time in the future
  if (parsed.data.revealOpenAt && Date.parse(parsed.data.revealOpenAt) > Date.now()) {
    await ddb.send(
      new UpdateCommand({
        TableName: EXCHANGE_TABLE,
        Key: { id: exchange.id },
        UpdateExpression: 'SET revealOpenAt = :openAt',
        ExpressionAttributeValues: { ':openAt': parsed.data.revealOpenAt },
      }),
    );
    return jsonResponse(200, {
      success: true,
      status: exchange.status,
      revealOpenAt: parsed.data.revealOpenAt,
    });
  }

  if (exchange.status !== 'REVEAL_OPEN') {
    await Promise.all([
      ddb.send(
        new UpdateCommand({
          TableName: EXCHANGE_TABLE,
          Key: { id: exchange.id },
          UpdateExpression: 'SET #st = :open, revealOpenAt = :now',
          ExpressionAttributeNames: { '#st': 'status' },
          ExpressionAttributeValues: { ':open': 'REVEAL_OPEN', ':now': now },
        }),
      ),
      ddb.send(
        new PutCommand({
          TableName: AUDIT_TABLE,
          Item: {
            id: randomUUID(),
            exchangeId: exchange.id,
            eventType: 'GIFTS_OPENED',
            details: 'Organizer opened gifts for all participants.',
            timestamp: now,
          },
        }),
      ),
    ]);

    logger.info('Exchange gifts opened', { exchangeId: exchange.id });
    recordBusinessMetric('GiftsOpened');
  }

  return jsonResponse(200, { success: true, status: 'REVEAL_OPEN', revealOpenAt: now });
};
