import { checkFeasibility, generateDraw } from '../../amplify/functions/shared/drawAlgorithm';
import { repairDrawOnDropout } from '../../amplify/functions/shared/repairAlgorithm';
import { sanitizePlainText } from '../../amplify/functions/shared/sanitize';
import type {
  AuditLogRecord,
  ExchangeRecord,
  FeasibilityResult,
  ForbiddenPairInput,
  ForbiddenPairRecord,
  GiftNoteRecord,
  GiftNoteStatus,
  GiftQuestionRecord,
  LetterSignaturePolicy,
  MemberRosterView,
  ParticipantRecord,
  SignatureMode,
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
  participants: MemberRosterView[];
  forbiddenPairs: ForbiddenPairRecord[];
  auditLogs: AuditLogRecord[];
}

export interface ListMembersResponse {
  exchangeId: string;
  isOrganizer: boolean;
  joinedCount: number;
  privacyNotice: string;
  members: MemberRosterView[];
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
  drawVersion?: number;
  boughtItemIds?: string[];
}

export interface MyLetterResponse {
  note: {
    body: string;
    signatureMode: SignatureMode;
    giftDescription: string;
    status: GiftNoteStatus;
    thankYouText?: string;
    thankYouAt?: string;
    needsReaddressing: boolean;
    updatedAt: string;
  } | null;
  letterSignaturePolicy: LetterSignaturePolicy;
  locked: boolean;
}

export interface IncomingGiftNoteResponse {
  body: string;
  signatureMode: SignatureMode;
  signatureLabel: string;
  giftDescription: string;
  openedAt: string;
  thankYouText?: string;
  isDefaultNote: boolean;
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
  boughtItems: Record<string, string[]>; // key: `${exchangeId}#${giverId}`
  giftNotes: Record<string, GiftNoteRecord>; // key: `${exchangeId}#${giverId}`
  auditLogs: AuditLogRecord[];
  questions: GiftQuestionRecord[];
}

const STORAGE_KEY = 'secret_santa_sorted_mock_v2';
const DEFAULT_SANTA_NOTE = 'Merry Christmas! Your Secret Santa picked this with love.';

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
    letterWritten: false,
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
        letterSignaturePolicy: 'GIVER_CHOICE',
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
    boughtItems: {},
    giftNotes: {},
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

