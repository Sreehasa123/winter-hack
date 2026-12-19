import { checkFeasibility, generateDraw } from '../../amplify/functions/shared/drawAlgorithm';
import { repairDrawOnDropout } from '../../amplify/functions/shared/repairAlgorithm';
import type {
  AuditLogRecord,
  ExchangeRecord,
  FeasibilityResult,
  ForbiddenPairInput,
  ForbiddenPairRecord,
  GiftQuestionRecord,
  ParticipantRecord,
  WishlistItem,
} from '../../amplify/functions/shared/types';

export interface MockUser {
  userId: string;
  email: string;
  displayName: string;
  city: string;
}

export interface ExchangeDetailResponse {
  exchange: ExchangeRecord;
  participants: Omit<ParticipantRecord, 'email'>[];
  forbiddenPairs: ForbiddenPairRecord[];
  auditLogs: AuditLogRecord[];
}

export interface MyAssignmentResponse {
  exchangeId: string;
  drawVersion: number;
  budgetAmount: number;
  currency: string;
  exchangeDate: string;
  recipient: {
    userId: string;
    displayName: string;
    city: string;
    ribbonColor: string;
  };
}

export interface WishlistPayload {
  items: WishlistItem[];
  sizesAndAllergies: string;
  updatedAt: string | null;
}

export interface QaResponse {
  forMyGiftee: GiftQuestionRecord[];
  askedToMe: GiftQuestionRecord[];
}

interface MockDatabase {
  currentUser: MockUser;
  exchanges: ExchangeRecord[];
  participants: ParticipantRecord[];
  forbiddenPairs: ForbiddenPairRecord[];
  wishlists: Record<string, WishlistPayload>; // key: `${exchangeId}#${userId}`
  assignments: Record<string, Record<string, string>>; // exchangeId -> { giverId: receiverId }
  auditLogs: AuditLogRecord[];
  questions: GiftQuestionRecord[];
}

const STORAGE_KEY = 'secret_santa_sorted_mock_v1';

const DEMO_USERS: MockUser[] = [
  { userId: 'user-alex', email: 'alex@northpole.dev', displayName: 'Alex Rivera', city: 'Seattle' },
  { userId: 'user-priya', email: 'priya@northpole.dev', displayName: 'Priya Nair', city: 'Mumbai' },
  { userId: 'user-liam', email: 'liam@northpole.dev', displayName: 'Liam Chen', city: 'London' },
  { userId: 'user-maya', email: 'maya@northpole.dev', displayName: 'Maya Sato', city: 'Tokyo' },
  { userId: 'user-sam', email: 'sam@northpole.dev', displayName: 'Sam Patel', city: 'Toronto' },
];

