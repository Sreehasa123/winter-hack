import { randomUUID } from 'node:crypto';
import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { ddb, GetCommand, PutCommand, QueryCommand, UpdateCommand } from '../shared/ddb';
import { getAuthenticatedCaller, jsonResponse, logger, parseJsonBody } from '../shared/security';
import type { ExchangeRecord, MemberRosterView, ParticipantRecord } from '../shared/types';
import { exchangeIdParamSchema, transferOrganizerSchema } from '../shared/validation';

const EXCHANGE_TABLE = process.env.EXCHANGE_TABLE_NAME!;
const PARTICIPANT_TABLE = process.env.PARTICIPANT_TABLE_NAME!;
const AUDIT_TABLE = process.env.AUDIT_LOG_TABLE_NAME!;

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const caller = getAuthenticatedCaller(event);
  if (!caller) return jsonResponse(401, { error: 'Unauthorized' });

  const method = event.requestContext.http.method;
  const path = event.rawPath;
  const idCheck = exchangeIdParamSchema.safeParse({ exchangeId: event.pathParameters?.exchangeId });
  if (!idCheck.success) return jsonResponse(400, { error: 'Invalid exchangeId' });
  const { exchangeId } = idCheck.data;

  const [exRes, partRes] = await Promise.all([
    ddb.send(new GetCommand({ TableName: EXCHANGE_TABLE, Key: { id: exchangeId } })),
    ddb.send(
      new QueryCommand({
        TableName: PARTICIPANT_TABLE,
        IndexName: 'participantsByExchange',
        KeyConditionExpression: 'exchangeId = :eid',
        ExpressionAttributeValues: { ':eid': exchangeId },
      }),
    ),
  ]);

  const exchange = exRes.Item as ExchangeRecord | undefined;
  if (!exchange) return jsonResponse(404, { error: 'Exchange not found' });

  const participants = (partRes.Items ?? []) as ParticipantRecord[];
  const callerMember = participants.find(
    (p) => p.userId === caller.userId && p.status !== 'DROPPED',
  );
  if (!callerMember) {
    return jsonResponse(403, { error: 'Forbidden: you are not a member of this exchange' });
  }

  const isOrganizer = exchange.organizerId === caller.userId;

  // POST /exchanges/{exchangeId}/transfer-organizer
  if (method === 'POST' && path.endsWith('/transfer-organizer')) {
    if (!isOrganizer) {
      return jsonResponse(403, { error: 'Only the current organizer can transfer host rights' });
    }
    const rawBody = parseJsonBody(event);
    const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
    const parsed = transferOrganizerSchema.safeParse({ ...bodyObj, exchangeId });
    if (!parsed.success) return jsonResponse(400, { error: 'Invalid transfer request' });

    const nextOrg = participants.find(
      (p) => p.userId === parsed.data.newOrganizerId && p.status === 'ACTIVE',
    );
    if (!nextOrg) {
      return jsonResponse(404, { error: 'Target participant must be active in this exchange' });
    }

    const now = new Date().toISOString();
    await Promise.all([
      ddb.send(
        new UpdateCommand({
          TableName: EXCHANGE_TABLE,
          Key: { id: exchangeId },
          UpdateExpression: 'SET organizerId = :org',
          ExpressionAttributeValues: { ':org': nextOrg.userId },
        }),
      ),
      ddb.send(
        new PutCommand({
          TableName: AUDIT_TABLE,
          Item: {
            id: randomUUID(),
            exchangeId,
            eventType: 'ORGANIZER_TRANSFERRED',
            details: 'Organizer role transferred to another active member.',
            timestamp: now,
          },
        }),
      ),
    ]);

    logger.info('Organizer role transferred', { exchangeId });
    return jsonResponse(200, { success: true, newOrganizerId: nextOrg.userId });
  }

  // GET /exchanges/{exchangeId}/members
  if (method === 'GET') {
    const joinedCount = participants.filter(
      (p) => p.status !== 'DROPPED' && p.status !== 'INVITED',
    ).length;

    const members: MemberRosterView[] = participants.map((p) => {
      if (isOrganizer) {
        return {
          id: p.id,
          exchangeId: p.exchangeId,
          userId: p.userId,
          displayName: p.displayName,
          email: p.email,
          city: p.city,
          status: p.status,
          wishlistReady: Boolean(p.wishlistReady),
          letterWritten: Boolean(p.letterWritten),
          ribbonColor: p.ribbonColor,
          joinedAt: p.joinedAt,
        };
      }
      // Regular participants get read-only roster (names & cities only, no emails)
      return {
        id: p.id,
        exchangeId: p.exchangeId,
        userId: p.userId,
        displayName: p.displayName,
        city: p.city,
        status: p.status,
        wishlistReady: Boolean(p.wishlistReady),
        letterWritten: false,
        ribbonColor: p.ribbonColor,
        joinedAt: p.joinedAt,
      };
    });

    return jsonResponse(200, {
      exchangeId,
      isOrganizer,
      joinedCount,
      privacyNotice: "You can see who's in the group, not who drew whom.",
      members,
    });
  }

  return jsonResponse(404, { error: 'Route not found' });
};
