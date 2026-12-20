import { randomUUID } from 'node:crypto';
import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { ddb, GetCommand, PutCommand, QueryCommand } from '../shared/ddb';
import {
  createInitialDeliveryRecord,
  DELIVERY_STATUS_LABELS,
  DELIVERY_STATUS_PROGRESS,
  interpolateAlongRoute,
  toPublicDeliveryView,
} from '../shared/deliveryEngine';
import {
  getAuthenticatedCaller,
  jsonResponse,
  logger,
  parseJsonBody,
  recordBusinessMetric,
} from '../shared/security';
import type {
  AssignmentRecord,
  DeliveryRecord,
  ExchangeRecord,
  MyDeliveriesResponse,
  OrganizerDeliveriesResponse,
  ParticipantRecord,
} from '../shared/types';
import {
  deliveryConfirmSchema,
  deliveryStatusUpdateSchema,
  exchangeIdParamSchema,
} from '../shared/validation';

const EXCHANGE_TABLE = process.env.EXCHANGE_TABLE_NAME!;
const PARTICIPANT_TABLE = process.env.PARTICIPANT_TABLE_NAME!;
const ASSIGNMENT_TABLE = process.env.ASSIGNMENT_TABLE_NAME!;
const DELIVERY_TABLE = process.env.DELIVERY_TABLE_NAME!;

interface StoredDeliveryItem extends DeliveryRecord {
  pk: string;
  sk: string;
}

