import { checkFeasibility, generateDraw } from '../../amplify/functions/shared/drawAlgorithm';
import {
  createInitialDeliveryRecord,
  DELIVERY_STATUS_LABELS,
  DELIVERY_STATUS_ORDER,
  DELIVERY_STATUS_PROGRESS,
  interpolateAlongRoute,
  toPublicDeliveryView,
} from '../../amplify/functions/shared/deliveryEngine';
import { analyzeMemoriesInDemoMode } from '../../amplify/functions/shared/memoryGiftEngine';
import { generateAlbumStoryInDemoMode } from '../../amplify/functions/shared/memoryWallEngine';
import {
  buildDefaultMysterySchedule,
  evaluateMysteryState,
} from '../../amplify/functions/shared/mysteryDetective';
import { repairDrawOnDropout } from '../../amplify/functions/shared/repairAlgorithm';
import { sanitizePlainText } from '../../amplify/functions/shared/sanitize';
import type {
  AuditLogRecord,
  DeliveryRecord,
  DeliveryStatus,
  ExchangeRecord,
  FeasibilityResult,
  ForbiddenPairInput,
  ForbiddenPairRecord,
  GiftNoteRecord,
  GiftNoteStatus,
  GiftQuestionRecord,
  InAppNotification,
  InAppNotificationCategory,
  LetterSignaturePolicy,
  MemberRosterView,
  MemoryAlbumStory,
  MemoryCategory,
  MemoryReactionType,
  MemoryRecord,
  MemorySuggestionBundle,
  MemoryTimelinePhase,
  MemoryWallComment,
  MemoryWallPost,
  MemoryWallPostType,
  MemoryWallResponse,
  MyDeliveriesResponse,
  MysteryAdminStats,
  MysteryGuessRecord,
  MysteryParticipantState,
  MysteryScheduleConfig,
  OrganizerDeliveriesResponse,
  ParticipantRecord,
  PublicDeliveryView,
  RecipientMemoryGiftSummary,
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

export interface AdminPairingEntry {
  giverId: string;
  giverName: string;
  giverCity: string;
  receiverId: string;
  receiverName: string;
  receiverCity: string;
}

export interface MysteryGuessResponse {
  state: MysteryParticipantState;
  guessResult: {
    isCorrect: boolean;
    newlyUnlockedClueOrder: number | null;
    message: string;
  };
}

export interface MemoryInput {
  title: string;
  description: string;
  category: MemoryCategory;
  imageDataUrl?: string;
  interests: string[];
  budgetPreference?: number;
  shareForRecommendations: boolean;
}

export interface MyMemoriesResponse {
  memories: MemoryRecord[];
  bundle: MemorySuggestionBundle | null;
}

export interface MemoryWallPostInput {
  type: MemoryWallPostType;
  title: string;
  caption: string;
  reactionNote?: string;
  imageUrl?: string;
  eventDate: string;
  timelinePhase: MemoryTimelinePhase;
  taggedUserIds: string[];
  consentConfirmed: boolean;
  mentionSecretSanta: boolean;
  includeInAlbum: boolean;
}

interface MockMysteryCase {
  drawVersion: number;
  guesses: MysteryGuessRecord[];
  bonusClueOrders: number[];
  updatedAt: string;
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
  mysteryConfigs?: Record<string, MysteryScheduleConfig>;
  mysteryCases?: Record<string, MockMysteryCase>;
  memories?: Record<string, MemoryRecord[]>; // key: `${exchangeId}#${userId}`
  memoryBundles?: Record<string, MemorySuggestionBundle>; // key: `${exchangeId}#${userId}`
  memoryWallPosts?: Record<string, MemoryWallPost[]>; // key: exchangeId
  notifications?: InAppNotification[];
  notificationsClearedFor?: Record<string, boolean>;
  deliveries?: Record<string, DeliveryRecord[]>; // key: exchangeId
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
    mysteryConfigs: {
      [exId]: buildDefaultMysterySchedule(now, futureDate),
    },
    mysteryCases: {},
    memories: {
      [`${exId}#user-alex`]: [
        {
          id: 'mem-alex-1',
          exchangeId: exId,
          userId: 'user-alex',
          title: 'Saturday Morning Co-Op Gaming',
          description:
            'When I was a child, I loved playing video games with my brother. We used to spend hours playing classic console games together.',
          category: 'CHILDHOOD',
          interests: ['retro gaming', 'pixel art', 'coffee'],
          budgetPreference: 35,
          shareForRecommendations: true,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'mem-alex-2',
          exchangeId: exId,
          userId: 'user-alex',
          title: 'Rainy Mountain Trail Hike',
          description:
            'My favourite college weekend trip was hiking through misty pine forests and brewing warm pour-over coffee at the summit.',
          category: 'FAVOURITE_PLACES',
          interests: ['hiking', 'travel', 'coffee'],
          budgetPreference: 35,
          shareForRecommendations: true,
          createdAt: now,
          updatedAt: now,
        },
      ],
      [`${exId}#user-maya`]: [
        {
          id: 'mem-maya-1',
          exchangeId: exId,
          userId: 'user-maya',
          title: 'First Art Sketchbook & Fountain Pen',
          description:
            'I still remember winning a school art prize and spending every afternoon sketching cozy street cafes with blue ink.',
          category: 'SCHOOL_COLLEGE',
          interests: ['sketching', 'stationery', 'watercolor'],
          budgetPreference: 35,
          shareForRecommendations: true,
          createdAt: now,
          updatedAt: now,
        },
      ],
    },
    memoryBundles: {
      [`${exId}#user-maya`]: analyzeMemoriesInDemoMode({
        exchangeId: exId,
        exchangeBudget: 35,
        currency: 'USD',
        approvedForSanta: true,
        memories: [
          {
            id: 'mem-maya-1',
            exchangeId: exId,
            userId: 'user-maya',
            title: 'First Art Sketchbook & Fountain Pen',
            description:
              'I still remember winning a school art prize and spending every afternoon sketching cozy street cafes with blue ink.',
            category: 'SCHOOL_COLLEGE',
            interests: ['sketching', 'stationery', 'watercolor'],
            budgetPreference: 35,
            shareForRecommendations: true,
            createdAt: now,
            updatedAt: now,
          },
        ],
      }),
    },
    memoryWallPosts: {
      [exId]: [
        {
          id: 'wall-seed-1',
          exchangeId: exId,
          authorUserId: 'user-alex',
          authorName: 'Alex Rivera',
          type: 'EVENT_MEMORY',
          title: 'Snowy Eve Cocoa & Gift Wrapping Kickoff',
          caption:
            'Got the holiday playlist rolling in Seattle while wrapping gifts in crimson and gold ribbons!',
          imageUrl:
            "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 400'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='%230B132B'/><stop offset='1' stop-color='%230F5132'/></linearGradient></defs><rect width='600' height='400' fill='url(%23g)'/><circle cx='500' cy='80' r='36' fill='%23F5C542' opacity='0.85'/><polygon points='120,340 200,150 280,340' fill='%23166534'/><polygon points='230,340 320,110 410,340' fill='%2315803d'/><rect x='250' y='260' width='90' height='75' rx='10' fill='%23B3202A'/><rect x='287' y='260' width='16' height='75' fill='%23F5C542'/><rect x='250' y='290' width='90' height='15' fill='%23F5C542'/><text x='300' y='378' text-anchor='middle' fill='%23F8FAFC' font-family='sans-serif' font-size='20' font-weight='bold'>Christmas Eve Wrapping</text></svg>",
          eventDate: '2026-12-24',
          timelinePhase: 'CHRISTMAS_EVE',
          taggedUserIds: [],
          taggedNames: [],
          consentConfirmed: true,
          mentionSecretSanta: false,
          includeInAlbum: true,
          reactions: { LOVE: ['user-priya'], CHRISTMAS: ['user-liam', 'user-maya'], FUNNY: [], MAGICAL: ['user-sam'] },
          comments: [
            {
              id: 'c-seed-1',
              authorUserId: 'user-priya',
              authorName: 'Priya Nair',
              text: 'Those gold ribbons look so festive!',
              createdAt: now,
            },
          ],
          hiddenByUserIds: [],
          reports: [],
          moderatedHidden: false,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'wall-seed-2',
          exchangeId: exId,
          authorUserId: 'user-priya',
          authorName: 'Priya Nair',
          type: 'GIFT_PHOTO',
          title: 'Artisanal Matcha Whisk & Ceramic Bowl',
          caption:
            'Unpacked my Christmas morning parcel in Mumbai—so grateful for this cozy ceramic matcha set!',
          reactionNote: 'Smiling ear to ear over morning tea!',
          imageUrl:
            "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 400'><defs><linearGradient id='g2' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='%233b0d14'/><stop offset='1' stop-color='%230B132B'/></linearGradient></defs><rect width='600' height='400' fill='url(%23g2)'/><circle cx='300' cy='210' r='95' fill='%230F5132' stroke='%23F5C542' stroke-width='8'/><circle cx='300' cy='210' r='62' fill='%234ade80' opacity='0.45'/><text x='300' y='355' text-anchor='middle' fill='%23F5C542' font-family='sans-serif' font-size='22' font-weight='bold'>Matcha Gift Moment</text></svg>",
          eventDate: '2026-12-25',
          timelinePhase: 'CHRISTMAS_CELEBRATION',
          taggedUserIds: [],
          taggedNames: [],
          consentConfirmed: true,
          mentionSecretSanta: true,
          includeInAlbum: true,
          reactions: { LOVE: ['user-alex', 'user-maya'], CHRISTMAS: ['user-sam'], FUNNY: [], MAGICAL: ['user-liam'] },
          comments: [],
          hiddenByUserIds: [],
          reports: [],
          moderatedHidden: false,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'wall-seed-3',
          exchangeId: exId,
          authorUserId: 'user-liam',
          authorName: 'Liam Chen',
          type: 'GROUP_PICTURE',
          title: 'Five-City Holiday Video Toast',
          caption:
            'Seattle, Mumbai, London, Tokyo, and Toronto all clinking cocoa mugs together on video call!',
          imageUrl:
            "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 400'><defs><linearGradient id='g3' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='%231e3a8a'/><stop offset='1' stop-color='%230B132B'/></linearGradient></defs><rect width='600' height='400' fill='url(%23g3)'/><circle cx='140' cy='180' r='44' fill='%23B3202A'/><circle cx='245' cy='160' r='44' fill='%230F5132'/><circle cx='355' cy='160' r='44' fill='%23F5C542'/><circle cx='460' cy='180' r='44' fill='%239333EA'/><text x='300' y='330' text-anchor='middle' fill='%23F8FAFC' font-family='sans-serif' font-size='22' font-weight='bold'>Global Friends Group Snapshot</text></svg>",
          eventDate: '2026-12-26',
          timelinePhase: 'SPECIAL_MOMENTS',
          taggedUserIds: ['user-alex', 'user-priya', 'user-maya', 'user-sam'],
          taggedNames: ['Alex Rivera', 'Priya Nair', 'Maya Sato', 'Sam Patel'],
          consentConfirmed: true,
          mentionSecretSanta: false,
          includeInAlbum: true,
          reactions: { LOVE: ['user-alex', 'user-priya', 'user-sam'], CHRISTMAS: ['user-maya'], FUNNY: ['user-alex'], MAGICAL: ['user-priya'] },
          comments: [],
          hiddenByUserIds: [],
          reports: [],
          moderatedHidden: false,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'wall-seed-4',
          exchangeId: exId,
          authorUserId: 'user-maya',
          authorName: 'Maya Sato',
          type: 'THANK_YOU_NOTE',
          title: 'Thank You From Tokyo!',
          caption:
            'Thank you so much to my Secret Santa for the thoughtful surprise and kind holiday note—made my whole week! ❤️🎄✨',
          eventDate: '2026-12-27',
          timelinePhase: 'AFTER_CELEBRATION',
          taggedUserIds: [],
          taggedNames: [],
          consentConfirmed: true,
          mentionSecretSanta: true,
          includeInAlbum: true,
          reactions: { LOVE: ['user-liam'], CHRISTMAS: [], FUNNY: [], MAGICAL: ['user-alex'] },
          comments: [],
          hiddenByUserIds: [],
          reports: [],
          moderatedHidden: false,
          createdAt: now,
          updatedAt: now,
        },
      ],
    },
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

function pushInAppNotifications(
  db: MockDatabase,
  params: {
    exchangeId?: string;
    category: InAppNotificationCategory;
    title: string;
    message: string;
    linkPath?: string;
    targetUserIds?: string[];
  },
): number {
  const activeUsers =
    params.targetUserIds && params.targetUserIds.length > 0
      ? params.targetUserIds
      : params.exchangeId
        ? db.participants
            .filter((p) => p.exchangeId === params.exchangeId && p.status === 'ACTIVE')
            .map((p) => p.userId)
        : [db.currentUser.userId];

  db.notifications = db.notifications ?? [];
  db.notificationsClearedFor = db.notificationsClearedFor ?? {};
  const now = new Date().toISOString();
  let count = 0;

  for (const userId of activeUsers) {
    db.notificationsClearedFor[userId] = false;
    db.notifications.unshift({
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId,
      exchangeId: params.exchangeId,
      category: params.category,
      title: params.title,
      message: params.message,
      linkPath: params.linkPath,
      read: false,
      createdAt: now,
    });
    count += 1;
  }

  if (db.notifications.length > 120) {
    db.notifications = db.notifications.slice(0, 120);
  }
  return count;
}

function seedInitialNotificationsIfNeeded(db: MockDatabase): void {
  const uid = db.currentUser.userId;
  db.notifications = db.notifications ?? [];
  db.notificationsClearedFor = db.notificationsClearedFor ?? {};
  if (db.notificationsClearedFor[uid]) return;
  if (db.notifications.some((n) => n.userId === uid)) return;

  const drawnExchange = db.exchanges.find(
    (e) =>
      e.status !== 'OPEN' &&
      db.participants.some((p) => p.exchangeId === e.id && p.userId === uid && p.status === 'ACTIVE'),
  );
  if (!drawnExchange) return;

  pushInAppNotifications(db, {
    exchangeId: drawnExchange.id,
    category: 'MYSTERY_CLUE',
    title: 'Mystery Detective Clue Unlocked',
    message: `Your first anonymous clue is ready in ${drawnExchange.name}.`,
    linkPath: `/exchange/${drawnExchange.id}/mystery`,
    targetUserIds: [uid],
  });
  pushInAppNotifications(db, {
    exchangeId: drawnExchange.id,
    category: 'GIFT_STATUS',
    title: 'Secret Santa Match Ready',
    message: `View your private match & gift suggestions for ${drawnExchange.name}.`,
    linkPath: `/exchange/${drawnExchange.id}/draw`,
    targetUserIds: [uid],
  });
  saveDb(db);
}

function ensureExchangeDeliveries(db: MockDatabase, exchange: ExchangeRecord): DeliveryRecord[] {
  db.deliveries = db.deliveries ?? {};
  const existing = db.deliveries[exchange.id];
  if (existing && existing.length > 0) {
    return existing;
  }
  const assignMap = db.assignments[exchange.id] ?? {};
  const entries = Object.entries(assignMap);
  if (entries.length === 0) return [];

  const byUserId = new Map(
    db.participants
      .filter((p) => p.exchangeId === exchange.id)
      .map((p) => [p.userId, p]),
  );

  const created = entries.map(([giverId, receiverId], idx) => {
    const giver = byUserId.get(giverId) ?? { userId: giverId, displayName: 'Santa', city: 'New Delhi' };
    const recipient = byUserId.get(receiverId) ?? { userId: receiverId, displayName: 'Recipient', city: 'Mumbai' };
    let initialStatus: DeliveryStatus = 'GIFT_PREPARED';
    if (receiverId !== db.currentUser.userId && giverId !== db.currentUser.userId) {
      if (idx % 3 === 1) initialStatus = 'IN_TRANSIT';
      if (idx % 3 === 2) initialStatus = 'OUT_FOR_DELIVERY';
    }
    const rec = createInitialDeliveryRecord({
      exchangeId: exchange.id,
      exchangeDate: exchange.exchangeDate,
      giver,
      recipient,
      index: idx,
      mode: 'DEMO_MODE',
      initialStatus,
    });
    if (receiverId !== db.currentUser.userId && giverId !== db.currentUser.userId && idx % 3 === 1) {
      rec.isDelayed = true;
      rec.delayReason = 'Holiday winter storm slowdown at regional sorting hub';
    }
    return rec;
  });

  db.deliveries[exchange.id] = created;
  saveDb(db);
  return created;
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

  isOrganizerOfAnyExchange(userId?: string): boolean {
    const db = loadDb();
    const targetId = userId ?? db.currentUser.userId;
    return db.exchanges.some((e) => e.organizerId === targetId);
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
      pushInAppNotifications(db, {
        exchangeId: exchange.id,
        category: 'EXCHANGE_EVENT',
        title: `Welcome to ${exchange.name}!`,
        message: `You joined with gift budget ${exchange.budgetAmount} ${exchange.currency}.`,
        linkPath: `/exchange/${exchange.id}/wishlist`,
        targetUserIds: [db.currentUser.userId],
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
    const byUserId = new Map(
      db.participants
        .filter((p) => p.exchangeId === exchangeId && p.status === 'ACTIVE')
        .map((p) => [p.userId, p]),
    );
    db.deliveries = db.deliveries ?? {};
    db.deliveries[exchangeId] = Object.entries(result.assignments).map(([giverId, receiverId], idx) =>
      createInitialDeliveryRecord({
        exchangeId,
        exchangeDate: exchange.exchangeDate,
        giver: byUserId.get(giverId) ?? { userId: giverId, displayName: 'Santa', city: 'New Delhi' },
        recipient: byUserId.get(receiverId) ?? { userId: receiverId, displayName: 'Recipient', city: 'Mumbai' },
        index: idx,
        mode: 'DEMO_MODE',
        initialStatus: 'GIFT_PREPARED',
      }),
    );
    db.mysteryConfigs = db.mysteryConfigs ?? {};
    const existingCfg = db.mysteryConfigs[exchangeId];
    db.mysteryConfigs[exchangeId] = existingCfg
      ? {
          ...buildDefaultMysterySchedule(now, exchange.exchangeDate),
          enabled: existingCfg.enabled,
        }
      : buildDefaultMysterySchedule(now, exchange.exchangeDate);
    db.auditLogs.push({
      id: `audit-${Date.now()}`,
      exchangeId,
      eventType: 'DRAW_COMPLETED',
      details: `Draw completed for ${activeIds.length} active participants (v${exchange.drawVersion}).`,
      timestamp: now,
    });
    pushInAppNotifications(db, {
      exchangeId,
      category: 'GIFT_STATUS',
      title: 'Secret Santa Match Ready!',
      message: `The draw for ${exchange.name} is complete. View your match and delivery tracker.`,
      linkPath: `/exchange/${exchangeId}/draw`,
    });
    pushInAppNotifications(db, {
      exchangeId,
      category: 'MYSTERY_CLUE',
      title: 'Mystery Clue #1 Unlocked',
      message: `Initial Whisper is ready in Mystery Identity Detective.`,
      linkPath: `/exchange/${exchangeId}/mystery`,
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

    const mystery = this.getMysteryState(exchangeId);
    const identityUnlocked = !mystery.enabled || mystery.revealAuthorized;

    return {
      exchangeId,
      drawVersion: exchange.drawVersion,
      budgetAmount: exchange.budgetAmount,
      currency: exchange.currency,
      exchangeDate: exchange.exchangeDate,
      recipient: {
        userId: identityUnlocked ? recipient.userId : 'locked',
        displayName: identityUnlocked ? recipient.displayName : 'Secret Giftee (Locked)',
        city: identityUnlocked ? recipient.city : 'Hidden until Mystery Detective reveal',
        ribbonColor: recipient.ribbonColor,
      },
    };
  },

  getAllPairingsForAdmin(exchangeId: string): AdminPairingEntry[] {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    if (exchange.organizerId !== db.currentUser.userId) throw new Error('Organizer only');
    if (exchange.status !== 'DRAWN') return [];

    const byUserId = new Map(
      db.participants
        .filter((p) => p.exchangeId === exchangeId)
        .map((p) => [p.userId, p]),
    );
    const map = db.assignments[exchangeId] ?? {};
    return Object.entries(map).map(([giverId, receiverId]) => {
      const giver = byUserId.get(giverId);
      const receiver = byUserId.get(receiverId);
      return {
        giverId,
        giverName: giver?.displayName ?? giverId,
        giverCity: giver?.city ?? '',
        receiverId,
        receiverName: receiver?.displayName ?? receiverId,
        receiverCity: receiver?.city ?? '',
      };
    });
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

    // Preserve unaffected delivery records and recreate affected ones
    db.deliveries = db.deliveries ?? {};
    const existingDeliveries = db.deliveries[exchangeId] ?? [];
    const byUserIdAfterDrop = new Map(
      db.participants
        .filter((p) => p.exchangeId === exchangeId && p.status === 'ACTIVE')
        .map((p) => [p.userId, p]),
    );
    const preservedDeliveries = existingDeliveries.filter(
      (d) => repair.assignments[d.giverId] === d.recipientId,
    );
    const repairedEntries = Object.entries(repair.assignments).filter(
      ([gId, rId]) => !preservedDeliveries.some((d) => d.giverId === gId && d.recipientId === rId),
    );
    db.deliveries[exchangeId] = [
      ...preservedDeliveries,
      ...repairedEntries.map(([gId, rId], idx) =>
        createInitialDeliveryRecord({
          exchangeId,
          exchangeDate: exchange.exchangeDate,
          giver: byUserIdAfterDrop.get(gId) ?? { userId: gId, displayName: 'Santa', city: 'New Delhi' },
          recipient: byUserIdAfterDrop.get(rId) ?? { userId: rId, displayName: 'Recipient', city: 'Mumbai' },
          index: preservedDeliveries.length + idx,
          mode: 'DEMO_MODE',
        }),
      ),
    ];

    db.auditLogs.push({
      id: `audit-${Date.now()}`,
      exchangeId,
      eventType: 'DROPOUT_REPAIRED',
      details: `Draw repaired via ${repair.strategy}; ${repair.affectedCount} assignment(s) updated (v${exchange.drawVersion}).`,
      timestamp: now,
    });
    if (repair.affectedGiverIds.length > 0) {
      pushInAppNotifications(db, {
        exchangeId,
        category: 'GIFT_STATUS',
        title: 'Secret Santa Match Updated',
        message: `A participant left ${exchange.name}; your match has been safely updated.`,
        linkPath: `/exchange/${exchangeId}/draw`,
        targetUserIds: repair.affectedGiverIds,
      });
    }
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

  sendExchangeReminder(exchangeId: string): { notifiedCount: number } {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    const activeCount = db.participants.filter(
      (p) => p.exchangeId === exchangeId && p.status === 'ACTIVE',
    ).length;
    const notifiedCount = pushInAppNotifications(db, {
      exchangeId,
      category: 'EXCHANGE_EVENT',
      title: `Reminder: ${exchange.name}`,
      message: `Complete your wishlist and get ready for the exchange on ${exchange.exchangeDate.slice(0, 10)}.`,
      linkPath: `/exchange/${exchangeId}/wishlist`,
    });
    db.auditLogs.push({
      id: `audit-${Date.now()}`,
      exchangeId,
      eventType: 'EXCHANGE_CREATED',
      details: `In-app event reminder sent to ${activeCount} active participant(s).`,
      timestamp: new Date().toISOString(),
    });
    saveDb(db);
    return { notifiedCount };
  },

  getMysteryState(exchangeId: string, nowMs: number = Date.now()): MysteryParticipantState {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');

    const activeParticipants = db.participants.filter(
      (p) => p.exchangeId === exchangeId && p.status === 'ACTIVE',
    );
    const me = activeParticipants.find((p) => p.userId === db.currentUser.userId);
    if (!me) throw new Error('Not an active participant in this exchange');

    db.mysteryConfigs = db.mysteryConfigs ?? {};
    if (!db.mysteryConfigs[exchangeId]) {
      db.mysteryConfigs[exchangeId] = buildDefaultMysterySchedule(
        exchange.createdAt,
        exchange.exchangeDate,
      );
      saveDb(db);
    }
    const config = db.mysteryConfigs[exchangeId]!;

    db.mysteryCases = db.mysteryCases ?? {};
    const caseKey = `${exchangeId}#${me.userId}`;
    let mysteryCase = db.mysteryCases[caseKey];
    if (!mysteryCase || mysteryCase.drawVersion !== exchange.drawVersion) {
      mysteryCase = {
        drawVersion: exchange.drawVersion,
        guesses: [],
        bonusClueOrders: [],
        updatedAt: new Date(nowMs).toISOString(),
      };
    }

    let secretSanta: ParticipantRecord | undefined;
    if (exchange.status !== 'OPEN') {
      const assignMap = db.assignments[exchangeId] ?? {};
      const santaId = Object.entries(assignMap).find(
        ([, receiverId]) => receiverId === me.userId,
      )?.[0];
      if (santaId) {
        secretSanta = activeParticipants.find((p) => p.userId === santaId);
      }
    }

    const santaWishlist = secretSanta
      ? db.wishlists[`${exchangeId}#${secretSanta.userId}`]
      : undefined;

    const candidates = activeParticipants
      .filter((p) => p.userId !== me.userId)
      .map((p) => ({
        userId: p.userId,
        displayName: p.displayName,
        city: p.city,
        ribbonColor: p.ribbonColor,
      }));

    return evaluateMysteryState({
      exchange,
      config,
      secretSanta,
      recipient: me,
      santaWishlist,
      guesses: mysteryCase.guesses,
      bonusClueOrders: mysteryCase.bonusClueOrders,
      candidates,
      nowMs,
    });
  },

  submitMysteryGuess(
    exchangeId: string,
    guessedUserId: string,
    nowMs: number = Date.now(),
  ): MysteryGuessResponse {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');

    const activeParticipants = db.participants.filter(
      (p) => p.exchangeId === exchangeId && p.status === 'ACTIVE',
    );
    const me = activeParticipants.find((p) => p.userId === db.currentUser.userId);
    if (!me) throw new Error('Not an active participant in this exchange');

    db.mysteryConfigs = db.mysteryConfigs ?? {};
    const config =
      db.mysteryConfigs[exchangeId] ??
      buildDefaultMysterySchedule(exchange.createdAt, exchange.exchangeDate);
    db.mysteryConfigs[exchangeId] = config;

    if (!config.enabled) throw new Error('Mystery Detective is disabled for this exchange');
    if (exchange.status === 'OPEN') throw new Error('The Secret Santa draw has not been run yet');
    if (guessedUserId === me.userId) {
      throw new Error('You cannot guess yourself as your Secret Santa');
    }

    const guessedParticipant = activeParticipants.find((p) => p.userId === guessedUserId);
    if (!guessedParticipant) {
      throw new Error('Selected participant is not active in this exchange');
    }

    const assignMap = db.assignments[exchangeId] ?? {};
    const santaId = Object.entries(assignMap).find(
      ([, receiverId]) => receiverId === me.userId,
    )?.[0];
    const secretSanta = santaId
      ? activeParticipants.find((p) => p.userId === santaId)
      : undefined;
    if (!secretSanta) throw new Error('Secret Santa assignment not found');

    db.mysteryCases = db.mysteryCases ?? {};
    const caseKey = `${exchangeId}#${me.userId}`;
    const existingCase = db.mysteryCases[caseKey];
    const currentCase: MockMysteryCase =
      existingCase && existingCase.drawVersion === exchange.drawVersion
        ? {
            drawVersion: existingCase.drawVersion,
            guesses: [...existingCase.guesses],
            bonusClueOrders: [...existingCase.bonusClueOrders],
            updatedAt: existingCase.updatedAt,
          }
        : {
            drawVersion: exchange.drawVersion,
            guesses: [],
            bonusClueOrders: [],
            updatedAt: new Date(nowMs).toISOString(),
          };

    if (currentCase.guesses.some((g) => g.isCorrect)) {
      throw new Error('You have already solved your Secret Santa mystery!');
    }
    if (currentCase.guesses.length >= (config.maxGuesses || 3)) {
      throw new Error('No guesses remaining (maximum 3 guesses used)');
    }
    if (currentCase.guesses.some((g) => g.guessedUserId === guessedUserId)) {
      throw new Error('You have already guessed this participant');
    }

    const isCorrect = guessedUserId === secretSanta.userId;
    const newGuess: MysteryGuessRecord = {
      id: `guess-${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
      guessedUserId,
      guessedDisplayName: guessedParticipant.displayName,
      isCorrect,
      createdAt: new Date(nowMs).toISOString(),
    };

    const santaWishlist = db.wishlists[`${exchangeId}#${secretSanta.userId}`];
    const candidates = activeParticipants
      .filter((p) => p.userId !== me.userId)
      .map((p) => ({
        userId: p.userId,
        displayName: p.displayName,
        city: p.city,
        ribbonColor: p.ribbonColor,
      }));

    let newlyUnlockedClueOrder: number | null = null;
    if (!isCorrect) {
      const preState = evaluateMysteryState({
        exchange,
        config,
        secretSanta,
        recipient: me,
        santaWishlist,
        guesses: currentCase.guesses,
        bonusClueOrders: currentCase.bonusClueOrders,
        candidates,
        nowMs,
      });
      const nextLocked = preState.clues.find((c) => !c.unlocked);
      if (nextLocked) {
        currentCase.bonusClueOrders.push(nextLocked.order);
        newlyUnlockedClueOrder = nextLocked.order;
      }
    }

    currentCase.guesses.push(newGuess);
    currentCase.updatedAt = new Date(nowMs).toISOString();
    db.mysteryCases[caseKey] = currentCase;

    const updatedState = evaluateMysteryState({
      exchange,
      config,
      secretSanta,
      recipient: me,
      santaWishlist,
      guesses: currentCase.guesses,
      bonusClueOrders: currentCase.bonusClueOrders,
      candidates,
      nowMs,
    });

    if (!isCorrect && newlyUnlockedClueOrder) {
      const unlockedClue = updatedState.clues.find((c) => c.order === newlyUnlockedClueOrder);
      pushInAppNotifications(db, {
        exchangeId,
        category: 'MYSTERY_CLUE',
        title: `Mystery Clue #${newlyUnlockedClueOrder} Unlocked`,
        message: unlockedClue?.title
          ? `New clue unlocked: ${unlockedClue.title}`
          : 'A new anonymous clue is unlocked in Mystery Detective!',
        linkPath: `/exchange/${exchangeId}/mystery`,
        targetUserIds: [me.userId],
      });
    }
    saveDb(db);

    return {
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
    };
  },

  getMysteryAdminStats(exchangeId: string): MysteryAdminStats {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    if (exchange.organizerId !== db.currentUser.userId) throw new Error('Organizer only');

    db.mysteryConfigs = db.mysteryConfigs ?? {};
    if (!db.mysteryConfigs[exchangeId]) {
      db.mysteryConfigs[exchangeId] = buildDefaultMysterySchedule(
        exchange.createdAt,
        exchange.exchangeDate,
      );
      saveDb(db);
    }
    const config = db.mysteryConfigs[exchangeId]!;
    const activeParticipants = db.participants.filter(
      (p) => p.exchangeId === exchangeId && p.status === 'ACTIVE',
    );
    const activeIds = new Set(activeParticipants.map((p) => p.userId));
    const cases = Object.entries(db.mysteryCases ?? {})
      .filter(([key, val]) => {
        const [eid, uid] = key.split('#');
        return eid === exchangeId && uid && activeIds.has(uid) && val.drawVersion === exchange.drawVersion;
      })
      .map(([, val]) => val);

    const maxGuesses = config.maxGuesses || 3;
    return {
      exchangeId,
      config,
      totalParticipants: activeParticipants.length,
      participantsWithGuesses: cases.filter((c) => c.guesses.length > 0).length,
      totalGuessesSubmitted: cases.reduce((sum, c) => sum + c.guesses.length, 0),
      solvedCount: cases.filter((c) => c.guesses.some((g) => g.isCorrect)).length,
      outOfGuessesCount: cases.filter(
        (c) => c.guesses.length >= maxGuesses && !c.guesses.some((g) => g.isCorrect),
      ).length,
    };
  },

  updateMysteryConfig(
    exchangeId: string,
    input: Omit<MysteryScheduleConfig, 'maxGuesses' | 'updatedAt'>,
  ): MysteryScheduleConfig {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    if (exchange.organizerId !== db.currentUser.userId) throw new Error('Organizer only');

    for (const dateField of [
      input.clue1UnlockAt,
      input.clue2UnlockAt,
      input.clue3UnlockAt,
      input.clue4UnlockAt,
      input.revealAt,
    ]) {
      if (Number.isNaN(Date.parse(dateField))) {
        throw new Error('Invalid date in Mystery Detective schedule');
      }
    }

    const updated: MysteryScheduleConfig = {
      enabled: input.enabled,
      clue1UnlockAt: new Date(input.clue1UnlockAt).toISOString(),
      clue2UnlockAt: new Date(input.clue2UnlockAt).toISOString(),
      clue3UnlockAt: new Date(input.clue3UnlockAt).toISOString(),
      clue4UnlockAt: new Date(input.clue4UnlockAt).toISOString(),
      revealAt: new Date(input.revealAt).toISOString(),
      maxGuesses: 3,
      updatedAt: new Date().toISOString(),
    };

    db.mysteryConfigs = db.mysteryConfigs ?? {};
    db.mysteryConfigs[exchangeId] = updated;
    db.auditLogs.push({
      id: `audit-${Date.now()}`,
      exchangeId,
      eventType: 'MYSTERY_CONFIG_UPDATED',
      details: `Mystery Detective ${updated.enabled ? 'enabled' : 'disabled'} and schedule updated.`,
      timestamp: updated.updatedAt,
    });
    if (updated.enabled && Date.parse(updated.revealAt) <= Date.now()) {
      pushInAppNotifications(db, {
        exchangeId,
        category: 'MYSTERY_CLUE',
        title: 'Christmas Reveal Unlocked!',
        message: `The Mystery Detective reveal is now open for ${exchange.name}.`,
        linkPath: `/exchange/${exchangeId}/mystery`,
      });
    }
    saveDb(db);
    return updated;
  },

  resetMysteryGame(exchangeId: string, confirm: boolean): { reset: boolean; clearedCases: number } {
    if (!confirm) throw new Error('Explicit confirmation required to reset Mystery Detective');
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    if (exchange.organizerId !== db.currentUser.userId) throw new Error('Organizer only');

    db.mysteryCases = db.mysteryCases ?? {};
    let cleared = 0;
    for (const key of Object.keys(db.mysteryCases)) {
      if (key.startsWith(`${exchangeId}#`)) {
        delete db.mysteryCases[key];
        cleared += 1;
      }
    }

    db.auditLogs.push({
      id: `audit-${Date.now()}`,
      exchangeId,
      eventType: 'MYSTERY_RESET',
      details: 'Mystery Detective game progress reset by organizer.',
      timestamp: new Date().toISOString(),
    });
    saveDb(db);
    return { reset: true, clearedCases: cleared };
  },

  listMyMemories(exchangeId: string): MyMemoriesResponse {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    const isMember = db.participants.some(
      (p) => p.exchangeId === exchangeId && p.userId === db.currentUser.userId && p.status === 'ACTIVE',
    );
    if (!isMember) throw new Error('Not an active participant in this exchange');

    const key = `${exchangeId}#${db.currentUser.userId}`;
    const list = [...(db.memories?.[key] ?? [])].sort(
      (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
    );
    const bundle = db.memoryBundles?.[key] ?? null;
    return { memories: list, bundle };
  },

  createMemory(exchangeId: string, input: MemoryInput): MemoryRecord {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    const isMember = db.participants.some(
      (p) => p.exchangeId === exchangeId && p.userId === db.currentUser.userId && p.status === 'ACTIVE',
    );
    if (!isMember) throw new Error('Not an active participant in this exchange');

    if (!input.title.trim() || input.title.trim().length < 2) {
      throw new Error('Memory title must be at least 2 characters');
    }
    if (!input.description.trim() || input.description.trim().length < 5) {
      throw new Error('Memory description must be at least 5 characters');
    }
    if (input.budgetPreference !== undefined && input.budgetPreference <= 0) {
      throw new Error('Budget preference must be positive');
    }

    const key = `${exchangeId}#${db.currentUser.userId}`;
    const now = new Date().toISOString();
    const record: MemoryRecord = {
      id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      exchangeId,
      userId: db.currentUser.userId,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      imageDataUrl: input.imageDataUrl || undefined,
      interests: input.interests.map((i) => i.trim()).filter(Boolean),
      budgetPreference: input.budgetPreference,
      shareForRecommendations: Boolean(input.shareForRecommendations),
      createdAt: now,
      updatedAt: now,
    };

    db.memories = db.memories ?? {};
    db.memories[key] = [record, ...(db.memories[key] ?? [])];
    saveDb(db);
    return record;
  },

  updateMemory(exchangeId: string, memoryId: string, input: MemoryInput): MemoryRecord {
    const db = loadDb();
    const key = `${exchangeId}#${db.currentUser.userId}`;
    const list = db.memories?.[key] ?? [];
    const idx = list.findIndex((m) => m.id === memoryId && m.userId === db.currentUser.userId);
    if (idx === -1) throw new Error('Memory not found');

    if (!input.title.trim() || input.title.trim().length < 2) {
      throw new Error('Memory title must be at least 2 characters');
    }
    if (!input.description.trim() || input.description.trim().length < 5) {
      throw new Error('Memory description must be at least 5 characters');
    }
    if (input.budgetPreference !== undefined && input.budgetPreference <= 0) {
      throw new Error('Budget preference must be positive');
    }

    const existing = list[idx]!;
    const updated: MemoryRecord = {
      ...existing,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      imageDataUrl: input.imageDataUrl || undefined,
      interests: input.interests.map((i) => i.trim()).filter(Boolean),
      budgetPreference: input.budgetPreference,
      shareForRecommendations: Boolean(input.shareForRecommendations),
      updatedAt: new Date().toISOString(),
    };
    list[idx] = updated;
    db.memories = db.memories ?? {};
    db.memories[key] = list;
    saveDb(db);
    return updated;
  },

  deleteMemory(exchangeId: string, memoryId: string): void {
    const db = loadDb();
    const key = `${exchangeId}#${db.currentUser.userId}`;
    const list = db.memories?.[key] ?? [];
    const next = list.filter((m) => !(m.id === memoryId && m.userId === db.currentUser.userId));
    if (next.length === list.length) throw new Error('Memory not found');

    db.memories = db.memories ?? {};
    db.memories[key] = next;
    if (next.filter((m) => m.shareForRecommendations).length === 0 && db.memoryBundles?.[key]) {
      delete db.memoryBundles[key];
    }
    saveDb(db);
  },

  generateMemoryGiftSuggestions(exchangeId: string): MemorySuggestionBundle {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');

    const key = `${exchangeId}#${db.currentUser.userId}`;
    const myMemories = db.memories?.[key] ?? [];
    const existingApproval = db.memoryBundles?.[key]?.approvedForSanta ?? true;

    const bundle = analyzeMemoriesInDemoMode({
      exchangeId,
      exchangeBudget: exchange.budgetAmount,
      currency: exchange.currency,
      memories: myMemories,
      approvedForSanta: existingApproval,
    });

    db.memoryBundles = db.memoryBundles ?? {};
    db.memoryBundles[key] = bundle;
    saveDb(db);
    return bundle;
  },

  setMemorySuggestionsApproval(
    exchangeId: string,
    approvedForSanta: boolean,
  ): MemorySuggestionBundle {
    const db = loadDb();
    const key = `${exchangeId}#${db.currentUser.userId}`;
    const existing = db.memoryBundles?.[key];
    if (!existing) throw new Error('Generate gift suggestions first before sharing');

    const updated: MemorySuggestionBundle = {
      ...existing,
      approvedForSanta,
    };
    db.memoryBundles = db.memoryBundles ?? {};
    db.memoryBundles[key] = updated;
    saveDb(db);
    return updated;
  },

  getRecipientMemoryGiftSummary(exchangeId: string): RecipientMemoryGiftSummary {
    const db = loadDb();
    const receiverId = db.assignments[exchangeId]?.[db.currentUser.userId];
    if (!receiverId) throw new Error('Draw not completed yet');

    const bundle = db.memoryBundles?.[`${exchangeId}#${receiverId}`];
    if (!bundle || !bundle.approvedForSanta || bundle.suggestions.length === 0) {
      return {
        available: false,
        extractedThemes: [],
        suggestions: [],
      };
    }

    return {
      available: true,
      source: bundle.source,
      modelLabel: bundle.modelLabel,
      extractedThemes: bundle.extractedThemes,
      suggestions: bundle.suggestions,
    };
  },

  getMemoryWall(exchangeId: string, nowMs: number = Date.now()): MemoryWallResponse {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');

    const activeParticipants = db.participants.filter(
      (p) => p.exchangeId === exchangeId && p.status === 'ACTIVE',
    );
    const me = activeParticipants.find((p) => p.userId === db.currentUser.userId);
    if (!me) throw new Error('Only event participants can access the Memory Wall');

    const isOrganizer = exchange.organizerId === me.userId;
    const byUserId = new Map(activeParticipants.map((p) => [p.userId, p]));
    const assignMap = db.assignments[exchangeId] ?? {};
    const santaByRecipient = new Map(
      Object.entries(assignMap).map(([giverId, receiverId]) => [receiverId, giverId]),
    );

    const isRevealAuthorizedFor = (uid: string): boolean => {
      if (exchange.status === 'OPEN') return false;
      const cfg =
        db.mysteryConfigs?.[exchangeId] ??
        buildDefaultMysterySchedule(exchange.createdAt, exchange.exchangeDate);
      if (!cfg.enabled) return true;
      const mc = db.mysteryCases?.[`${exchangeId}#${uid}`];
      const solved = Boolean(
        mc && mc.drawVersion === exchange.drawVersion && mc.guesses.some((g) => g.isCorrect),
      );
      const revealMs = Date.parse(cfg.revealAt);
      const dateReached = !Number.isNaN(revealMs) && nowMs >= revealMs;
      return solved || dateReached;
    };

    const myRevealAuthorized = isRevealAuthorizedFor(me.userId);
    const mySantaId = santaByRecipient.get(me.userId);
    const mySecretSantaName =
      myRevealAuthorized && mySantaId ? byUserId.get(mySantaId)?.displayName : undefined;

    const rawPosts = db.memoryWallPosts?.[exchangeId] ?? [];
    const visiblePosts = rawPosts
      .filter((post) => {
        if (post.moderatedHidden && !isOrganizer) return false;
        if (post.hiddenByUserIds.includes(me.userId)) return false;
        return true;
      })
      .map((post) => {
        let connectedSantaName: string | undefined;
        if (post.mentionSecretSanta && isRevealAuthorizedFor(post.authorUserId)) {
          const santaId = santaByRecipient.get(post.authorUserId);
          if (santaId) connectedSantaName = byUserId.get(santaId)?.displayName;
        }
        return { ...post, connectedSantaName };
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    return {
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
  },

  createMemoryWallPost(exchangeId: string, input: MemoryWallPostInput): MemoryWallPost {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');

    const activeParticipants = db.participants.filter(
      (p) => p.exchangeId === exchangeId && p.status === 'ACTIVE',
    );
    const me = activeParticipants.find((p) => p.userId === db.currentUser.userId);
    if (!me) throw new Error('Only event participants can upload to the Memory Wall');

    if (!input.title.trim() || input.title.trim().length < 2) {
      throw new Error('Title must be at least 2 characters');
    }
    if (!input.caption.trim() || input.caption.trim().length < 2) {
      throw new Error('Caption must be at least 2 characters');
    }
    if ((input.type === 'GROUP_PICTURE' || input.taggedUserIds.length > 0) && !input.consentConfirmed) {
      throw new Error('Please confirm participant consent before publishing group or tagged photos');
    }

    const byUserId = new Map(activeParticipants.map((p) => [p.userId, p]));
    const taggedUserIds = input.taggedUserIds.filter((uid) => byUserId.has(uid));
    const taggedNames = taggedUserIds.map((uid) => byUserId.get(uid)!.displayName);
    const now = new Date().toISOString();

    const post: MemoryWallPost = {
      id: `wall-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      exchangeId,
      authorUserId: me.userId,
      authorName: me.displayName,
      type: input.type,
      title: input.title.trim(),
      caption: input.caption.trim(),
      reactionNote: input.reactionNote?.trim() || undefined,
      imageUrl: input.imageUrl || undefined,
      eventDate: input.eventDate,
      timelinePhase: input.timelinePhase,
      taggedUserIds,
      taggedNames,
      consentConfirmed: input.consentConfirmed,
      mentionSecretSanta: input.mentionSecretSanta,
      includeInAlbum: input.includeInAlbum,
      reactions: { LOVE: [], CHRISTMAS: [], FUNNY: [], MAGICAL: [] },
      comments: [],
      hiddenByUserIds: [],
      reports: [],
      moderatedHidden: false,
      createdAt: now,
      updatedAt: now,
    };

    db.memoryWallPosts = db.memoryWallPosts ?? {};
    db.memoryWallPosts[exchangeId] = [post, ...(db.memoryWallPosts[exchangeId] ?? [])];

    if (input.type === 'THANK_YOU_NOTE' && input.mentionSecretSanta) {
      const assignMap = db.assignments[exchangeId] ?? {};
      const santaId = Object.entries(assignMap).find(
        ([, receiverId]) => receiverId === me.userId,
      )?.[0];
      if (santaId) {
        pushInAppNotifications(db, {
          exchangeId,
          category: 'MEMORY_WALL',
          title: 'Thank-You Note Shared',
          message: `${me.displayName} posted a thank-you note on the Memory Wall!`,
          linkPath: `/exchange/${exchangeId}/memory-wall`,
          targetUserIds: [santaId],
        });
      }
    } else {
      pushInAppNotifications(db, {
        exchangeId,
        category: 'MEMORY_WALL',
        title: 'New Christmas Memory Posted',
        message: `${me.displayName} shared "${post.title}" on the Memory Wall.`,
        linkPath: `/exchange/${exchangeId}/memory-wall`,
      });
    }

    saveDb(db);
    return post;
  },

  updateMemoryWallPost(
    exchangeId: string,
    postId: string,
    input: MemoryWallPostInput,
  ): MemoryWallPost {
    const db = loadDb();
    const list = db.memoryWallPosts?.[exchangeId] ?? [];
    const idx = list.findIndex((p) => p.id === postId);
    if (idx === -1) throw new Error('Memory post not found');
    const existing = list[idx]!;
    if (existing.authorUserId !== db.currentUser.userId) {
      throw new Error('Only the uploader can edit this memory');
    }
    if ((input.type === 'GROUP_PICTURE' || input.taggedUserIds.length > 0) && !input.consentConfirmed) {
      throw new Error('Participant consent confirmation is required for tagged or group photos');
    }

    const activeParticipants = db.participants.filter(
      (p) => p.exchangeId === exchangeId && p.status === 'ACTIVE',
    );
    const byUserId = new Map(activeParticipants.map((p) => [p.userId, p]));
    const taggedUserIds = input.taggedUserIds.filter((uid) => byUserId.has(uid));

    const updated: MemoryWallPost = {
      ...existing,
      type: input.type,
      title: input.title.trim(),
      caption: input.caption.trim(),
      reactionNote: input.reactionNote?.trim() || undefined,
      imageUrl: input.imageUrl !== undefined ? (input.imageUrl || undefined) : existing.imageUrl,
      eventDate: input.eventDate,
      timelinePhase: input.timelinePhase,
      taggedUserIds,
      taggedNames: taggedUserIds.map((uid) => byUserId.get(uid)!.displayName),
      consentConfirmed: input.consentConfirmed,
      mentionSecretSanta: input.mentionSecretSanta,
      includeInAlbum: input.includeInAlbum,
      updatedAt: new Date().toISOString(),
    };

    list[idx] = updated;
    db.memoryWallPosts = db.memoryWallPosts ?? {};
    db.memoryWallPosts[exchangeId] = list;
    saveDb(db);
    return updated;
  },

  deleteMemoryWallPost(exchangeId: string, postId: string): void {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');

    const list = db.memoryWallPosts?.[exchangeId] ?? [];
    const target = list.find((p) => p.id === postId);
    if (!target) throw new Error('Memory post not found');

    const isOrganizer = exchange.organizerId === db.currentUser.userId;
    if (target.authorUserId !== db.currentUser.userId && !isOrganizer) {
      throw new Error('Only the uploader or organizer can delete this memory');
    }

    db.memoryWallPosts = db.memoryWallPosts ?? {};
    db.memoryWallPosts[exchangeId] = list.filter((p) => p.id !== postId);
    saveDb(db);
  },

  toggleMemoryWallReaction(
    exchangeId: string,
    postId: string,
    reaction: MemoryReactionType,
  ): MemoryWallPost {
    const db = loadDb();
    const isMember = db.participants.some(
      (p) => p.exchangeId === exchangeId && p.userId === db.currentUser.userId && p.status === 'ACTIVE',
    );
    if (!isMember) throw new Error('Only event participants can react to memories');

    const list = db.memoryWallPosts?.[exchangeId] ?? [];
    const idx = list.findIndex((p) => p.id === postId);
    if (idx === -1) throw new Error('Memory post not found');

    const post = list[idx]!;
    const currentList = post.reactions[reaction] ?? [];
    const userId = db.currentUser.userId;
    const nextReactionUsers = currentList.includes(userId)
      ? currentList.filter((id) => id !== userId)
      : [...currentList, userId];

    const updated: MemoryWallPost = {
      ...post,
      reactions: {
        ...post.reactions,
        [reaction]: nextReactionUsers,
      },
      updatedAt: new Date().toISOString(),
    };
    list[idx] = updated;
    db.memoryWallPosts = db.memoryWallPosts ?? {};
    db.memoryWallPosts[exchangeId] = list;
    saveDb(db);
    return updated;
  },

  addMemoryWallComment(
    exchangeId: string,
    postId: string,
    text: string,
  ): MemoryWallComment {
    const db = loadDb();
    const me = db.participants.find(
      (p) => p.exchangeId === exchangeId && p.userId === db.currentUser.userId && p.status === 'ACTIVE',
    );
    if (!me) throw new Error('Only event participants can comment on memories');

    const cleaned = text.trim();
    if (!cleaned) throw new Error('Comment cannot be empty');

    const list = db.memoryWallPosts?.[exchangeId] ?? [];
    const idx = list.findIndex((p) => p.id === postId);
    if (idx === -1) throw new Error('Memory post not found');

    const comment: MemoryWallComment = {
      id: `comment-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      authorUserId: me.userId,
      authorName: me.displayName,
      text: cleaned,
      createdAt: new Date().toISOString(),
    };

    const post = list[idx]!;
    list[idx] = {
      ...post,
      comments: [...post.comments, comment],
      updatedAt: comment.createdAt,
    };
    db.memoryWallPosts = db.memoryWallPosts ?? {};
    db.memoryWallPosts[exchangeId] = list;
    saveDb(db);
    return comment;
  },

  moderateMemoryWallPost(
    exchangeId: string,
    postId: string,
    action: 'HIDE_FOR_ME' | 'REPORT' | 'MODERATE_HIDE' | 'MODERATE_RESTORE',
    reason?: string,
  ): void {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');

    const isMember = db.participants.some(
      (p) => p.exchangeId === exchangeId && p.userId === db.currentUser.userId && p.status === 'ACTIVE',
    );
    if (!isMember) throw new Error('Only event participants can access the Memory Wall');

    const list = db.memoryWallPosts?.[exchangeId] ?? [];
    const idx = list.findIndex((p) => p.id === postId);
    if (idx === -1) throw new Error('Memory post not found');

    const post = list[idx]!;
    const next = { ...post };
    if (action === 'HIDE_FOR_ME') {
      if (!next.hiddenByUserIds.includes(db.currentUser.userId)) {
        next.hiddenByUserIds = [...next.hiddenByUserIds, db.currentUser.userId];
      }
    } else if (action === 'REPORT') {
      next.reports = [
        ...next.reports,
        {
          userId: db.currentUser.userId,
          reason: reason?.trim() || 'Reported for review',
          createdAt: new Date().toISOString(),
        },
      ];
    } else {
      if (exchange.organizerId !== db.currentUser.userId) {
        throw new Error('Only the organizer can moderate wall content');
      }
      next.moderatedHidden = action === 'MODERATE_HIDE';
    }
    next.updatedAt = new Date().toISOString();
    list[idx] = next;
    db.memoryWallPosts = db.memoryWallPosts ?? {};
    db.memoryWallPosts[exchangeId] = list;
    saveDb(db);
  },

  generateMemoryAlbumStory(exchangeId: string, nowMs: number = Date.now()): MemoryAlbumStory {
    const wall = this.getMemoryWall(exchangeId, nowMs);
    const story = generateAlbumStoryInDemoMode({
      exchangeId,
      exchangeName: wall.exchangeName,
      posts: wall.posts,
    });
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (exchange) {
      pushInAppNotifications(db, {
        exchangeId,
        category: 'MEMORY_WALL',
        title: 'Christmas Story Album Ready',
        message: `Generated a scrapbook story from ${story.totalMemoriesIncluded} shared memories.`,
        linkPath: `/exchange/${exchangeId}/memory-wall`,
      });
      saveDb(db);
    }
    return story;
  },

  getMyNotifications(): { notifications: InAppNotification[]; unreadCount: number } {
    const db = loadDb();
    seedInitialNotificationsIfNeeded(db);
    const list = (db.notifications ?? [])
      .filter((n) => n.userId === db.currentUser.userId)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return {
      notifications: list,
      unreadCount: list.filter((n) => !n.read).length,
    };
  },

  markNotificationRead(notificationId: string): void {
    const db = loadDb();
    db.notifications = db.notifications ?? [];
    const target = db.notifications.find(
      (n) => n.id === notificationId && n.userId === db.currentUser.userId,
    );
    if (target) {
      target.read = true;
      saveDb(db);
    }
  },

  markAllNotificationsRead(): void {
    const db = loadDb();
    db.notifications = db.notifications ?? [];
    for (const item of db.notifications) {
      if (item.userId === db.currentUser.userId) {
        item.read = true;
      }
    }
    saveDb(db);
  },

  clearNotifications(): void {
    const db = loadDb();
    db.notifications = (db.notifications ?? []).filter(
      (n) => n.userId !== db.currentUser.userId,
    );
    db.notificationsClearedFor = db.notificationsClearedFor ?? {};
    db.notificationsClearedFor[db.currentUser.userId] = true;
    saveDb(db);
  },

  addInAppNotification(
    input: Omit<InAppNotification, 'id' | 'read' | 'createdAt'>,
  ): InAppNotification {
    const db = loadDb();
    db.notifications = db.notifications ?? [];
    db.notificationsClearedFor = db.notificationsClearedFor ?? {};
    db.notificationsClearedFor[input.userId] = false;
    const item: InAppNotification = {
      ...input,
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      read: false,
      createdAt: new Date().toISOString(),
    };
    db.notifications.unshift(item);
    saveDb(db);
    return item;
  },

  getMyDeliveries(exchangeId: string): MyDeliveriesResponse {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');

    const me = db.participants.find(
      (p) => p.exchangeId === exchangeId && p.userId === db.currentUser.userId && p.status === 'ACTIVE',
    );
    if (!me) throw new Error('Only active participants can access delivery tracking');

    if (exchange.status !== 'DRAWN') {
      return {
        exchangeId,
        exchangeName: exchange.name,
        drawCompleted: false,
        incoming: null,
        outgoing: null,
      };
    }

    const records = ensureExchangeDeliveries(db, exchange);
    const mystery = this.getMysteryState(exchangeId);
    const hideGifteeName = mystery.enabled && !mystery.revealAuthorized;

    const incomingRecord = records.find((r) => r.recipientId === me.userId);
    const outgoingRecord = records.find((r) => r.giverId === me.userId);

    return {
      exchangeId,
      exchangeName: exchange.name,
      drawCompleted: true,
      incoming: incomingRecord ? toPublicDeliveryView(incomingRecord, 'RECIPIENT') : null,
      outgoing: outgoingRecord
        ? toPublicDeliveryView(outgoingRecord, 'GIVER', { hideGifteeName })
        : null,
    };
  },

  getDeliveryByTrackingId(exchangeId: string, trackingId: string): PublicDeliveryView {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    const records = ensureExchangeDeliveries(db, exchange);
    const cleaned = trackingId.trim().toUpperCase();
    const record = records.find((r) => r.trackingId.toUpperCase() === cleaned);
    if (!record) throw new Error('Tracking ID not found in this exchange');

    const uid = db.currentUser.userId;
    if (record.recipientId === uid) {
      return toPublicDeliveryView(record, 'RECIPIENT');
    }
    if (record.giverId === uid) {
      const mystery = this.getMysteryState(exchangeId);
      return toPublicDeliveryView(record, 'GIVER', {
        hideGifteeName: mystery.enabled && !mystery.revealAuthorized,
      });
    }
    if (exchange.organizerId === uid) {
      return toPublicDeliveryView(record, 'ORGANIZER');
    }
    throw new Error('Unauthorized: You can only view your own delivery tracking details');
  },

  updateDeliveryStatus(
    exchangeId: string,
    trackingId: string,
    input: {
      status: DeliveryStatus;
      locationLabel?: string;
      note?: string;
      courierName?: string;
      isDelayed?: boolean;
      delayReason?: string;
      estimatedArrival?: string;
    },
  ): PublicDeliveryView {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    const records = ensureExchangeDeliveries(db, exchange);
    const record = records.find((r) => r.trackingId === trackingId);
    if (!record) throw new Error('Delivery record not found');

    const uid = db.currentUser.userId;
    if (exchange.organizerId !== uid && record.giverId !== uid) {
      throw new Error('Only the organizer or the assigned Secret Santa sender can update delivery status');
    }

    const now = new Date().toISOString();
    const nextProgress = DELIVERY_STATUS_PROGRESS[input.status];
    const nextLocation = interpolateAlongRoute(
      record.routeWaypoints,
      nextProgress,
      input.locationLabel?.trim(),
    );

    record.status = input.status;
    record.progressPercent = nextProgress;
    record.currentLocation = nextLocation;
    if (input.courierName !== undefined && input.courierName.trim().length > 0) {
      record.courierName = input.courierName.trim();
    }
    if (input.estimatedArrival) {
      record.estimatedArrival = input.estimatedArrival;
    }
    record.isDelayed = Boolean(input.isDelayed);
    record.delayReason = input.isDelayed
      ? (input.delayReason?.trim() || 'Weather or holiday courier congestion')
      : undefined;
    record.updatedAt = now;

    const noteText =
      input.note?.trim() ||
      (record.isDelayed
        ? `Delay notice: ${record.delayReason}`
        : `Status updated to ${DELIVERY_STATUS_LABELS[input.status]}`);

    record.history.push({
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      status: input.status,
      locationLabel: record.currentLocation.label,
      note: noteText,
      coordinates: nextLocation,
      timestamp: now,
    });

    pushInAppNotifications(db, {
      exchangeId,
      category: 'DELIVERY_UPDATE',
      title: record.isDelayed
        ? `Delivery Delay Alert (${record.trackingId})`
        : `Delivery Update: ${DELIVERY_STATUS_LABELS[input.status]}`,
      message: record.isDelayed
        ? `${record.trackingId} at ${record.currentLocation.label}: ${record.delayReason}`
        : `Package ${record.trackingId} is now ${DELIVERY_STATUS_LABELS[input.status]} (${record.currentLocation.label}).`,
      linkPath: `/exchange/${exchangeId}/delivery`,
      targetUserIds: [record.recipientId],
    });

    saveDb(db);
    const role = exchange.organizerId === uid ? 'ORGANIZER' : 'GIVER';
    const mystery = this.getMysteryState(exchangeId);
    return toPublicDeliveryView(record, role, {
      hideGifteeName: role === 'GIVER' && mystery.enabled && !mystery.revealAuthorized,
    });
  },

  simulateDemoDeliveryStep(exchangeId: string, trackingId: string): PublicDeliveryView {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    const records = ensureExchangeDeliveries(db, exchange);
    const record = records.find((r) => r.trackingId === trackingId);
    if (!record) throw new Error('Delivery record not found');

    const uid = db.currentUser.userId;
    if (record.recipientId !== uid && record.giverId !== uid && exchange.organizerId !== uid) {
      throw new Error('Unauthorized');
    }

    const currentIdx = DELIVERY_STATUS_ORDER.indexOf(record.status);
    const nextIdx = Math.min(currentIdx + 1, DELIVERY_STATUS_ORDER.length - 1);
    const nextStatus = DELIVERY_STATUS_ORDER[nextIdx];
    const now = new Date().toISOString();
    const nextProgress = DELIVERY_STATUS_PROGRESS[nextStatus];
    const nextLoc = interpolateAlongRoute(record.routeWaypoints, nextProgress);

    record.status = nextStatus;
    record.progressPercent = nextProgress;
    record.currentLocation = nextLoc;
    record.isDelayed = false;
    record.delayReason = undefined;
    record.updatedAt = now;
    record.history.push({
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      status: nextStatus,
      locationLabel: nextLoc.label,
      note: `DEMO MODE simulated courier movement to ${nextLoc.label}`,
      coordinates: nextLoc,
      timestamp: now,
    });

    pushInAppNotifications(db, {
      exchangeId,
      category: 'DELIVERY_UPDATE',
      title: `Delivery Update: ${DELIVERY_STATUS_LABELS[nextStatus]}`,
      message: `Package ${record.trackingId} moved to ${nextLoc.label} (${nextProgress}%).`,
      linkPath: `/exchange/${exchangeId}/delivery`,
      targetUserIds: [record.recipientId],
    });

    saveDb(db);
    if (record.recipientId === uid) return toPublicDeliveryView(record, 'RECIPIENT');
    if (record.giverId === uid) {
      const mystery = this.getMysteryState(exchangeId);
      return toPublicDeliveryView(record, 'GIVER', {
        hideGifteeName: mystery.enabled && !mystery.revealAuthorized,
      });
    }
    return toPublicDeliveryView(record, 'ORGANIZER');
  },

  confirmDeliveryReceipt(
    exchangeId: string,
    trackingId: string,
    feedback?: string,
  ): PublicDeliveryView {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    const records = ensureExchangeDeliveries(db, exchange);
    const record = records.find((r) => r.trackingId === trackingId);
    if (!record) throw new Error('Delivery record not found');

    if (record.recipientId !== db.currentUser.userId) {
      throw new Error('Only the intended recipient can confirm delivery receipt');
    }
    if (record.status !== 'DELIVERED') {
      throw new Error('Gift must be marked Delivered before confirming receipt');
    }

    const now = new Date().toISOString();
    record.recipientConfirmed = true;
    record.recipientConfirmedAt = now;
    record.recipientFeedback = feedback?.trim() || 'Gift safely received with holiday cheer!';
    record.updatedAt = now;
    record.history.push({
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      status: 'DELIVERED',
      locationLabel: record.destination.label,
      note: record.recipientFeedback,
      coordinates: record.destination,
      timestamp: now,
    });

    pushInAppNotifications(db, {
      exchangeId,
      category: 'DELIVERY_UPDATE',
      title: 'Recipient Confirmed Gift Receipt',
      message: `Package ${record.trackingId} was confirmed delivered!`,
      linkPath: `/exchange/${exchangeId}/delivery`,
      targetUserIds: [record.giverId],
    });

    saveDb(db);
    return toPublicDeliveryView(record, 'RECIPIENT');
  },

  getOrganizerDeliveries(exchangeId: string): OrganizerDeliveriesResponse {
    const db = loadDb();
    const exchange = db.exchanges.find((e) => e.id === exchangeId);
    if (!exchange) throw new Error('Exchange not found');
    if (exchange.organizerId !== db.currentUser.userId) {
      throw new Error('Organizer access only');
    }

    const records = exchange.status === 'DRAWN' ? ensureExchangeDeliveries(db, exchange) : [];
    const views = records.map((r) => toPublicDeliveryView(r, 'ORGANIZER'));
    return {
      exchangeId,
      exchangeName: exchange.name,
      totalDeliveries: views.length,
      deliveredCount: views.filter((v) => v.status === 'DELIVERED').length,
      delayedCount: views.filter((v) => v.isDelayed).length,
      confirmedCount: views.filter((v) => v.recipientConfirmed).length,
      deliveries: views,
    };
  },
};
