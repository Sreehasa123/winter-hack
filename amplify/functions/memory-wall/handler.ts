import { randomUUID } from 'node:crypto';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import {
  ddb,
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
} from '../shared/ddb';
import { generateAlbumStoryWithGemini } from '../shared/memoryWallEngine';
import { buildDefaultMysterySchedule } from '../shared/mysteryDetective';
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
  MemoryReactionType,
  MemoryWallPost,
  MemoryWallResponse,
  MysteryScheduleConfig,
  ParticipantRecord,
} from '../shared/types';
import {
  exchangeIdParamSchema,
  memoryWallCommentSchema,
  memoryWallModerationSchema,
  memoryWallPostInputSchema,
  memoryWallReactionSchema,
} from '../shared/validation';

const EXCHANGE_TABLE = process.env.EXCHANGE_TABLE_NAME!;
const PARTICIPANT_TABLE = process.env.PARTICIPANT_TABLE_NAME!;
const ASSIGNMENT_TABLE = process.env.ASSIGNMENT_TABLE_NAME!;
const MYSTERY_TABLE = process.env.MYSTERY_TABLE_NAME!;
const MEMORY_WALL_TABLE = process.env.MEMORY_WALL_TABLE_NAME!;
const MEMORY_WALL_BUCKET = process.env.MEMORY_WALL_BUCKET_NAME!;

const s3 = new S3Client({});

interface StoredWallPost extends MemoryWallPost {
  pk: string;
  sk: string;
}

