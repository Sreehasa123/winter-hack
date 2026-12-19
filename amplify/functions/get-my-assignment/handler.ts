import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { ddb, GetCommand } from '../shared/ddb';
import { getAuthenticatedCaller, jsonResponse, logger } from '../shared/security';
import type { AssignmentRecord, ExchangeRecord, ParticipantRecord } from '../shared/types';
import { exchangeIdParamSchema } from '../shared/validation';

const EXCHANGE_TABLE = process.env.EXCHANGE_TABLE_NAME!;
const PARTICIPANT_TABLE = process.env.PARTICIPANT_TABLE_NAME!;
const ASSIGNMENT_TABLE = process.env.ASSIGNMENT_TABLE_NAME!;

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const caller = getAuthenticatedCaller(event);
  if (!caller) return jsonResponse(401, { error: 'Unauthorized' });

  const parsed = exchangeIdParamSchema.safeParse({
    exchangeId: event.pathParameters?.exchangeId,
  });
  if (!parsed.success) return jsonResponse(400, { error: 'Invalid exchangeId' });
  const { exchangeId } = parsed.data;

  const [exRes, meRes, assignRes] = await Promise.all([
    ddb.send(new GetCommand({ TableName: EXCHANGE_TABLE, Key: { id: exchangeId } })),
    ddb.send(
      new GetCommand({
        TableName: PARTICIPANT_TABLE,
        Key: { id: `${exchangeId}#${caller.userId}` },
      }),
    ),
    ddb.send(
      new GetCommand({
        TableName: ASSIGNMENT_TABLE,
        Key: { exchangeId, giverId: caller.userId },
      }),
    ),
  ]);

  const exchange = exRes.Item as ExchangeRecord | undefined;
  const me = meRes.Item as ParticipantRecord | undefined;
  if (!exchange) return jsonResponse(404, { error: 'Exchange not found' });
  if (!me || me.status !== 'ACTIVE') {
    return jsonResponse(403, { error: 'Not an active participant in this exchange' });
  }
  if (exchange.status === 'OPEN') {
    return jsonResponse(409, { error: 'The Secret Santa draw has not been run yet' });
  }

  const assignment = assignRes.Item as AssignmentRecord | undefined;
  if (!assignment) {
    return jsonResponse(404, { error: 'Assignment not found for this participant' });
  }

  const recipientRes = await ddb.send(
    new GetCommand({
      TableName: PARTICIPANT_TABLE,
      Key: { id: `${exchangeId}#${assignment.receiverId}` },
    }),
  );
  const recipient = recipientRes.Item as ParticipantRecord | undefined;
  if (!recipient) {
    return jsonResponse(404, { error: 'Assigned recipient record not found' });
  }

  logger.info('Assignment fetched by owner', { exchangeId, drawVersion: assignment.drawVersion });

  return jsonResponse(200, {
    exchangeId,
    drawVersion: assignment.drawVersion,
    budgetAmount: exchange.budgetAmount,
    currency: exchange.currency,
    exchangeDate: exchange.exchangeDate,
    recipient: {
      userId: recipient.userId,
      displayName: recipient.displayName,
      city: recipient.city,
      ribbonColor: recipient.ribbonColor,
    },
  });
};
