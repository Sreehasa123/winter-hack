import { randomUUID } from 'node:crypto';
import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import {
  ddb,
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  stripDynamoKeys,
} from '../shared/ddb';
import { generateMemorySuggestionsWithGemini } from '../shared/memoryGiftEngine';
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
  MemoryRecord,
  MemorySuggestionBundle,
  ParticipantRecord,
  RecipientMemoryGiftSummary,
} from '../shared/types';
import {
  exchangeIdParamSchema,
  memoryApprovalSchema,
  memoryInputSchema,
} from '../shared/validation';

const EXCHANGE_TABLE = process.env.EXCHANGE_TABLE_NAME!;
const PARTICIPANT_TABLE = process.env.PARTICIPANT_TABLE_NAME!;
const ASSIGNMENT_TABLE = process.env.ASSIGNMENT_TABLE_NAME!;
const MEMORY_TABLE = process.env.MEMORY_TABLE_NAME!;

interface StoredMemoryItem extends MemoryRecord {
  pk: string;
  sk: string;
}

interface StoredBundleItem extends MemorySuggestionBundle {
  pk: string;
  sk: string;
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
      new GetCommand({
        TableName: PARTICIPANT_TABLE,
        Key: { id: `${exchangeId}#${caller.userId}` },
      }),
    ),
  ]);

  const exchange = exRes.Item as ExchangeRecord | undefined;
  if (!exchange) return jsonResponse(404, { error: 'Exchange not found' });

  const participant = partRes.Item as ParticipantRecord | undefined;
  if (!participant || participant.status !== 'ACTIVE') {
    return jsonResponse(403, { error: 'Not an active participant in this exchange' });
  }

  // Strictly scoped partition key: only caller's own memories
  const myPk = `${exchangeId}#${caller.userId}`;

  // GET /exchanges/{exchangeId}/recipient-memory-gifts -> approved suggestions for drawn giftee only
  if (method === 'GET' && path.endsWith('/recipient-memory-gifts')) {
    const assignRes = await ddb.send(
      new GetCommand({
        TableName: ASSIGNMENT_TABLE,
        Key: { exchangeId, giverId: caller.userId },
      }),
    );
    const assignment = assignRes.Item as AssignmentRecord | undefined;
    if (!assignment) {
      return jsonResponse(409, { error: 'Draw has not been completed yet' });
    }

    const recipientBundleRes = await ddb.send(
      new GetCommand({
        TableName: MEMORY_TABLE,
        Key: { pk: `${exchangeId}#${assignment.receiverId}`, sk: 'BUNDLE' },
      }),
    );
    const bundle = recipientBundleRes.Item as StoredBundleItem | undefined;
    if (!bundle || !bundle.approvedForSanta || bundle.suggestions.length === 0) {
      const empty: RecipientMemoryGiftSummary = {
        available: false,
        extractedThemes: [],
        suggestions: [],
      };
      return jsonResponse(200, empty);
    }

    const summary: RecipientMemoryGiftSummary = {
      available: true,
      source: bundle.source,
      modelLabel: bundle.modelLabel,
      extractedThemes: bundle.extractedThemes,
      suggestions: bundle.suggestions,
    };
    return jsonResponse(200, summary);
  }

  // GET /exchanges/{exchangeId}/memories -> caller's private memories & own generated suggestions
  if (method === 'GET' && path.endsWith('/memories')) {
    const res = await ddb.send(
      new QueryCommand({
        TableName: MEMORY_TABLE,
        KeyConditionExpression: 'pk = :pk',
        ExpressionAttributeValues: { ':pk': myPk },
      }),
    );
    const items = res.Items ?? [];
    const memories = items
      .filter((item) => String(item.sk).startsWith('MEM#'))
      .map(({ pk: _pk, sk: _sk, ...rest }) => rest as MemoryRecord)
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    const bundleItem = items.find((item) => item.sk === 'BUNDLE') as StoredBundleItem | undefined;
    const bundle: MemorySuggestionBundle | null = bundleItem
      ? (({ pk: _pk, sk: _sk, ...rest }) => rest)(bundleItem)
      : null;

    return jsonResponse(200, { memories, bundle });
  }

  // POST /exchanges/{exchangeId}/memories -> add private memory for caller
  if (method === 'POST' && path.endsWith('/memories')) {
    const rawBody = parseJsonBody(event);
    const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
    const parsed = memoryInputSchema.safeParse({ ...bodyObj, exchangeId });
    if (!parsed.success) {
      return jsonResponse(400, { error: 'Invalid memory entry', details: parsed.error.flatten() });
    }

    const now = new Date().toISOString();
    const memoryId = randomUUID();
    const record: MemoryRecord = {
      id: memoryId,
      exchangeId,
      userId: caller.userId,
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      imageDataUrl: parsed.data.imageDataUrl || undefined,
      interests: parsed.data.interests,
      budgetPreference: parsed.data.budgetPreference,
      shareForRecommendations: parsed.data.shareForRecommendations,
      createdAt: now,
      updatedAt: now,
    };

    const item: StoredMemoryItem = { pk: myPk, sk: `MEM#${memoryId}`, ...record };
    await ddb.send(new PutCommand({ TableName: MEMORY_TABLE, Item: item }));
    recordBusinessMetric('MemoryAdded');
    return jsonResponse(201, { memory: record });
  }

  // PUT /exchanges/{exchangeId}/memories/share-approval -> toggle sharing approved gift suggestions
  if (method === 'PUT' && path.endsWith('/memories/share-approval')) {
    const rawBody = parseJsonBody(event);
    const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
    const parsed = memoryApprovalSchema.safeParse({ ...bodyObj, exchangeId });
    if (!parsed.success) {
      return jsonResponse(400, { error: 'Invalid approval payload' });
    }

    const bundleRes = await ddb.send(
      new GetCommand({ TableName: MEMORY_TABLE, Key: { pk: myPk, sk: 'BUNDLE' } }),
    );
    const existing = bundleRes.Item as StoredBundleItem | undefined;
    if (!existing) {
      return jsonResponse(404, { error: 'Generate gift suggestions first before sharing' });
    }

    const updated: StoredBundleItem = {
      ...existing,
      approvedForSanta: parsed.data.approvedForSanta,
    };
    await ddb.send(new PutCommand({ TableName: MEMORY_TABLE, Item: updated }));
    const bundle = stripDynamoKeys(updated);
    return jsonResponse(200, { bundle });
  }

  // PUT /exchanges/{exchangeId}/memories/{memoryId} -> edit caller's own memory
  if (method === 'PUT' && event.pathParameters?.memoryId) {
    const memoryId = event.pathParameters.memoryId;
    const existingRes = await ddb.send(
      new GetCommand({ TableName: MEMORY_TABLE, Key: { pk: myPk, sk: `MEM#${memoryId}` } }),
    );
    const existing = existingRes.Item as StoredMemoryItem | undefined;
    if (!existing || existing.userId !== caller.userId) {
      return jsonResponse(404, { error: 'Memory not found' });
    }

    const rawBody = parseJsonBody(event);
    const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
    const parsed = memoryInputSchema.safeParse({ ...bodyObj, exchangeId });
    if (!parsed.success) {
      return jsonResponse(400, { error: 'Invalid memory update', details: parsed.error.flatten() });
    }

    const updatedRecord: MemoryRecord = {
      id: memoryId,
      exchangeId,
      userId: caller.userId,
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      imageDataUrl: parsed.data.imageDataUrl || undefined,
      interests: parsed.data.interests,
      budgetPreference: parsed.data.budgetPreference,
      shareForRecommendations: parsed.data.shareForRecommendations,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };

    await ddb.send(
      new PutCommand({
        TableName: MEMORY_TABLE,
        Item: { pk: myPk, sk: `MEM#${memoryId}`, ...updatedRecord },
      }),
    );
    return jsonResponse(200, { memory: updatedRecord });
  }

  // DELETE /exchanges/{exchangeId}/memories/{memoryId} -> delete caller's own memory
  if (method === 'DELETE' && event.pathParameters?.memoryId) {
    const memoryId = event.pathParameters.memoryId;
    const existingRes = await ddb.send(
      new GetCommand({ TableName: MEMORY_TABLE, Key: { pk: myPk, sk: `MEM#${memoryId}` } }),
    );
    const existing = existingRes.Item as StoredMemoryItem | undefined;
    if (!existing || existing.userId !== caller.userId) {
      return jsonResponse(404, { error: 'Memory not found' });
    }

    await ddb.send(
      new DeleteCommand({ TableName: MEMORY_TABLE, Key: { pk: myPk, sk: `MEM#${memoryId}` } }),
    );
    return jsonResponse(200, { deleted: true, memoryId });
  }

  // POST /exchanges/{exchangeId}/memories/generate -> analyze opted-in memories into 3 gift categories
  if (method === 'POST' && path.endsWith('/memories/generate')) {
    const res = await ddb.send(
      new QueryCommand({
        TableName: MEMORY_TABLE,
        KeyConditionExpression: 'pk = :pk',
        ExpressionAttributeValues: { ':pk': myPk },
      }),
    );
    const items = res.Items ?? [];
    const memories = items
      .filter((item) => String(item.sk).startsWith('MEM#'))
      .map(({ pk: _pk, sk: _sk, ...rest }) => rest as MemoryRecord);
    const prevBundle = items.find((item) => item.sk === 'BUNDLE') as StoredBundleItem | undefined;

    const shared = memories.filter((m) => m.shareForRecommendations);
    if (shared.length === 0) {
      return jsonResponse(400, {
        error: 'Add and opt-in at least one memory to generate gift suggestions.',
      });
    }

    const bundle = await generateMemorySuggestionsWithGemini({
      exchangeId,
      exchangeBudget: exchange.budgetAmount,
      currency: exchange.currency,
      memories: shared,
      approvedForSanta: prevBundle?.approvedForSanta ?? true,
    });

    await ddb.send(
      new PutCommand({
        TableName: MEMORY_TABLE,
        Item: { pk: myPk, sk: 'BUNDLE', ...bundle },
      }),
    );

    logger.info('Memory gift suggestions generated', {
      exchangeId,
      source: bundle.source,
      count: bundle.suggestions.length,
    });
    recordBusinessMetric('MemorySuggestionsGenerated');
    return jsonResponse(200, { bundle });
  }

  return jsonResponse(404, { error: 'Route not found' });
};