async function ensureDeliveriesInitialized(
  exchange: ExchangeRecord,
  activeParticipants: ParticipantRecord[],
): Promise<DeliveryRecord[]> {
  const existingRes = await ddb.send(
    new QueryCommand({
      TableName: DELIVERY_TABLE,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: { ':pk': exchange.id, ':prefix': 'DEL#' },
    }),
  );

  const existing = ((existingRes.Items ?? []) as StoredDeliveryItem[]).map(
    ({ pk: _pk, sk: _sk, ...rest }) => rest as DeliveryRecord,
  );
  if (exchange.status === 'OPEN') return [];

  const assignRes = await ddb.send(
    new QueryCommand({
      TableName: ASSIGNMENT_TABLE,
      KeyConditionExpression: 'exchangeId = :eid',
      ExpressionAttributeValues: { ':eid': exchange.id },
    }),
  );
  const assignments = (assignRes.Items ?? []) as AssignmentRecord[];
  const byUserId = new Map(activeParticipants.map((p) => [p.userId, p]));
  const existingByPair = new Map(existing.map((d) => [`${d.giverId}#${d.recipientId}`, d]));

  const createdOrExisting: DeliveryRecord[] = [...existing];
  let idx = existing.length;
  for (const a of assignments) {
    const key = `${a.giverId}#${a.receiverId}`;
    if (existingByPair.has(key)) continue;
    const giver = byUserId.get(a.giverId);
    const recipient = byUserId.get(a.receiverId);
    if (!giver || !recipient) continue;

    const record = createInitialDeliveryRecord({
      exchangeId: exchange.id,
      exchangeDate: exchange.exchangeDate,
      giver,
      recipient,
      index: idx++,
      mode: 'LIVE_CARRIER',
    });
    await ddb.send(
      new PutCommand({
        TableName: DELIVERY_TABLE,
        Item: { pk: exchange.id, sk: `DEL#${record.trackingId}`, ...record },
      }),
    );
    createdOrExisting.push(record);
  }

  return createdOrExisting;
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const caller = getAuthenticatedCaller(event);
  if (!caller) return jsonResponse(401, { error: 'Unauthorized' });

  const method = event.requestContext.http.method;
  const path = event.rawPath;
  const idCheck = exchangeIdParamSchema.safeParse({
    exchangeId: event.pathParameters?.exchangeId,
  });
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

  const activeParticipants = ((partRes.Items ?? []) as ParticipantRecord[]).filter(
    (p) => p.status === 'ACTIVE',
  );
  const me = activeParticipants.find((p) => p.userId === caller.userId);
  if (!me) {
    return jsonResponse(403, { error: 'Only exchange participants can access Gift Delivery Tracker' });
  }
  const isOrganizer = exchange.organizerId === caller.userId;

  const deliveries = await ensureDeliveriesInitialized(exchange, activeParticipants);

  // GET /exchanges/{exchangeId}/deliveries/me
  if (method === 'GET' && path.endsWith('/deliveries/me')) {
    const incomingRec = deliveries.find((d) => d.recipientId === caller.userId);
    const outgoingRec = deliveries.find((d) => d.giverId === caller.userId);

    const response: MyDeliveriesResponse = {
      exchangeId,
      exchangeName: exchange.name,
      drawCompleted: exchange.status !== 'OPEN',
      incoming: incomingRec ? toPublicDeliveryView(incomingRec, 'RECIPIENT') : null,
      outgoing: outgoingRec ? toPublicDeliveryView(outgoingRec, 'GIVER') : null,
    };
    return jsonResponse(200, response);
  }

  // GET /exchanges/{exchangeId}/deliveries/admin -> Organizer only
  if (method === 'GET' && path.endsWith('/deliveries/admin')) {
    if (!isOrganizer) {
      return jsonResponse(403, { error: 'Only the organizer can manage all exchange deliveries' });
    }
    const views = deliveries.map((d) => toPublicDeliveryView(d, 'ORGANIZER'));
    const response: OrganizerDeliveriesResponse = {
      exchangeId,
      exchangeName: exchange.name,
      totalDeliveries: views.length,
      deliveredCount: views.filter((d) => d.status === 'DELIVERED').length,
      delayedCount: views.filter((d) => d.isDelayed).length,
      confirmedCount: views.filter((d) => d.recipientConfirmed).length,
      deliveries: views,
    };
    return jsonResponse(200, response);
  }

  const trackingId = event.pathParameters?.trackingId;
  if (!trackingId) return jsonResponse(404, { error: 'Route not found' });

  const target = deliveries.find((d) => d.trackingId === trackingId);
  if (!target) return jsonResponse(404, { error: 'Tracking ID not found' });

  const isRecipient = target.recipientId === caller.userId;
  const isGiver = target.giverId === caller.userId;
  if (!isRecipient && !isGiver && !isOrganizer) {
    return jsonResponse(403, { error: 'You are not authorized to access this tracking record' });
  }

  // GET /exchanges/{exchangeId}/deliveries/track/{trackingId}
  if (method === 'GET') {
    const role = isRecipient ? 'RECIPIENT' : isGiver ? 'GIVER' : 'ORGANIZER';
    return jsonResponse(200, { delivery: toPublicDeliveryView(target, role) });
  }

  // PUT /exchanges/{exchangeId}/deliveries/{trackingId}/status -> Giver or Organizer
  if (method === 'PUT' && path.endsWith('/status')) {
    if (!isGiver && !isOrganizer) {
      return jsonResponse(403, { error: 'Only the Secret Santa or organizer can update delivery status' });
    }
    const rawBody = parseJsonBody(event);
    const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
    const parsed = deliveryStatusUpdateSchema.safeParse({ ...bodyObj, exchangeId, trackingId });
    if (!parsed.success) {
      return jsonResponse(400, { error: 'Invalid delivery status update', details: parsed.error.flatten() });
    }

    const nextStatus = parsed.data.status;
    const progressPercent =
      parsed.data.progressPercent ?? DELIVERY_STATUS_PROGRESS[nextStatus];
    const nextLocation = interpolateAlongRoute(
      target.routeWaypoints,
      progressPercent,
      parsed.data.locationLabel,
    );
    const now = new Date().toISOString();
    const isDelayed = parsed.data.isDelayed ?? target.isDelayed;

    const updated: DeliveryRecord = {
      ...target,
      status: nextStatus,
      progressPercent,
      currentLocation: nextLocation,
      courierName: parsed.data.courierName ?? target.courierName,
      isDelayed,
      delayReason: isDelayed ? (parsed.data.delayReason ?? target.delayReason ?? 'Weather or carrier transit delay') : undefined,
      history: [
        {
          id: randomUUID(),
          status: nextStatus,
          locationLabel: nextLocation.label,
          note:
            parsed.data.note ||
            (isDelayed
              ? `Delayed: ${parsed.data.delayReason ?? 'Carrier transit delay'}`
              : `Status updated to ${DELIVERY_STATUS_LABELS[nextStatus]}.`),
          coordinates: nextLocation,
          timestamp: now,
        },
        ...target.history,
      ],
      updatedAt: now,
    };

    await ddb.send(
      new PutCommand({
        TableName: DELIVERY_TABLE,
        Item: { pk: exchangeId, sk: `DEL#${trackingId}`, ...updated },
      }),
    );

    logger.info('Delivery status updated', { exchangeId, trackingId, status: nextStatus });
    recordBusinessMetric('DeliveryStatusUpdated');
    return jsonResponse(200, {
      delivery: toPublicDeliveryView(updated, isOrganizer && !isGiver ? 'ORGANIZER' : 'GIVER'),
    });
  }

  // POST /exchanges/{exchangeId}/deliveries/{trackingId}/confirm -> Recipient only
  if (method === 'POST' && path.endsWith('/confirm')) {
    if (!isRecipient) {
      return jsonResponse(403, { error: 'Only the gift recipient can confirm delivery receipt' });
    }
    if (target.status !== 'DELIVERED') {
      return jsonResponse(409, { error: 'Gift must be marked Delivered before confirming receipt' });
    }
    const rawBody = parseJsonBody(event);
    const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
    const parsed = deliveryConfirmSchema.safeParse({ ...bodyObj, exchangeId, trackingId });
    if (!parsed.success) {
      return jsonResponse(400, { error: 'Invalid confirmation payload' });
    }

    const now = new Date().toISOString();
    const updated: DeliveryRecord = {
      ...target,
      recipientConfirmed: true,
      recipientConfirmedAt: now,
      recipientFeedback: parsed.data.feedback || 'Gift received safely!',
      history: [
        {
          id: randomUUID(),
          status: 'DELIVERED',
          locationLabel: target.destination.label,
          note: `Recipient confirmed delivery${parsed.data.feedback ? `: "${parsed.data.feedback}"` : '.'}`,
          coordinates: target.destination,
          timestamp: now,
        },
        ...target.history,
      ],
      updatedAt: now,
    };

    await ddb.send(
      new PutCommand({
        TableName: DELIVERY_TABLE,
        Item: { pk: exchangeId, sk: `DEL#${trackingId}`, ...updated },
      }),
    );

    return jsonResponse(200, { delivery: toPublicDeliveryView(updated, 'RECIPIENT') });
  }

  return jsonResponse(404, { error: 'Route not found' });
};
