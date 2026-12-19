import { randomUUID } from 'node:crypto';
import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { ddb, GetCommand, PutCommand, QueryCommand, UpdateCommand } from '../shared/ddb';
import { getAuthenticatedCaller, jsonResponse, parseJsonBody } from '../shared/security';
import type {
  AssignmentRecord,
  GiftQuestionRecord,
  WishlistItem,
  WishlistRecord,
} from '../shared/types';
import {
  exchangeIdParamSchema,
  giftQuestionAnswerSchema,
  giftQuestionCreateSchema,
  wishlistUpdateSchema,
} from '../shared/validation';

const PARTICIPANT_TABLE = process.env.PARTICIPANT_TABLE_NAME!;
const WISHLIST_TABLE = process.env.WISHLIST_TABLE_NAME!;
const ASSIGNMENT_TABLE = process.env.ASSIGNMENT_TABLE_NAME!;
const QUESTION_TABLE = process.env.GIFT_QUESTION_TABLE_NAME!;

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const caller = getAuthenticatedCaller(event);
  if (!caller) return jsonResponse(401, { error: 'Unauthorized' });

  const method = event.requestContext.http.method;
  const path = event.rawPath;
  const idCheck = exchangeIdParamSchema.safeParse({ exchangeId: event.pathParameters?.exchangeId });
  if (!idCheck.success) return jsonResponse(400, { error: 'Invalid exchangeId' });
  const { exchangeId } = idCheck.data;

  const participantRes = await ddb.send(
    new GetCommand({ TableName: PARTICIPANT_TABLE, Key: { id: `${exchangeId}#${caller.userId}` } }),
  );
  if (!participantRes.Item || participantRes.Item.status !== 'ACTIVE') {
    return jsonResponse(403, { error: 'Not an active participant in this exchange' });
  }

  // GET /exchanges/{exchangeId}/recipient-wishlist -> only caller's drawn recipient
  if (method === 'GET' && path.endsWith('/recipient-wishlist')) {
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

    const wlRes = await ddb.send(
      new GetCommand({
        TableName: WISHLIST_TABLE,
        Key: { id: `${exchangeId}#${assignment.receiverId}` },
      }),
    );

    if (!wlRes.Item) {
      return jsonResponse(200, { items: [], sizesAndAllergies: '', updatedAt: null });
    }

    const raw = wlRes.Item as {
      itemsJson?: string;
      items?: WishlistItem[];
      sizesAndAllergies?: string;
      updatedAt?: string;
    };
    const items: WishlistItem[] = raw.itemsJson
      ? (JSON.parse(raw.itemsJson) as WishlistItem[])
      : (raw.items ?? []);

    return jsonResponse(200, {
      items,
      sizesAndAllergies: raw.sizesAndAllergies ?? '',
      updatedAt: raw.updatedAt ?? null,
    });
  }

  // GET /exchanges/{exchangeId}/wishlist -> caller's own private wishlist
  if (method === 'GET' && path.endsWith('/wishlist')) {
    const wlRes = await ddb.send(
      new GetCommand({ TableName: WISHLIST_TABLE, Key: { id: `${exchangeId}#${caller.userId}` } }),
    );
    if (!wlRes.Item) {
      return jsonResponse(200, { items: [], sizesAndAllergies: '', updatedAt: null });
    }
    const raw = wlRes.Item as {
      itemsJson?: string;
      items?: WishlistItem[];
      sizesAndAllergies?: string;
      updatedAt?: string;
    };
    const items: WishlistItem[] = raw.itemsJson
      ? (JSON.parse(raw.itemsJson) as WishlistItem[])
      : (raw.items ?? []);
    return jsonResponse(200, {
      items,
      sizesAndAllergies: raw.sizesAndAllergies ?? '',
      updatedAt: raw.updatedAt ?? null,
    });
  }

  // PUT /exchanges/{exchangeId}/wishlist -> save caller's own wishlist
  if (method === 'PUT' && path.endsWith('/wishlist')) {
    const rawBody = parseJsonBody(event);
    const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
    const parsed = wishlistUpdateSchema.safeParse({ ...bodyObj, exchangeId });
    if (!parsed.success) {
      return jsonResponse(400, { error: 'Invalid wishlist data', details: parsed.error.flatten() });
    }

    const now = new Date().toISOString();
    const record: Omit<WishlistRecord, 'items'> & { itemsJson: string; owner: string } = {
      id: `${exchangeId}#${caller.userId}`,
      exchangeId,
      userId: caller.userId,
      itemsJson: JSON.stringify(parsed.data.items),
      sizesAndAllergies: parsed.data.sizesAndAllergies,
      updatedAt: now,
      owner: caller.userId,
    };

    await Promise.all([
      ddb.send(new PutCommand({ TableName: WISHLIST_TABLE, Item: record })),
      ddb.send(
        new UpdateCommand({
          TableName: PARTICIPANT_TABLE,
          Key: { id: `${exchangeId}#${caller.userId}` },
          UpdateExpression: 'SET wishlistReady = :ready',
          ExpressionAttributeValues: { ':ready': parsed.data.items.length > 0 },
        }),
      ),
    ]);

    return jsonResponse(200, { saved: true, updatedAt: now });
  }

  // GET /exchanges/{exchangeId}/qa -> questions for my recipient (as Santa) + questions asked to me (as giftee)
  if (method === 'GET' && path.endsWith('/qa')) {
    const [assignRes, qRes] = await Promise.all([
      ddb.send(
        new GetCommand({
          TableName: ASSIGNMENT_TABLE,
          Key: { exchangeId, giverId: caller.userId },
        }),
      ),
      ddb.send(
        new QueryCommand({
          TableName: QUESTION_TABLE,
          IndexName: 'giftQuestionsByExchange',
          KeyConditionExpression: 'exchangeId = :eid',
          ExpressionAttributeValues: { ':eid': exchangeId },
        }),
      ),
    ]);
    const myRecipientId = (assignRes.Item as AssignmentRecord | undefined)?.receiverId;
    const allQuestions = (qRes.Items ?? []) as GiftQuestionRecord[];

    return jsonResponse(200, {
      forMyGiftee: myRecipientId ? allQuestions.filter((q) => q.recipientId === myRecipientId) : [],
      askedToMe: allQuestions.filter((q) => q.recipientId === caller.userId),
    });
  }

  // POST /exchanges/{exchangeId}/qa -> Santa asks their giftee an anonymous question
  if (method === 'POST' && path.endsWith('/qa')) {
    const rawBody = parseJsonBody(event);
    const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
    const parsed = giftQuestionCreateSchema.safeParse({ ...bodyObj, exchangeId });
    if (!parsed.success) return jsonResponse(400, { error: 'Invalid question' });

    const assignRes = await ddb.send(
      new GetCommand({
        TableName: ASSIGNMENT_TABLE,
        Key: { exchangeId, giverId: caller.userId },
      }),
    );
    const assignment = assignRes.Item as AssignmentRecord | undefined;
    if (!assignment) return jsonResponse(409, { error: 'Draw not completed yet' });

    const question: GiftQuestionRecord = {
      id: randomUUID(),
      exchangeId,
      recipientId: assignment.receiverId,
      questionText: parsed.data.questionText,
      createdAt: new Date().toISOString(),
    };
    await ddb.send(new PutCommand({ TableName: QUESTION_TABLE, Item: question }));
    return jsonResponse(201, { question });
  }

  // POST /exchanges/{exchangeId}/qa/answer -> Giftee answers a question asked to them
  if (method === 'POST' && path.endsWith('/qa/answer')) {
    const rawBody = parseJsonBody(event);
    const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
    const parsed = giftQuestionAnswerSchema.safeParse({ ...bodyObj, exchangeId });
    if (!parsed.success) return jsonResponse(400, { error: 'Invalid answer' });

    const qRes = await ddb.send(
      new GetCommand({ TableName: QUESTION_TABLE, Key: { id: parsed.data.questionId } }),
    );
    const question = qRes.Item as GiftQuestionRecord | undefined;
    if (!question || question.exchangeId !== exchangeId || question.recipientId !== caller.userId) {
      return jsonResponse(403, { error: 'Forbidden' });
    }

    const now = new Date().toISOString();
    await ddb.send(
      new UpdateCommand({
        TableName: QUESTION_TABLE,
        Key: { id: question.id },
        UpdateExpression: 'SET answerText = :ans, answeredAt = :ts',
        ExpressionAttributeValues: { ':ans': parsed.data.answerText, ':ts': now },
      }),
    );
    return jsonResponse(200, { answered: true, answeredAt: now });
  }

  return jsonResponse(404, { error: 'Route not found' });
};