function createSeedDatabase(): MockDatabase {
  const exId = 'demo-global-2026';
  const now = new Date().toISOString();
  const futureDate = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString().slice(0, 10);
  const ribbons = ['#B3202A', '#0F5132', '#F5C542', '#1D4ED8', '#9333EA'];

  const participants: ParticipantRecord[] = DEMO_USERS.map((u, idx) => ({
    id: `${exId}#${u.userId}`,
    exchangeId: exId,
    userId: u.userId,
    displayName: u.displayName,
    email: u.email,
    city: u.city,
    status: 'ACTIVE',
    wishlistReady: true,
    ribbonColor: ribbons[idx % ribbons.length]!,
    joinedAt: now,
  }));

  const wishlists: Record<string, WishlistPayload> = {
    [`${exId}#user-alex`]: {
      items: [
        {
          id: 'w1',
          title: 'Pour-over coffee kettle',
          url: 'https://example.com/kettle',
          note: 'Matte black if possible!',
        },
        { id: 'w2', title: 'Wool hiking socks', note: 'Size M' },
      ],
      sizesAndAllergies: 'Unisex M, no peanuts',
      updatedAt: now,
    },
    [`${exId}#user-priya`]: {
      items: [
        {
          id: 'w3',
          title: 'Artisanal matcha whisk set',
          url: 'https://example.com/matcha',
          note: 'Love ceramic bowls',
        },
        { id: 'w4', title: 'Hardcover sci-fi novel', note: 'Project Hail Mary or similar' },
      ],
      sizesAndAllergies: 'Tea lover, vegan snacks only',
      updatedAt: now,
    },
    [`${exId}#user-liam`]: {
      items: [
        { id: 'w5', title: 'Mechanical keyboard keycaps', note: 'Warm retro colorways' },
        { id: 'w6', title: 'Cozy fleece beanie', note: 'Forest green or navy' },
      ],
      sizesAndAllergies: 'No allergies',
      updatedAt: now,
    },
    [`${exId}#user-maya`]: {
      items: [
        {
          id: 'w7',
          title: 'Fountain pen & ink bottle',
          url: 'https://example.com/ink',
          note: 'Fine nib, deep blue ink',
        },
        { id: 'w8', title: 'Desk succulent planter', note: 'Minimalist ceramic' },
      ],
      sizesAndAllergies: 'Scent-free candles preferred',
      updatedAt: now,
    },
    [`${exId}#user-sam`]: {
      items: [
        { id: 'w9', title: 'Board game: Azul or Wingspan', note: 'Great for game nights' },
        { id: 'w10', title: 'Hot chocolate sampler', note: 'Dark chocolate!' },
      ],
      sizesAndAllergies: 'Size L, lactose intolerant',
      updatedAt: now,
    },
  };

  return {
    currentUser: DEMO_USERS[0]!,
    exchanges: [
      {
        id: exId,
        name: 'Global Friends Christmas 2026',
        organizerId: 'user-alex',
        budgetAmount: 35,
        currency: 'USD',
        exchangeDate: futureDate,
        inviteCode: 'SNOW-2026-GIFT',
        status: 'OPEN',
        drawVersion: 0,
        singleCycleMode: true,
        createdAt: now,
      },
    ],
    participants,
    forbiddenPairs: [
      {
        id: `${exId}#user-alex#user-priya`,
        exchangeId: exId,
        userAId: 'user-alex',
        userBId: 'user-priya',
      },
    ],
    wishlists,
    assignments: {},
    auditLogs: [
      {
        id: 'audit-seed-1',
        exchangeId: exId,
        eventType: 'EXCHANGE_CREATED',
        details: 'Demo exchange seeded with 5 friends across 5 cities.',
        timestamp: now,
      },
    ],
    questions: [],
  };
}

function loadDb(): MockDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as MockDatabase;
  } catch {
    // Fallback to seed DB
  }
  const seed = createSeedDatabase();
  saveDb(seed);
  return seed;
}

function saveDb(db: MockDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota issues in test environments
  }
}

