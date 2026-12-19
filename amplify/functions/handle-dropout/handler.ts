import { randomUUID } from 'node:crypto';
import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda';
import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import {
  ddb,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '../shared/ddb';
import { DrawInfeasibleError } from '../shared/drawAlgorithm';
import { repairDrawOnDropout } from '../shared/repairAlgorithm';
import {
  getAuthenticatedCaller,
  jsonResponse,
  logger,
  parseJsonBody,
  recordBusinessMetric,
} from '../shared/security';
import type {
  AssignmentRecord,
  ExchangeRecord,
  ForbiddenPairRecord,
  GiftNoteRecord,
  ParticipantRecord,
} from '../shared/types';
import { handleDropoutSchema } from '../shared/validation';

const EXCHANGE_TABLE = process.env.EXCHANGE_TABLE_NAME!;
const PARTICIPANT_TABLE = process.env.PARTICIPANT_TABLE_NAME!;
const WISHLIST_TABLE = process.env.WISHLIST_TABLE_NAME!;
const FORBIDDEN_TABLE = process.env.FORBIDDEN_PAIR_TABLE_NAME!;
const ASSIGNMENT_TABLE = process.env.ASSIGNMENT_TABLE_NAME!;
const GIFT_NOTE_TABLE = process.env.GIFT_NOTE_TABLE_NAME!;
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
  const parsed = handleDropoutSchema.safeParse({ ...bodyObj, exchangeId });
  if (!parsed.success) {
    return jsonResponse(400, { error: 'Invalid dropout request' });
  }

  const exRes = await ddb.send(
    new GetCommand({ TableName: EXCHANGE_TABLE, Key: { id: parsed.data.exchangeId } }),
  );
  const exchange = exRes.Item as ExchangeRecord | undefined;
  if (!exchange) return jsonResponse(404, { error: 'Exchange not found' });
  if (exchange.organizerId !== caller.userId) {
    return jsonResponse(403, { error: 'Only the organizer can handle participant dropouts' });
  }

  const { droppedUserId } = parsed.data;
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

  const allParticipants = (partRes.Items ?? []) as ParticipantRecord[];
  const targetParticipant = allParticipants.find((p) => p.userId === droppedUserId);
  if (!targetParticipant || targetParticipant.status !== 'ACTIVE') {
    return jsonResponse(404, { error: 'Active participant not found in this exchange' });
  }

  const remainingActive = allParticipants.filter(
    (p) => p.status === 'ACTIVE' && p.userId !== droppedUserId,
  );
  const now = new Date().toISOString();

  // Case 1: Pre-draw dropout -> simply mark dropped, delete wishlist, transfer organizer if needed
  if (exchange.status === 'OPEN') {
    const nextOrganizer =
      exchange.organizerId === droppedUserId
        ? (remainingActive[0]?.userId ?? exchange.organizerId)
        : exchange.organizerId;

    await Promise.all([
      ddb.send(
        new UpdateCommand({
          TableName: PARTICIPANT_TABLE,
          Key: { id: targetParticipant.id },
          UpdateExpression: 'SET #st = :dropped',
          ExpressionAttributeNames: { '#st': 'status' },
          ExpressionAttributeValues: { ':dropped': 'DROPPED' },
        }),
      ),
      ddb.send(
        new UpdateCommand({
          TableName: EXCHANGE_TABLE,
          Key: { id: exchange.id },
          UpdateExpression: 'SET organizerId = :org',
          ExpressionAttributeValues: { ':org': nextOrganizer },
        }),
      ),
      ddb.send(
        new PutCommand({
          TableName: AUDIT_TABLE,
          Item: {
            id: randomUUID(),
            exchangeId: exchange.id,
            eventType: 'PARTICIPANT_REMOVED_PRE_DRAW',
            details: 'A participant left before the draw.',
            timestamp: now,
          },
        }),
      ),
    ]);

    return jsonResponse(200, { success: true, affectedCount: 0 });
  }

  // Case 2: Post-draw dropout -> repair assignments inside Lambda without revealing any pairs
  const assignRes = await ddb.send(
    new QueryCommand({
      TableName: ASSIGNMENT_TABLE,
      KeyConditionExpression: 'exchangeId = :eid',
      ExpressionAttributeValues: { ':eid': exchange.id },
    }),
  );

  const currentMap: Record<string, string> = {};
  for (const row of (assignRes.Items ?? []) as AssignmentRecord[]) {
    currentMap[row.giverId] = row.receiverId;
  }

  let repair;
  try {
    repair = repairDrawOnDropout({
      currentAssignments: currentMap,
      droppedUserId,
      activeParticipantIds: allParticipants
        .filter((p) => p.status === 'ACTIVE')
        .map((p) => p.userId),
      forbiddenPairs: (forbRes.Items ?? []) as ForbiddenPairRecord[],
      singleCycleMode: exchange.singleCycleMode,
      currentOrganizerId: exchange.organizerId,
    });
  } catch (err) {
    if (err instanceof DrawInfeasibleError) {
      return jsonResponse(422, { error: err.message });
    }
    throw err;
  }

  const nextVersion = exchange.drawVersion + 1;
  const nextOrganizer = repair.newOrganizerId ?? exchange.organizerId;

  // Check if dropped user had an incoming GiftNote (whose giver wasn't necessarily in affectedGiverIds? actually their giver IS always in affectedGiverIds)
  const incomingNoteRes = await ddb.send(
    new QueryCommand({
      TableName: GIFT_NOTE_TABLE,
      IndexName: 'giftNoteByReceiver',
      KeyConditionExpression: 'exchangeId = :eid AND receiverId = :rid',
      ExpressionAttributeValues: { ':eid': exchange.id, ':rid': droppedUserId },
    }),
  );
  const incomingNotes = (incomingNoteRes.Items ?? []) as GiftNoteRecord[];
  const deleteIncomingKeys = incomingNotes
    .filter((n) => !repair.affectedGiverIds.includes(n.giverId) && n.giverId !== droppedUserId)
    .map((n) => ({ exchangeId: exchange.id, giverId: n.giverId }));

  const transactItems = [
    {
      Update: {
        TableName: EXCHANGE_TABLE,
        Key: { id: exchange.id },
        UpdateExpression: 'SET drawVersion = :ver, organizerId = :org',
        ConditionExpression: 'drawVersion = :prevVer',
        ExpressionAttributeValues: {
          ':ver': nextVersion,
          ':prevVer': exchange.drawVersion,
          ':org': nextOrganizer,
        },
      },
    },
    {
      Update: {
        TableName: PARTICIPANT_TABLE,
        Key: { id: targetParticipant.id },
        UpdateExpression: 'SET #st = :dropped, letterWritten = :falseVal',
        ExpressionAttributeNames: { '#st': 'status' },
        ExpressionAttributeValues: { ':dropped': 'DROPPED', ':falseVal': false },
      },
    },
    {
      Delete: {
        TableName: ASSIGNMENT_TABLE,
        Key: { exchangeId: exchange.id, giverId: droppedUserId },
      },
    },
    {
      Delete: {
        TableName: GIFT_NOTE_TABLE,
        Key: { exchangeId: exchange.id, giverId: droppedUserId },
      },
    },
    ...deleteIncomingKeys.map((key) => ({
      Delete: {
        TableName: GIFT_NOTE_TABLE,
        Key: key,
      },
    })),
    {
      Delete: {
        TableName: WISHLIST_TABLE,
        Key: { id: `${exchange.id}#${droppedUserId}` },
      },
    },
    ...repair.affectedGiverIds.map((giverId) => ({
      Put: {
        TableName: ASSIGNMENT_TABLE,
        Item: {
          exchangeId: exchange.id,
          giverId,
          receiverId: repair.assignments[giverId]!,
          drawVersion: nextVersion,
          boughtItemIds: [],
          updatedAt: now,
        },
      },
    })),
    // Clear affected giver's saved letter & mark needsReaddressing; unaffected givers remain untouched
    ...repair.affectedGiverIds.map((giverId) => ({
      Put: {
        TableName: GIFT_NOTE_TABLE,
        Item: {
          exchangeId: exchange.id,
          giverId,
          receiverId: repair.assignments[giverId]!,
          body: '',
          signatureMode: 'ANONYMOUS',
          giftDescription: '',
          status: 'DRAFT',
          needsReaddressing: true,
          createdAt: now,
          updatedAt: now,
        },
      },
    })),
    ...repair.affectedGiverIds.map((giverId) => ({
      Update: {
        TableName: PARTICIPANT_TABLE,
        Key: { id: `${exchange.id}#${giverId}` },
        UpdateExpression: 'SET letterWritten = :falseVal',
        ExpressionAttributeValues: { ':falseVal': false },
      },
    })),
    {
      Put: {
        TableName: AUDIT_TABLE,
        Item: {
          id: randomUUID(),
          exchangeId: exchange.id,
          eventType: 'DROPOUT_REPAIRED',
          details: `Draw repaired via ${repair.strategy}; ${repair.affectedCount} assignment(s) updated (v${nextVersion}).`,
          timestamp: now,
        },
      },
    },
  ];

  await ddb.send(new TransactWriteCommand({ TransactItems: transactItems }));

  const affectedEmails = remainingActive
    .filter((p) => repair.affectedGiverIds.includes(p.userId))
    .map((p) => p.email);

  if (NOTIFY_FN_NAME && affectedEmails.length > 0) {
    await lambdaClient.send(
      new InvokeCommand({
        FunctionName: NOTIFY_FN_NAME,
        InvocationType: 'Event',
        Payload: Buffer.from(
          JSON.stringify({
            exchangeId: exchange.id,
            type: 'ASSIGNMENT_UPDATED',
            exchangeName: exchange.name,
            recipientEmails: affectedEmails,
          }),
        ),
      }),
    );
  }

  logger.info('Dropout repaired safely', {
    exchangeId: exchange.id,
    affectedCount: repair.affectedCount,
    strategy: repair.strategy,
    drawVersion: nextVersion,
  });
  recordBusinessMetric('DropoutRepaired');

  // Privacy invariant: organizer ONLY receives success + affectedCount
  return jsonResponse(200, {
    success: true,
    affectedCount: repair.affectedCount,
    drawVersion: nextVersion,
  });
};