function parseDataImage(dataUrl: string): { mime: string; ext: string; buffer: Buffer } | null {
  const match = /^data:(image\/(jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl);
  if (!match) return null;
  const mime = match[1]!.toLowerCase();
  const ext = match[2]!.toLowerCase() === 'jpeg' ? 'jpg' : match[2]!.toLowerCase();
  return { mime, ext, buffer: Buffer.from(match[3]!, 'base64') };
}

async function resolveImageUrlFromS3(post: StoredWallPost): Promise<string | undefined> {
  if (!post.imageKey) return post.imageUrl;
  try {
    const out = await s3.send(
      new GetObjectCommand({ Bucket: MEMORY_WALL_BUCKET, Key: post.imageKey }),
    );
    const bytes = await out.Body?.transformToByteArray();
    if (!bytes) return undefined;
    const mime = out.ContentType || 'image/jpeg';
    return `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
  } catch {
    return post.imageUrl;
  }
}

async function isRevealAuthorizedForUser(
  exchange: ExchangeRecord,
  userId: string,
): Promise<boolean> {
  if (exchange.status === 'OPEN') return false;
  const [cfgRes, caseRes] = await Promise.all([
    ddb.send(new GetCommand({ TableName: MYSTERY_TABLE, Key: { exchangeId: exchange.id, sk: 'CONFIG' } })),
    ddb.send(
      new GetCommand({
        TableName: MYSTERY_TABLE,
        Key: { exchangeId: exchange.id, sk: `CASE#${userId}` },
      }),
    ),
  ]);
  const config =
    (cfgRes.Item as MysteryScheduleConfig | undefined) ??
    buildDefaultMysterySchedule(exchange.createdAt, exchange.exchangeDate);
  if (!config.enabled) return true;
  const guesses = ((caseRes.Item?.guesses as Array<{ isCorrect: boolean }>) ?? []);
  const solved = guesses.some((g) => g.isCorrect);
  const revealMs = Date.parse(config.revealAt);
  const dateReached = !Number.isNaN(revealMs) && Date.now() >= revealMs;
  return solved || dateReached;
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
    return jsonResponse(403, { error: 'Only event participants can access the Memory Wall' });
  }

  const isOrganizer = exchange.organizerId === caller.userId;
  const byUserId = new Map(activeParticipants.map((p) => [p.userId, p]));

  // GET /exchanges/{exchangeId}/memory-wall
  if (method === 'GET' && path.endsWith('/memory-wall')) {
    const [postsRes, assignRes, myRevealAuthorized] = await Promise.all([
      ddb.send(
        new QueryCommand({
          TableName: MEMORY_WALL_TABLE,
          KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
          ExpressionAttributeValues: { ':pk': exchangeId, ':prefix': 'POST#' },
        }),
      ),
      ddb.send(
        new QueryCommand({
          TableName: ASSIGNMENT_TABLE,
          KeyConditionExpression: 'exchangeId = :eid',
          ExpressionAttributeValues: { ':eid': exchangeId },
        }),
      ),
      isRevealAuthorizedForUser(exchange, caller.userId),
    ]);

    const assignments = (assignRes.Items ?? []) as AssignmentRecord[];
    const santaByRecipient = new Map(assignments.map((a) => [a.receiverId, a.giverId]));

    let mySecretSantaName: string | undefined;
    if (myRevealAuthorized) {
      const mySantaId = santaByRecipient.get(caller.userId);
      if (mySantaId) mySecretSantaName = byUserId.get(mySantaId)?.displayName;
    }

    const rawPosts = (postsRes.Items ?? []) as StoredWallPost[];
    const visiblePosts: MemoryWallPost[] = [];
    for (const raw of rawPosts) {
      if (raw.moderatedHidden && !isOrganizer) continue;
      if ((raw.hiddenByUserIds ?? []).includes(caller.userId)) continue;

      const resolvedImageUrl = await resolveImageUrlFromS3(raw);
      let connectedSantaName: string | undefined;
      if (raw.mentionSecretSanta) {
        const authorAuthorized = await isRevealAuthorizedForUser(exchange, raw.authorUserId);
        if (authorAuthorized) {
          const santaId = santaByRecipient.get(raw.authorUserId);
          if (santaId) connectedSantaName = byUserId.get(santaId)?.displayName;
        }
      }

      const { pk: _pk, sk: _sk, ...clean } = raw;
      visiblePosts.push({
        ...clean,
        imageUrl: resolvedImageUrl,
        connectedSantaName,
      });
    }

    visiblePosts.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    const payload: MemoryWallResponse = {
      exchangeId,
      exchangeName: exchange.name,
      isOrganizer,
      myRevealAuthorized,
      mySecretSantaName,
      posts: visiblePosts,
      participants: activeParticipants.map((p) => ({
        userId: p.userId,
        displayName: p.displayName,
        city: p.city,
      })),
    };
    return jsonResponse(200, payload);
  }

  // POST /exchanges/{exchangeId}/memory-wall -> create new Memory Wall post
  if (method === 'POST' && path.endsWith('/memory-wall')) {
    const rawBody = parseJsonBody(event);
    const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
    const parsed = memoryWallPostInputSchema.safeParse({ ...bodyObj, exchangeId });
    if (!parsed.success) {
      return jsonResponse(400, { error: 'Invalid memory post', details: parsed.error.flatten() });
    }

    if (
      (parsed.data.type === 'GROUP_PICTURE' || parsed.data.taggedUserIds.length > 0) &&
      !parsed.data.consentConfirmed
    ) {
      return jsonResponse(400, {
        error: 'Please confirm participant consent before publishing group or tagged photos.',
      });
    }

    const postId = randomUUID();
    const now = new Date().toISOString();
    let imageKey: string | undefined;
    let storedImageUrl: string | undefined = parsed.data.imageUrl || undefined;

    if (parsed.data.imageUrl && parsed.data.imageUrl.startsWith('data:image/')) {
      const img = parseDataImage(parsed.data.imageUrl);
      if (img) {
        imageKey = `${exchangeId}/${postId}.${img.ext}`;
        await s3.send(
          new PutObjectCommand({
            Bucket: MEMORY_WALL_BUCKET,
            Key: imageKey,
            Body: img.buffer,
            ContentType: img.mime,
          }),
        );
        storedImageUrl = undefined;
      }
    }

    const taggedUserIds = parsed.data.taggedUserIds.filter((uid) => byUserId.has(uid));
    const taggedNames = taggedUserIds.map((uid) => byUserId.get(uid)!.displayName);

    const post: MemoryWallPost = {
      id: postId,
      exchangeId,
      authorUserId: caller.userId,
      authorName: me.displayName,
      type: parsed.data.type,
      title: parsed.data.title,
      caption: parsed.data.caption,
      reactionNote: parsed.data.reactionNote || undefined,
      imageUrl: storedImageUrl,
      imageKey,
      eventDate: parsed.data.eventDate,
      timelinePhase: parsed.data.timelinePhase,
      taggedUserIds,
      taggedNames,
      consentConfirmed: parsed.data.consentConfirmed,
      mentionSecretSanta: parsed.data.mentionSecretSanta,
      includeInAlbum: parsed.data.includeInAlbum,
      reactions: { LOVE: [], CHRISTMAS: [], FUNNY: [], MAGICAL: [] },
      comments: [],
      hiddenByUserIds: [],
      reports: [],
      moderatedHidden: false,
      createdAt: now,
      updatedAt: now,
    };

    await ddb.send(
      new PutCommand({
        TableName: MEMORY_WALL_TABLE,
        Item: { pk: exchangeId, sk: `POST#${postId}`, ...post },
      }),
    );

    recordBusinessMetric('MemoryWallPostCreated');
    return jsonResponse(201, { post: { ...post, imageUrl: parsed.data.imageUrl || undefined } });
  }

  // POST /exchanges/{exchangeId}/memory-wall/album -> AI Memory Album Generator
  if (method === 'POST' && path.endsWith('/memory-wall/album')) {
    const postsRes = await ddb.send(
      new QueryCommand({
        TableName: MEMORY_WALL_TABLE,
        KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
        ExpressionAttributeValues: { ':pk': exchangeId, ':prefix': 'POST#' },
      }),
    );
    const posts = ((postsRes.Items ?? []) as StoredWallPost[]).map(
      ({ pk: _pk, sk: _sk, ...rest }) => rest as MemoryWallPost,
    );

    try {
      const story = await generateAlbumStoryWithGemini({
        exchangeId,
        exchangeName: exchange.name,
        posts,
      });
      logger.info('Christmas Memory Album generated', {
        exchangeId,
        source: story.source,
        totalMemoriesIncluded: story.totalMemoriesIncluded,
      });
      return jsonResponse(200, { story });
    } catch (err) {
      return jsonResponse(400, {
        error: err instanceof Error ? err.message : 'Unable to generate memory album',
      });
    }
  }

  const postId = event.pathParameters?.postId;
  if (!postId) return jsonResponse(404, { error: 'Route not found' });

  const postRes = await ddb.send(
    new GetCommand({ TableName: MEMORY_WALL_TABLE, Key: { pk: exchangeId, sk: `POST#${postId}` } }),
  );
  const existing = postRes.Item as StoredWallPost | undefined;
  if (!existing) return jsonResponse(404, { error: 'Memory post not found' });

  // POST /exchanges/{exchangeId}/memory-wall/{postId}/react
  if (method === 'POST' && path.endsWith('/react')) {
    const parsed = memoryWallReactionSchema.safeParse({
      ...(typeof parseJsonBody(event) === 'object' ? (parseJsonBody(event) as object) : {}),
      exchangeId,
    });
    if (!parsed.success) return jsonResponse(400, { error: 'Invalid reaction' });

    const rType: MemoryReactionType = parsed.data.reaction;
    const reactions = {
      LOVE: [...(existing.reactions?.LOVE ?? [])],
      CHRISTMAS: [...(existing.reactions?.CHRISTMAS ?? [])],
      FUNNY: [...(existing.reactions?.FUNNY ?? [])],
      MAGICAL: [...(existing.reactions?.MAGICAL ?? [])],
    };
    const arr = reactions[rType];
    if (arr.includes(caller.userId)) {
      reactions[rType] = arr.filter((id) => id !== caller.userId);
    } else {
      reactions[rType] = [...arr, caller.userId];
    }

    const updated: StoredWallPost = {
      ...existing,
      reactions,
      updatedAt: new Date().toISOString(),
    };
    await ddb.send(new PutCommand({ TableName: MEMORY_WALL_TABLE, Item: updated }));
    const { pk: _pk, sk: _sk, ...clean } = updated;
    return jsonResponse(200, { post: clean });
  }

  // POST /exchanges/{exchangeId}/memory-wall/{postId}/comment
  if (method === 'POST' && path.endsWith('/comment')) {
    const parsed = memoryWallCommentSchema.safeParse({
      ...(typeof parseJsonBody(event) === 'object' ? (parseJsonBody(event) as object) : {}),
      exchangeId,
    });
    if (!parsed.success) return jsonResponse(400, { error: 'Comment cannot be empty' });

    const comment = {
      id: randomUUID(),
      authorUserId: caller.userId,
      authorName: me.displayName,
      text: parsed.data.text,
      createdAt: new Date().toISOString(),
    };
    const updated: StoredWallPost = {
      ...existing,
      comments: [...(existing.comments ?? []), comment],
      updatedAt: comment.createdAt,
    };
    await ddb.send(new PutCommand({ TableName: MEMORY_WALL_TABLE, Item: updated }));
    return jsonResponse(200, { comment });
  }

  // POST /exchanges/{exchangeId}/memory-wall/{postId}/moderate
  if (method === 'POST' && path.endsWith('/moderate')) {
    const parsed = memoryWallModerationSchema.safeParse({
      ...(typeof parseJsonBody(event) === 'object' ? (parseJsonBody(event) as object) : {}),
      exchangeId,
    });
    if (!parsed.success) return jsonResponse(400, { error: 'Invalid moderation action' });

    const updated = { ...existing };
    if (parsed.data.action === 'HIDE_FOR_ME') {
      const set = new Set(updated.hiddenByUserIds ?? []);
      set.add(caller.userId);
      updated.hiddenByUserIds = Array.from(set);
    } else if (parsed.data.action === 'REPORT') {
      updated.reports = [
        ...(updated.reports ?? []),
        {
          userId: caller.userId,
          reason: parsed.data.reason || 'Inappropriate content',
          createdAt: new Date().toISOString(),
        },
      ];
    } else {
      if (!isOrganizer) return jsonResponse(403, { error: 'Organizer only moderation action' });
      updated.moderatedHidden = parsed.data.action === 'MODERATE_HIDE';
    }
    updated.updatedAt = new Date().toISOString();
    await ddb.send(new PutCommand({ TableName: MEMORY_WALL_TABLE, Item: updated }));
    return jsonResponse(200, { updated: true });
  }

  // PUT /exchanges/{exchangeId}/memory-wall/{postId} -> author edits own post
  if (method === 'PUT') {
    if (existing.authorUserId !== caller.userId) {
      return jsonResponse(403, { error: 'Only the uploader can edit this memory' });
    }
    const parsed = memoryWallPostInputSchema.safeParse({
      ...(typeof parseJsonBody(event) === 'object' ? (parseJsonBody(event) as object) : {}),
      exchangeId,
    });
    if (!parsed.success) return jsonResponse(400, { error: 'Invalid memory post update' });

    if (
      (parsed.data.type === 'GROUP_PICTURE' || parsed.data.taggedUserIds.length > 0) &&
      !parsed.data.consentConfirmed
    ) {
      return jsonResponse(400, {
        error: 'Participant consent confirmation is required for tagged/group photos.',
      });
    }

    const taggedUserIds = parsed.data.taggedUserIds.filter((uid) => byUserId.has(uid));
    const taggedNames = taggedUserIds.map((uid) => byUserId.get(uid)!.displayName);

    const updated: StoredWallPost = {
      ...existing,
      type: parsed.data.type,
      title: parsed.data.title,
      caption: parsed.data.caption,
      reactionNote: parsed.data.reactionNote || undefined,
      eventDate: parsed.data.eventDate,
      timelinePhase: parsed.data.timelinePhase,
      taggedUserIds,
      taggedNames,
      consentConfirmed: parsed.data.consentConfirmed,
      mentionSecretSanta: parsed.data.mentionSecretSanta,
      includeInAlbum: parsed.data.includeInAlbum,
      updatedAt: new Date().toISOString(),
    };
    await ddb.send(new PutCommand({ TableName: MEMORY_WALL_TABLE, Item: updated }));
    const { pk: _pk, sk: _sk, ...clean } = updated;
    return jsonResponse(200, { post: clean });
  }

  // DELETE /exchanges/{exchangeId}/memory-wall/{postId} -> author or organizer moderation
  if (method === 'DELETE') {
    if (existing.authorUserId !== caller.userId && !isOrganizer) {
      return jsonResponse(403, { error: 'Only the uploader or organizer can delete this memory' });
    }
    if (existing.imageKey) {
      await s3.send(
        new DeleteObjectCommand({ Bucket: MEMORY_WALL_BUCKET, Key: existing.imageKey }),
      );
    }
    await ddb.send(
      new DeleteCommand({ TableName: MEMORY_WALL_TABLE, Key: { pk: exchangeId, sk: `POST#${postId}` } }),
    );
    return jsonResponse(200, { deleted: true, postId });
  }

  return jsonResponse(404, { error: 'Route not found' });
};
