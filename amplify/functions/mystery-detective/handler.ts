import { randomUUID } from 'node:crypto';
import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import {
  ddb,
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
} from '../shared/ddb';
import {
  buildDefaultMysterySchedule,
  evaluateMysteryState,
  type MysteryWishlistData,
} from '../shared/mysteryDetective';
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
  MysteryAdminStats,
  MysteryGuessRecord,
  MysteryScheduleConfig,
  ParticipantRecord,
  WishlistItem,
} from '../shared/types';
import {
  exchangeIdParamSchema,
  mysteryConfigUpdateSchema,
  mysteryGuessSchema,
  mysteryResetSchema,
} from '../shared/validation';

const EXCHANGE_TABLE = process.env.EXCHANGE_TABLE_NAME!;
const PARTICIPANT_TABLE = process.env.PARTICIPANT_TABLE_NAME!;
const WISHLIST_TABLE = process.env.WISHLIST_TABLE_NAME!;
const ASSIGNMENT_TABLE = process.env.ASSIGNMENT_TABLE_NAME!;
const AUDIT_TABLE = process.env.AUDIT_LOG_TABLE_NAME!;
const MYSTERY_TABLE = process.env.MYSTERY_TABLE_NAME!;

interface MysteryCaseItem {
  exchangeId: string;
  sk: string;
  drawVersion: number;
  guesses: MysteryGuessRecord[];
  bonusClueOrders: number[];
  updatedAt: string;
}

interface MysteryConfigItem extends MysteryScheduleConfig {
  exchangeId: string;
  sk: string;
}

function parseWishlistData(raw: Record<string, unknown> | undefined): MysteryWishlistData | undefined {
  if (!raw) return undefined;
  let items: WishlistItem[] = [];
  if (typeof raw.itemsJson === 'string') {
    try {
      const parsed = JSON.parse(raw.itemsJson);
      if (Array.isArray(parsed)) items = parsed as WishlistItem[];
    } catch {
      items = [];
    }
  }
  return {
    items,
    sizesAndAllergies: typeof raw.sizesAndAllergies === 'string' ? raw.sizesAndAllergies : '',
  };
}

async function getOrInitConfig(exchange: ExchangeRecord): Promise<MysteryScheduleConfig> {
  const res = await ddb.send(
    new GetCommand({
      TableName: MYSTERY_TABLE,
      Key: { exchangeId: exchange.id, sk: 'CONFIG' },
    }),
  );
  if (res.Item) {
    return res.Item as MysteryConfigItem;
  }
  const defaults = buildDefaultMysterySchedule(exchange.createdAt, exchange.exchangeDate);
  await ddb.send(
    new PutCommand({
      TableName: MYSTERY_TABLE,
      Item: {
        exchangeId: exchange.id,
        sk: 'CONFIG',
        ...defaults,
      },
    }),
  );
  return defaults;
}