export const mockEngine = {
  demoUsers: DEMO_USERS,

  reset(): MockDatabase {
    const fresh = createSeedDatabase();
    saveDb(fresh);
    return fresh;
  },

  getCurrentUser(): MockUser {
    return loadDb().currentUser;
  },

  switchDemoUser(userId: string): MockUser {
    const db = loadDb();
    const found = DEMO_USERS.find((u) => u.userId === userId);
    if (!found) throw new Error('Demo user not found');
    db.currentUser = found;
    saveDb(db);
    return found;
  },

  signInEmail(email: string, displayName?: string, city?: string): MockUser {
    const db = loadDb();
    const existing = DEMO_USERS.find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (existing) {
      db.currentUser = existing;
      saveDb(db);
      return existing;
    }
    const cleanId = `user-${email
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 12)}`;
    const user: MockUser = {
      userId: cleanId,
      email,
      displayName: displayName?.trim() || email.split('@')[0] || 'Elf',
      city: city?.trim() || 'North Pole',
    };
    db.currentUser = user;
    saveDb(db);
    return user;
  },

  listExchanges(): ExchangeRecord[] {
    const db = loadDb();
    const myIds = new Set(
      db.participants
        .filter((p) => p.userId === db.currentUser.userId && p.status === 'ACTIVE')
        .map((p) => p.exchangeId),
    );
    return db.exchanges.filter((e) => myIds.has(e.id));
  },

  getExchangeDetail(exchangeId: string): ExchangeDetailResponse {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    const participants = db.participants.filter((p) => p.exchangeId === exchangeId);
    const isOrganizer = exchange.organizerId === db.currentUser.userId;
    return {
      exchange: {
        ...exchange,
        inviteCode: isOrganizer ? exchange.inviteCode : 'HIDDEN',
      },
      participants: participants.map(({ email: _e, ...rest }) => rest),
      forbiddenPairs: isOrganizer
        ? db.forbiddenPairs.filter((f) => f.exchangeId === exchangeId)
        : [],
      auditLogs: db.auditLogs.filter((a) => a.exchangeId === exchangeId),
    };
  },

  createExchange(input: {
    name: string;
    budgetAmount: number;
    currency: string;
    exchangeDate: string;
    displayName: string;
    city: string;
    singleCycleMode?: boolean;
  }): ExchangeRecord {
    const db = loadDb();
    const now = new Date().toISOString();
    const id = `ex-${Math.random().toString(36).slice(2, 10)}`;
    const code = `XMAS-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const exchange: ExchangeRecord = {
      id,
      name: input.name,
      organizerId: db.currentUser.userId,
      budgetAmount: input.budgetAmount,
      currency: input.currency,
      exchangeDate: input.exchangeDate,
      inviteCode: code,
      status: 'OPEN',
      drawVersion: 0,
      singleCycleMode: Boolean(input.singleCycleMode),
      createdAt: now,
    };
    db.exchanges.unshift(exchange);
    db.participants.push({
      id: `${id}#${db.currentUser.userId}`,
      exchangeId: id,
      userId: db.currentUser.userId,
      displayName: input.displayName,
      email: db.currentUser.email,
      city: input.city,
      status: 'ACTIVE',
      wishlistReady: false,
      ribbonColor: '#B3202A',
      joinedAt: now,
    });
    db.auditLogs.push({
      id: `audit-${Date.now()}`,
      exchangeId: id,
      eventType: 'EXCHANGE_CREATED',
      details: 'Exchange created.',
      timestamp: now,
    });
    saveDb(db);
    return exchange;
  },

  joinExchange(input: { inviteCode: string; displayName: string; city: string }): ExchangeRecord {
    const db = loadDb();
    const exchange = db.exchanges.find(
      (e) => e.inviteCode === input.inviteCode.trim().toUpperCase(),
    );
    if (!exchange) throw new Error('Invite code not found or revoked');
    if (exchange.status !== 'OPEN') throw new Error('This exchange has already completed its draw');

    const existing = db.participants.find(
      (p) =>
        p.exchangeId === exchange.id && p.userId === db.currentUser.userId && p.status === 'ACTIVE',
    );
    if (!existing) {
      const ribbons = ['#B3202A', '#0F5132', '#F5C542', '#1D4ED8', '#9333EA', '#0E7490'];
      const count = db.participants.filter((p) => p.exchangeId === exchange.id).length;
      const now = new Date().toISOString();
      db.participants.push({
        id: `${exchange.id}#${db.currentUser.userId}`,
        exchangeId: exchange.id,
        userId: db.currentUser.userId,
        displayName: input.displayName,
        email: db.currentUser.email,
        city: input.city,
        status: 'ACTIVE',
        wishlistReady: false,
        ribbonColor: ribbons[count % ribbons.length]!,
        joinedAt: now,
      });
      db.auditLogs.push({
        id: `audit-${Date.now()}`,
        exchangeId: exchange.id,
        eventType: 'PARTICIPANT_JOINED',
        details: 'A participant joined the exchange.',
        timestamp: now,
      });
      saveDb(db);
    }
    return exchange;
  },

  updateForbiddenPairs(exchangeId: string, pairs: ForbiddenPairInput[]): FeasibilityResult {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    if (exchange.organizerId !== db.currentUser.userId) throw new Error('Organizer only');
    if (exchange.status !== 'OPEN') throw new Error('Cannot change off-limits pairs after draw');

    db.forbiddenPairs = db.forbiddenPairs.filter((p) => p.exchangeId !== exchangeId);
    const seen = new Set<string>();
    for (const pair of pairs) {
      if (pair.userAId === pair.userBId) continue;
      const sorted = [pair.userAId, pair.userBId].sort();
      const key = `${exchangeId}#${sorted[0]}#${sorted[1]}`;
      if (!seen.has(key)) {
        seen.add(key);
        db.forbiddenPairs.push({
          id: key,
          exchangeId,
          userAId: sorted[0]!,
          userBId: sorted[1]!,
        });
      }
    }
    saveDb(db);

    const activeIds = db.participants
      .filter((p) => p.exchangeId === exchangeId && p.status === 'ACTIVE')
      .map((p) => p.userId);
    return checkFeasibility(
      activeIds,
      db.forbiddenPairs.filter((p) => p.exchangeId === exchangeId),
      exchange.singleCycleMode,
    );
  },

  rotateInviteCode(exchangeId: string): string {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    if (exchange.organizerId !== db.currentUser.userId) throw new Error('Organizer only');
    const code = `XMAS-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    exchange.inviteCode = code;
    saveDb(db);
    return code;
  },

  runDraw(
    exchangeId: string,
    singleCycleMode?: boolean,
  ): { drawVersion: number; participantCount: number } {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    if (exchange.organizerId !== db.currentUser.userId)
      throw new Error('Only organizer can run draw');
    if (exchange.status !== 'OPEN') throw new Error('Draw already completed');

    const activeIds = db.participants
      .filter((p) => p.exchangeId === exchangeId && p.status === 'ACTIVE')
      .map((p) => p.userId);
    const forbidden = db.forbiddenPairs.filter((p) => p.exchangeId === exchangeId);
    const useSingle = singleCycleMode ?? exchange.singleCycleMode;

    const result = generateDraw(activeIds, forbidden, { singleCycleMode: useSingle });
    const now = new Date().toISOString();

    exchange.status = 'DRAWN';
    exchange.singleCycleMode = useSingle;
    exchange.drawVersion += 1;
    db.assignments[exchangeId] = result.assignments;
    db.auditLogs.push({
      id: `audit-${Date.now()}`,
      exchangeId,
      eventType: 'DRAW_COMPLETED',
      details: `Draw completed for ${activeIds.length} active participants (v${exchange.drawVersion}). SES emails simulated in sandbox log.`,
      timestamp: now,
    });
    saveDb(db);

    return { drawVersion: exchange.drawVersion, participantCount: activeIds.length };
  },

  getMyAssignment(exchangeId: string): MyAssignmentResponse {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    if (exchange.status === 'OPEN') throw new Error('Draw has not been run yet');
    const receiverId = db.assignments[exchangeId]?.[db.currentUser.userId];
    if (!receiverId) throw new Error('No assignment found for current participant');
    const recipient = db.participants.find(
      (p) => p.exchangeId === exchangeId && p.userId === receiverId,
    );
    if (!recipient) throw new Error('Recipient not found');

    return {
      exchangeId,
      drawVersion: exchange.drawVersion,
      budgetAmount: exchange.budgetAmount,
      currency: exchange.currency,
      exchangeDate: exchange.exchangeDate,
      recipient: {
        userId: recipient.userId,
        displayName: recipient.displayName,
        city: recipient.city,
        ribbonColor: recipient.ribbonColor,
      },
    };
  },

  handleDropout(
    exchangeId: string,
    droppedUserId: string,
  ): { affectedCount: number; drawVersion: number } {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    if (exchange.organizerId !== db.currentUser.userId) throw new Error('Organizer only');

    const target = db.participants.find(
      (p) => p.exchangeId === exchangeId && p.userId === droppedUserId && p.status === 'ACTIVE',
    );
    if (!target) throw new Error('Active participant not found');

    const activeIds = db.participants
      .filter((p) => p.exchangeId === exchangeId && p.status === 'ACTIVE')
      .map((p) => p.userId);
    const now = new Date().toISOString();

    if (exchange.status === 'OPEN') {
      target.status = 'DROPPED';
      if (exchange.organizerId === droppedUserId) {
        const nextOrg = activeIds.find((id) => id !== droppedUserId);
        if (nextOrg) exchange.organizerId = nextOrg;
      }
      db.auditLogs.push({
        id: `audit-${Date.now()}`,
        exchangeId,
        eventType: 'PARTICIPANT_REMOVED_PRE_DRAW',
        details: 'A participant left before the draw.',
        timestamp: now,
      });
      saveDb(db);
      return { affectedCount: 0, drawVersion: exchange.drawVersion };
    }

    const currentAssignments = db.assignments[exchangeId] ?? {};
    const repair = repairDrawOnDropout({
      currentAssignments,
      droppedUserId,
      activeParticipantIds: activeIds,
      forbiddenPairs: db.forbiddenPairs.filter((p) => p.exchangeId === exchangeId),
      singleCycleMode: exchange.singleCycleMode,
      currentOrganizerId: exchange.organizerId,
    });

    target.status = 'DROPPED';
    delete db.wishlists[`${exchangeId}#${droppedUserId}`];
    db.assignments[exchangeId] = repair.assignments;
    exchange.drawVersion += 1;
    if (repair.newOrganizerId) exchange.organizerId = repair.newOrganizerId;

    db.auditLogs.push({
      id: `audit-${Date.now()}`,
      exchangeId,
      eventType: 'DROPOUT_REPAIRED',
      details: `Draw repaired via ${repair.strategy}; ${repair.affectedCount} assignment(s) updated (v${exchange.drawVersion}).`,
      timestamp: now,
    });
    saveDb(db);

    return { affectedCount: repair.affectedCount, drawVersion: exchange.drawVersion };
  },

  getMyWishlist(exchangeId: string): WishlistPayload {
    const db = loadDb();
    return (
      db.wishlists[`${exchangeId}#${db.currentUser.userId}`] ?? {
        items: [],
        sizesAndAllergies: '',
        updatedAt: null,
      }
    );
  },

  saveMyWishlist(exchangeId: string, items: WishlistItem[], sizesAndAllergies: string): void {
    const db = loadDb();
    const now = new Date().toISOString();
    db.wishlists[`${exchangeId}#${db.currentUser.userId}`] = {
      items,
      sizesAndAllergies,
      updatedAt: now,
    };
    const part = db.participants.find(
      (p) => p.exchangeId === exchangeId && p.userId === db.currentUser.userId,
    );
    if (part) part.wishlistReady = items.length > 0;
    saveDb(db);
  },

  getRecipientWishlist(exchangeId: string): WishlistPayload {
    const db = loadDb();
    const receiverId = db.assignments[exchangeId]?.[db.currentUser.userId];
    if (!receiverId) throw new Error('Draw not completed yet');
    return (
      db.wishlists[`${exchangeId}#${receiverId}`] ?? {
        items: [],
        sizesAndAllergies: '',
        updatedAt: null,
      }
    );
  },

  getQa(exchangeId: string): QaResponse {
    const db = loadDb();
    const myRecipientId = db.assignments[exchangeId]?.[db.currentUser.userId];
    const all = db.questions.filter((q) => q.exchangeId === exchangeId);
    return {
      forMyGiftee: myRecipientId ? all.filter((q) => q.recipientId === myRecipientId) : [],
      askedToMe: all.filter((q) => q.recipientId === db.currentUser.userId),
    };
  },

  askAnonymousQuestion(exchangeId: string, questionText: string): GiftQuestionRecord {
    const db = loadDb();
    const myRecipientId = db.assignments[exchangeId]?.[db.currentUser.userId];
    if (!myRecipientId) throw new Error('Draw not completed yet');
    const q: GiftQuestionRecord = {
      id: `q-${Date.now()}`,
      exchangeId,
      recipientId: myRecipientId,
      questionText,
      createdAt: new Date().toISOString(),
    };
    db.questions.push(q);
    saveDb(db);
    return q;
  },

  answerQuestion(exchangeId: string, questionId: string, answerText: string): void {
    const db = loadDb();
    const q = db.questions.find(
      (item) =>
        item.id === questionId &&
        item.exchangeId === exchangeId &&
        item.recipientId === db.currentUser.userId,
    );
    if (!q) throw new Error('Question not found');
    q.answerText = answerText;
    q.answeredAt = new Date().toISOString();
    saveDb(db);
  },

  resendInvites(exchangeId: string): { sent: number; fallbackLogged: number } {
    const db = loadDb();
    const count = db.participants.filter(
      (p) => p.exchangeId === exchangeId && p.status === 'ACTIVE',
    ).length;
    db.auditLogs.push({
      id: `audit-${Date.now()}`,
      exchangeId,
      eventType: 'EXCHANGE_CREATED',
      details: `Invite reminders logged locally for ${count} active participant(s).`,
      timestamp: new Date().toISOString(),
    });
    saveDb(db);
    return { sent: 0, fallbackLogged: count };
  },
};