function isExchangeRevealOpen(exchange: ExchangeRecord): boolean {
  return (
    exchange.status === 'REVEAL_OPEN' ||
    exchange.status === 'CLOSED' ||
    Boolean(
      exchange.status === 'DRAWN' &&
      exchange.revealOpenAt &&
      Date.now() >= Date.parse(exchange.revealOpenAt),
    )
  );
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
    const callerMember = participants.find(
      (p) => p.userId === db.currentUser.userId && p.status !== 'DROPPED',
    );
    if (!callerMember) throw new Error('Forbidden: not a member of this exchange');

    const isOrganizer = exchange.organizerId === db.currentUser.userId;
    return {
      exchange: {
        ...exchange,
        inviteCode: isOrganizer ? exchange.inviteCode : 'HIDDEN',
      },
      participants: participants.map((p) => ({
        id: p.id,
        exchangeId: p.exchangeId,
        userId: p.userId,
        displayName: p.displayName,
        email: isOrganizer ? p.email : undefined,
        city: p.city,
        status: p.status,
        wishlistReady: p.wishlistReady,
        letterWritten: isOrganizer ? Boolean(p.letterWritten) : false,
        ribbonColor: p.ribbonColor,
        joinedAt: p.joinedAt,
      })),
      forbiddenPairs: isOrganizer
        ? db.forbiddenPairs.filter((f) => f.exchangeId === exchangeId)
        : [],
      auditLogs: db.auditLogs.filter((a) => a.exchangeId === exchangeId),
    };
  },

  listMembers(exchangeId: string): ListMembersResponse {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    const participants = db.participants.filter((p) => p.exchangeId === exchangeId);
    const callerMember = participants.find(
      (p) => p.userId === db.currentUser.userId && p.status !== 'DROPPED',
    );
    if (!callerMember) throw new Error('Forbidden: you are not a member of this exchange');

    const isOrganizer = exchange.organizerId === db.currentUser.userId;
    const joinedCount = participants.filter(
      (p) => p.status !== 'DROPPED' && p.status !== 'INVITED',
    ).length;

    return {
      exchangeId,
      isOrganizer,
      joinedCount,
      privacyNotice: "You can see who's in the group, not who drew whom.",
      members: participants.map((p) => ({
        id: p.id,
        exchangeId: p.exchangeId,
        userId: p.userId,
        displayName: p.displayName,
        email: isOrganizer ? p.email : undefined,
        city: p.city,
        status: p.status,
        wishlistReady: Boolean(p.wishlistReady),
        letterWritten: isOrganizer ? Boolean(p.letterWritten) : false,
        ribbonColor: p.ribbonColor,
        joinedAt: p.joinedAt,
      })),
    };
  },

  transferOrganizer(exchangeId: string, newOrganizerId: string): { newOrganizerId: string } {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    if (exchange.organizerId !== db.currentUser.userId) {
      throw new Error('Only the current organizer can transfer host rights');
    }
    const target = db.participants.find(
      (p) => p.exchangeId === exchangeId && p.userId === newOrganizerId && p.status === 'ACTIVE',
    );
    if (!target) throw new Error('Target participant must be active');

    exchange.organizerId = newOrganizerId;
    db.auditLogs.push({
      id: `audit-${Date.now()}`,
      exchangeId,
      eventType: 'ORGANIZER_TRANSFERRED',
      details: 'Organizer role transferred to another active member.',
      timestamp: new Date().toISOString(),
    });
    saveDb(db);
    return { newOrganizerId };
  },

  createExchange(input: {
    name: string;
    budgetAmount: number;
    currency: string;
    exchangeDate: string;
    displayName: string;
    city: string;
    singleCycleMode?: boolean;
    letterSignaturePolicy?: LetterSignaturePolicy;
    revealOpenAt?: string;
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
      letterSignaturePolicy: input.letterSignaturePolicy ?? 'GIVER_CHOICE',
      revealOpenAt: input.revealOpenAt,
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
      letterWritten: false,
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
        letterWritten: false,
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
      target.letterWritten = false;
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
    target.letterWritten = false;
    delete db.wishlists[`${exchangeId}#${droppedUserId}`];
    delete db.giftNotes[`${exchangeId}#${droppedUserId}`];
    delete db.boughtItems[`${exchangeId}#${droppedUserId}`];

    // Delete any incoming GiftNote addressed to dropped user (unless overwritten below for affected giver)
    for (const [key, note] of Object.entries(db.giftNotes)) {
      if (
        note.exchangeId === exchangeId &&
        note.receiverId === droppedUserId &&
        !repair.affectedGiverIds.includes(note.giverId)
      ) {
        delete db.giftNotes[key];
      }
    }

    // Clear affected givers' saved letters & reset letterWritten flag; unaffected givers remain untouched
    for (const giverId of repair.affectedGiverIds) {
      delete db.boughtItems[`${exchangeId}#${giverId}`];
      const existingNote = db.giftNotes[`${exchangeId}#${giverId}`];
      db.giftNotes[`${exchangeId}#${giverId}`] = {
        exchangeId,
        giverId,
        receiverId: repair.assignments[giverId]!,
        body: '',
        signatureMode: existingNote?.signatureMode ?? 'ANONYMOUS',
        giftDescription: '',
        status: 'DRAFT',
        needsReaddressing: true,
        createdAt: existingNote?.createdAt ?? now,
        updatedAt: now,
      };
      const p = db.participants.find(
        (item) => item.exchangeId === exchangeId && item.userId === giverId,
      );
      if (p) p.letterWritten = false;
    }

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
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange || exchange.status === 'OPEN') {
      throw new Error('Forbidden: draw has not completed yet');
    }
    const me = db.participants.find(
      (p) =>
        p.exchangeId === exchangeId && p.userId === db.currentUser.userId && p.status === 'ACTIVE',
    );
    if (!me) throw new Error('Forbidden: not an active participant');

    const receiverId = db.assignments[exchangeId]?.[db.currentUser.userId];
    if (!receiverId) throw new Error('Forbidden: no assignment found');
    const wl = db.wishlists[`${exchangeId}#${receiverId}`] ?? {
      items: [],
      sizesAndAllergies: '',
      updatedAt: null,
    };
    return {
      ...wl,
      drawVersion: exchange.drawVersion,
      boughtItemIds: db.boughtItems[`${exchangeId}#${db.currentUser.userId}`] ?? [],
    };
  },

  saveBoughtChecklist(exchangeId: string, boughtItemIds: string[]): string[] {
    const db = loadDb();
    const receiverId = db.assignments[exchangeId]?.[db.currentUser.userId];
    if (!receiverId) throw new Error('Forbidden');
    db.boughtItems[`${exchangeId}#${db.currentUser.userId}`] = boughtItemIds;
    saveDb(db);
    return boughtItemIds;
  },

  getMyLetter(exchangeId: string): MyLetterResponse {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    const note = db.giftNotes[`${exchangeId}#${db.currentUser.userId}`] ?? null;
    return {
      note: note
        ? {
            body: note.body,
            signatureMode: note.signatureMode,
            giftDescription: note.giftDescription ?? '',
            status: note.status,
            thankYouText: note.thankYouText,
            thankYouAt: note.thankYouAt,
            needsReaddressing: Boolean(note.needsReaddressing),
            updatedAt: note.updatedAt,
          }
        : null,
      letterSignaturePolicy: exchange.letterSignaturePolicy ?? 'GIVER_CHOICE',
      locked: isExchangeRevealOpen(exchange),
    };
  },

  saveMyLetter(
    exchangeId: string,
    input: {
      body: string;
      signatureMode: SignatureMode;
      giftDescription?: string;
      status?: 'DRAFT' | 'READY';
    },
  ): { saved: boolean; letterWritten: boolean; signatureMode: SignatureMode } {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    if (isExchangeRevealOpen(exchange)) {
      throw new Error('Gifts are already open; Santa letters can no longer be edited.');
    }
    const receiverId = db.assignments[exchangeId]?.[db.currentUser.userId];
    if (!receiverId) throw new Error('Run the draw before writing your Santa letter.');

    const policy = exchange.letterSignaturePolicy ?? 'GIVER_CHOICE';
    const effectiveSig: SignatureMode =
      policy === 'ALWAYS_ANONYMOUS'
        ? 'ANONYMOUS'
        : policy === 'ALWAYS_REVEAL'
          ? 'REVEAL'
          : input.signatureMode;

    const cleanBody = sanitizePlainText(input.body).slice(0, 600);
    const cleanDesc = sanitizePlainText(input.giftDescription ?? '').slice(0, 160);
    const now = new Date().toISOString();
    const existing = db.giftNotes[`${exchangeId}#${db.currentUser.userId}`];

    db.giftNotes[`${exchangeId}#${db.currentUser.userId}`] = {
      exchangeId,
      giverId: db.currentUser.userId,
      receiverId,
      body: cleanBody,
      signatureMode: effectiveSig,
      giftDescription: cleanDesc,
      status: input.status ?? 'READY',
      needsReaddressing: false,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    const letterWritten = cleanBody.length > 0;
    const part = db.participants.find(
      (p) => p.exchangeId === exchangeId && p.userId === db.currentUser.userId,
    );
    if (part) part.letterWritten = letterWritten;
    saveDb(db);
    return { saved: true, letterWritten, signatureMode: effectiveSig };
  },

  openGifts(exchangeId: string, revealOpenAt?: string): { status: string; revealOpenAt: string } {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    if (exchange.organizerId !== db.currentUser.userId) {
      throw new Error('Only the organizer can open the gifts');
    }
    if (exchange.status === 'OPEN') {
      throw new Error('Run the Secret Santa draw before opening gifts');
    }
    const now = new Date().toISOString();
    if (revealOpenAt && Date.parse(revealOpenAt) > Date.now()) {
      exchange.revealOpenAt = revealOpenAt;
      saveDb(db);
      return { status: exchange.status, revealOpenAt };
    }
    exchange.status = 'REVEAL_OPEN';
    exchange.revealOpenAt = now;
    db.auditLogs.push({
      id: `audit-${Date.now()}`,
      exchangeId,
      eventType: 'GIFTS_OPENED',
      details: 'Organizer opened gifts for all participants.',
      timestamp: now,
    });
    saveDb(db);
    return { status: exchange.status, revealOpenAt: now };
  },

  getMyGiftNote(exchangeId: string): IncomingGiftNoteResponse {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    const me = db.participants.find(
      (p) =>
        p.exchangeId === exchangeId && p.userId === db.currentUser.userId && p.status === 'ACTIVE',
    );
    if (!me) throw new Error('Forbidden: not an active participant');
    if (!isExchangeRevealOpen(exchange)) {
      throw new Error('Your Secret Santa has a surprise for you — gifts have not been opened yet.');
    }

    const note = Object.values(db.giftNotes).find(
      (n) => n.exchangeId === exchangeId && n.receiverId === db.currentUser.userId,
    );
    const now = new Date().toISOString();

    if (!note || !note.body.trim()) {
      return {
        body: DEFAULT_SANTA_NOTE,
        signatureMode: 'ANONYMOUS',
        signatureLabel: 'Your Secret Santa',
        giftDescription: note?.giftDescription ?? '',
        openedAt: note?.openedAt ?? now,
        thankYouText: note?.thankYouText,
        isDefaultNote: true,
      };
    }

    if (!note.openedAt) {
      note.openedAt = now;
      note.status = 'DELIVERED';
      saveDb(db);
    }

    let signatureLabel = 'Your Secret Santa';
    if (note.signatureMode === 'REVEAL') {
      const giver = db.participants.find(
        (p) => p.exchangeId === exchangeId && p.userId === note.giverId,
      );
      if (giver) signatureLabel = giver.displayName;
    }

    return {
      body: note.body,
      signatureMode: note.signatureMode,
      signatureLabel,
      giftDescription: note.giftDescription ?? '',
      openedAt: note.openedAt,
      thankYouText: note.thankYouText,
      isDefaultNote: false,
    };
  },

  sendThankYou(exchangeId: string, thankYouText: string): { sent: boolean; thankYouAt: string } {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange || !isExchangeRevealOpen(exchange)) {
      throw new Error('Thank-you notes open once gifts are revealed.');
    }
    const cleanText = sanitizePlainText(thankYouText);
    const now = new Date().toISOString();
    let note = Object.values(db.giftNotes).find(
      (n) => n.exchangeId === exchangeId && n.receiverId === db.currentUser.userId,
    );

    if (!note) {
      const giverEntry = Object.entries(db.assignments[exchangeId] ?? {}).find(
        ([, r]) => r === db.currentUser.userId,
      );
      if (!giverEntry) throw new Error('Assignment not found');
      note = {
        exchangeId,
        giverId: giverEntry[0],
        receiverId: db.currentUser.userId,
        body: '',
        signatureMode: 'ANONYMOUS',
        status: 'DELIVERED',
        thankYouText: cleanText,
        thankYouAt: now,
        createdAt: now,
        updatedAt: now,
        openedAt: now,
      };
      db.giftNotes[`${exchangeId}#${giverEntry[0]}`] = note;
    } else {
      note.thankYouText = cleanText;
      note.thankYouAt = now;
    }
    saveDb(db);
    return { sent: true, thankYouAt: now };
  },

  reportMessage(
    exchangeId: string,
    targetType: 'QUESTION' | 'GIFT_NOTE',
    targetId: string,
    reason = 'Inappropriate content',
  ): void {
    const db = loadDb();
    const now = new Date().toISOString();
    if (targetType === 'QUESTION') {
      const q = db.questions.find((item) => item.id === targetId);
      if (q) q.reportedAt = now;
    } else {
      const note = Object.values(db.giftNotes).find(
        (n) => n.exchangeId === exchangeId && n.receiverId === db.currentUser.userId,
      );
      if (note) {
        note.reportedAt = now;
        note.reportReason = sanitizePlainText(reason);
      }
    }
    db.auditLogs.push({
      id: `audit-${Date.now()}`,
      exchangeId,
      eventType: 'MESSAGE_REPORTED',
      details: `A ${targetType.toLowerCase()} message was flagged for organizer review (${sanitizePlainText(reason)}).`,
      timestamp: now,
    });
    saveDb(db);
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
      questionText: sanitizePlainText(questionText),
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
    q.answerText = sanitizePlainText(answerText);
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