async function findSecretSantaForRecipient(
  exchangeId: string,
  recipientUserId: string,
): Promise<string | undefined> {
  const assignRes = await ddb.send(
    new QueryCommand({
      TableName: ASSIGNMENT_TABLE,
      KeyConditionExpression: 'exchangeId = :eid',
      ExpressionAttributeValues: { ':eid': exchangeId },
    }),
  );
  const rows = (assignRes.Items ?? []) as AssignmentRecord[];
  const match = rows.find((row) => row.receiverId === recipientUserId);
  return match?.giverId;
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const caller = getAuthenticatedCaller(event);
  if (!caller) return jsonResponse(401, { error: 'Unauthorized' });

  const method = event.requestContext.http.method;
  const path = event.rawPath;
  const parsedParam = exchangeIdParamSchema.safeParse({
    exchangeId: event.pathParameters?.exchangeId,
  });
  if (!parsedParam.success) {
    return jsonResponse(400, { error: 'Invalid exchangeId' });
  }
  const { exchangeId } = parsedParam.data;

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
  const activeParticipants = participants.filter((p) => p.status === 'ACTIVE');
  const me = activeParticipants.find((p) => p.userId === caller.userId);
  if (!me) {
    return jsonResponse(403, { error: 'Not an active participant in this exchange' });
  }

  // GET /exchanges/{exchangeId}/mystery/admin -> Organizer stats & schedule config
  if (method === 'GET' && path.endsWith('/mystery/admin')) {
    if (exchange.organizerId !== caller.userId) {
      return jsonResponse(403, { error: 'Organizer only' });
    }
    const [config, casesRes] = await Promise.all([
      getOrInitConfig(exchange),
      ddb.send(
        new QueryCommand({
          TableName: MYSTERY_TABLE,
          KeyConditionExpression: 'exchangeId = :eid AND begins_with(sk, :prefix)',
          ExpressionAttributeValues: { ':eid': exchangeId, ':prefix': 'CASE#' },
        }),
      ),
    ]);

    const cases = (casesRes.Items ?? []) as MysteryCaseItem[];
    const maxGuesses = config.maxGuesses || 3;
    const stats: MysteryAdminStats = {
      exchangeId,
      config,
      totalParticipants: activeParticipants.length,
      participantsWithGuesses: cases.filter((c) => (c.guesses ?? []).length > 0).length,
      totalGuessesSubmitted: cases.reduce((sum, c) => sum + (c.guesses ?? []).length, 0),
      solvedCount: cases.filter((c) => (c.guesses ?? []).some((g) => g.isCorrect)).length,
      outOfGuessesCount: cases.filter(
        (c) => (c.guesses ?? []).length >= maxGuesses && !(c.guesses ?? []).some((g) => g.isCorrect),
      ).length,
    };
    return jsonResponse(200, stats);
  }

  // PUT /exchanges/{exchangeId}/mystery/config -> Organizer updates schedule or toggles enabled
  if (method === 'PUT' && path.endsWith('/mystery/config')) {
    if (exchange.organizerId !== caller.userId) {
      return jsonResponse(403, { error: 'Organizer only' });
    }
    const rawBody = parseJsonBody(event);
    const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
    const parsed = mysteryConfigUpdateSchema.safeParse({ ...bodyObj, exchangeId });
    if (!parsed.success) {
      return jsonResponse(400, { error: 'Invalid mystery schedule configuration' });
    }

    const updated: MysteryScheduleConfig = {
      enabled: parsed.data.enabled,
      clue1UnlockAt: parsed.data.clue1UnlockAt,
      clue2UnlockAt: parsed.data.clue2UnlockAt,
      clue3UnlockAt: parsed.data.clue3UnlockAt,
      clue4UnlockAt: parsed.data.clue4UnlockAt,
      revealAt: parsed.data.revealAt,
      maxGuesses: 3,
      updatedAt: new Date().toISOString(),
    };

    await Promise.all([
      ddb.send(
        new PutCommand({
          TableName: MYSTERY_TABLE,
          Item: { exchangeId, sk: 'CONFIG', ...updated },
        }),
      ),
      ddb.send(
        new PutCommand({
          TableName: AUDIT_TABLE,
          Item: {
            id: randomUUID(),
            exchangeId,
            eventType: 'MYSTERY_CONFIG_UPDATED',
            details: `Mystery Detective ${updated.enabled ? 'enabled' : 'disabled'} and schedule updated.`,
            timestamp: updated.updatedAt,
          },
        }),
      ),
    ]);

    return jsonResponse(200, { config: updated });
  }

  // POST /exchanges/{exchangeId}/mystery/reset -> Organizer explicitly resets guesses & hints
  if (method === 'POST' && path.endsWith('/mystery/reset')) {
    if (exchange.organizerId !== caller.userId) {
      return jsonResponse(403, { error: 'Organizer only' });
    }
    const rawBody = parseJsonBody(event);
    const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
    const parsed = mysteryResetSchema.safeParse({ ...bodyObj, exchangeId });
    if (!parsed.success) {
      return jsonResponse(400, { error: 'Explicit reset confirmation required' });
    }

    const casesRes = await ddb.send(
      new QueryCommand({
        TableName: MYSTERY_TABLE,
        KeyConditionExpression: 'exchangeId = :eid AND begins_with(sk, :prefix)',
        ExpressionAttributeValues: { ':eid': exchangeId, ':prefix': 'CASE#' },
      }),
    );

    const caseItems = (casesRes.Items ?? []) as MysteryCaseItem[];
    await Promise.all([
      ...caseItems.map((item) =>
        ddb.send(
          new DeleteCommand({
            TableName: MYSTERY_TABLE,
            Key: { exchangeId, sk: item.sk },
          }),
        ),
      ),
      ddb.send(
        new PutCommand({
          TableName: AUDIT_TABLE,
          Item: {
            id: randomUUID(),
            exchangeId,
            eventType: 'MYSTERY_RESET',
            details: 'Mystery Detective game progress reset by organizer.',
            timestamp: new Date().toISOString(),
          },
        }),
      ),
    ]);

    return jsonResponse(200, { reset: true, clearedCases: caseItems.length });
  }

  // Load caller-scoped Mystery state (used by GET /mystery and POST /mystery/guess)
  const config = await getOrInitConfig(exchange);
  const caseKey = `CASE#${caller.userId}`;
  const caseRes = await ddb.send(
    new GetCommand({ TableName: MYSTERY_TABLE, Key: { exchangeId, sk: caseKey } }),
  );
  let mysteryCase = caseRes.Item as MysteryCaseItem | undefined;
  if (!mysteryCase || mysteryCase.drawVersion !== exchange.drawVersion) {
    mysteryCase = {
      exchangeId,
      sk: caseKey,
      drawVersion: exchange.drawVersion,
      guesses: [],
      bonusClueOrders: [],
      updatedAt: new Date().toISOString(),
    };
  }

  let secretSanta: ParticipantRecord | undefined;
  let santaWishlist: MysteryWishlistData | undefined;
  if (exchange.status !== 'OPEN') {
    const santaUserId = await findSecretSantaForRecipient(exchangeId, caller.userId);
    if (santaUserId) {
      secretSanta = activeParticipants.find((p) => p.userId === santaUserId);
      const wlRes = await ddb.send(
        new GetCommand({
          TableName: WISHLIST_TABLE,
          Key: { id: `${exchangeId}#${santaUserId}` },
        }),
      );
      santaWishlist = parseWishlistData(wlRes.Item as Record<string, unknown> | undefined);
    }
  }

  const candidates = activeParticipants
    .filter((p) => p.userId !== caller.userId)
    .map((p) => ({
      userId: p.userId,
      displayName: p.displayName,
      city: p.city,
      ribbonColor: p.ribbonColor,
    }));

  // GET /exchanges/{exchangeId}/mystery
  if (method === 'GET' && path.endsWith('/mystery')) {
    const state = evaluateMysteryState({
      exchange,
      config,
      secretSanta,
      recipient: me,
      santaWishlist,
      guesses: mysteryCase.guesses ?? [],
      bonusClueOrders: mysteryCase.bonusClueOrders ?? [],
      candidates,
    });
    return jsonResponse(200, state);
  }

  // POST /exchanges/{exchangeId}/mystery/guess
  if (method === 'POST' && path.endsWith('/mystery/guess')) {
    if (!config.enabled) {
      return jsonResponse(403, { error: 'Mystery Detective is disabled for this exchange' });
    }
    if (exchange.status === 'OPEN' || !secretSanta) {
      return jsonResponse(409, { error: 'The Secret Santa draw has not been run yet' });
    }

    const rawBody = parseJsonBody(event);
    const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
    const parsed = mysteryGuessSchema.safeParse({ ...bodyObj, exchangeId });
    if (!parsed.success) {
      return jsonResponse(400, { error: 'Invalid guess payload' });
    }

    const { guessedUserId } = parsed.data;
    if (guessedUserId === caller.userId) {
      return jsonResponse(400, { error: 'You cannot guess yourself as your Secret Santa' });
    }
    const guessedParticipant = activeParticipants.find((p) => p.userId === guessedUserId);
    if (!guessedParticipant) {
      return jsonResponse(400, { error: 'Selected participant is not active in this exchange' });
    }

    const existingGuesses = [...(mysteryCase.guesses ?? [])];
    if (existingGuesses.some((g) => g.isCorrect)) {
      return jsonResponse(409, { error: 'You have already solved your Secret Santa mystery!' });
    }
    if (existingGuesses.length >= (config.maxGuesses || 3)) {
      return jsonResponse(409, { error: 'No guesses remaining (maximum 3 guesses used)' });
    }
    if (existingGuesses.some((g) => g.guessedUserId === guessedUserId)) {
      return jsonResponse(409, { error: 'You have already guessed this participant' });
    }

    const isCorrect = guessedUserId === secretSanta.userId;
    const now = new Date().toISOString();
    const newGuess: MysteryGuessRecord = {
      id: randomUUID(),
      guessedUserId,
      guessedDisplayName: guessedParticipant.displayName,
      isCorrect,
      createdAt: now,
    };
    const nextGuesses = [...existingGuesses, newGuess];
    const nextBonusOrders = [...(mysteryCase.bonusClueOrders ?? [])];
    let newlyUnlockedClueOrder: number | null = null;

    if (!isCorrect) {
      const preState = evaluateMysteryState({
        exchange,
        config,
        secretSanta,
        recipient: me,
        santaWishlist,
        guesses: existingGuesses,
        bonusClueOrders: nextBonusOrders,
        candidates,
      });
      const nextLocked = preState.clues.find((c) => !c.unlocked);
      if (nextLocked) {
        nextBonusOrders.push(nextLocked.order);
        newlyUnlockedClueOrder = nextLocked.order;
      }
    }

    await ddb.send(
      new PutCommand({
        TableName: MYSTERY_TABLE,
        Item: {
          exchangeId,
          sk: caseKey,
          drawVersion: exchange.drawVersion,
          guesses: nextGuesses,
          bonusClueOrders: nextBonusOrders,
          updatedAt: now,
        },
      }),
    );

    const updatedState = evaluateMysteryState({
      exchange,
      config,
      secretSanta,
      recipient: me,
      santaWishlist,
      guesses: nextGuesses,
      bonusClueOrders: nextBonusOrders,
      candidates,
    });

    logger.info('Mystery guess processed', {
      exchangeId,
      isCorrect,
      attemptsUsed: nextGuesses.length,
    });
    recordBusinessMetric('MysteryGuessSubmitted');

    return jsonResponse(200, {
      state: updatedState,
      guessResult: {
        isCorrect,
        newlyUnlockedClueOrder,
        message: isCorrect
          ? 'Case cracked! You uncovered your Secret Santa!'
          : newlyUnlockedClueOrder
            ? `Ho ho no — not ${guessedParticipant.displayName}! Clue #${newlyUnlockedClueOrder} has been unlocked to help your investigation.`
            : `Not ${guessedParticipant.displayName}! Keep studying your unlocked clues.`,
      },
    });
  }

  return jsonResponse(404, { error: 'Route not found' });
};
