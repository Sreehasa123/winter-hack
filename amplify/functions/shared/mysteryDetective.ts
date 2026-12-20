import type {
  ExchangeRecord,
  MysteryClueItem,
  MysteryGuessRecord,
  MysteryParticipantCandidate,
  MysteryParticipantState,
  MysteryScheduleConfig,
  MysteryStatus,
  ParticipantRecord,
  WishlistItem,
} from './types';

export interface MysteryWishlistData {
  items: WishlistItem[];
  sizesAndAllergies: string;
}

const RIBBON_LABELS: Record<string, string> = {
  '#B3202A': 'Crimson Red',
  '#0F5132': 'Evergreen',
  '#F5C542': 'Festive Gold',
  '#1D4ED8': 'Cobalt Blue',
  '#9333EA': 'Royal Purple',
  '#0E7490': 'Arctic Teal',
};

const INTEREST_PATTERNS: Array<{ keywords: string[]; clue: string }> = [
  {
    keywords: ['tech', 'keyboard', 'keycap', 'gadget', 'usb', 'coding', 'mouse', 'headphones'],
    clue: 'Your Secret Santa loves technology and clever desk gear.',
  },
  {
    keywords: ['music', 'guitar', 'vinyl', 'audio', 'headphone', 'concert', 'podcast'],
    clue: 'Your Secret Santa is passionate about music and great sound.',
  },
  {
    keywords: ['travel', 'hiking', 'flight', 'luggage', 'camp', 'adventure', 'passport'],
    clue: 'Your Secret Santa enjoys travelling and outdoor adventures.',
  },
  {
    keywords: ['book', 'novel', 'sci-fi', 'reading', 'kindle', 'story', 'hardcover'],
    clue: 'Your Secret Santa enjoys getting lost in a good book.',
  },
  {
    keywords: ['coffee', 'espresso', 'kettle', 'pour-over', 'roast'],
    clue: 'Your Secret Santa appreciates a great cup of coffee.',
  },
  {
    keywords: ['tea', 'matcha', 'whisk', 'chai', 'herbal'],
    clue: 'Your Secret Santa enjoys relaxing with tea or matcha.',
  },
  {
    keywords: ['pen', 'ink', 'journal', 'stationery', 'notebook', 'sketch', 'art'],
    clue: 'Your Secret Santa has an eye for creative stationery and writing.',
  },
  {
    keywords: ['game', 'board', 'wingspan', 'azul', 'puzzle', 'chess'],
    clue: 'Your Secret Santa enjoys playful strategy and game nights.',
  },
  {
    keywords: ['plant', 'succulent', 'garden', 'ceramic', 'planter', 'candle'],
    clue: 'Your Secret Santa loves cozy home and botanical touches.',
  },
  {
    keywords: ['chocolate', 'snack', 'bak', 'cook', 'sweet'],
    clue: 'Your Secret Santa has a soft spot for artisanal treats.',
  },
];

function parseIsoOrFallback(value: string, fallbackMs: number): number {
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? fallbackMs : parsed;
}

function normalizeRevealTimestamp(exchangeDate: string): number {
  const trimmed = exchangeDate.trim();
  // Date-only strings like "2026-12-25" should unlock on that date (09:00 UTC or end-of-day)
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return Date.parse(`${trimmed}T18:00:00.000Z`);
  }
  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? Date.now() + 7 * 86_400_000 : parsed;
}

export function buildDefaultMysterySchedule(
  anchorIso: string,
  exchangeDate: string,
): MysteryScheduleConfig {
  const nowMs = Date.now();
  const anchorMs = parseIsoOrFallback(anchorIso, nowMs);
  const dayMs = 86_400_000;
  const parsedRevealMs = normalizeRevealTimestamp(exchangeDate);
  const revealMs =
    parsedRevealMs > anchorMs + 60_000 ? parsedRevealMs : anchorMs + 7 * dayMs;
  const spanMs = revealMs - anchorMs;
  const clue1Ms = anchorMs;
  const clue2Ms =
    spanMs >= 5 * dayMs ? anchorMs + 2 * dayMs : anchorMs + Math.round(spanMs * 0.3);
  const clue3Ms =
    spanMs >= 6 * dayMs ? anchorMs + 4 * dayMs : anchorMs + Math.round(spanMs * 0.6);
  const clue4Ms =
    spanMs >= 2 * dayMs
      ? Math.max(clue3Ms + 60_000, revealMs - dayMs)
      : anchorMs + Math.round(spanMs * 0.85);

  return {
    enabled: true,
    clue1UnlockAt: new Date(clue1Ms).toISOString(),
    clue2UnlockAt: new Date(Math.min(clue2Ms, revealMs)).toISOString(),
    clue3UnlockAt: new Date(Math.min(clue3Ms, revealMs)).toISOString(),
    clue4UnlockAt: new Date(Math.min(clue4Ms, revealMs)).toISOString(),
    revealAt: new Date(revealMs).toISOString(),
    maxGuesses: 3,
    updatedAt: new Date(nowMs).toISOString(),
  };
}

function sanitizeClueText(text: string, santa: ParticipantRecord): string {
  const forbiddenTokens = new Set<string>();
  const display = santa.displayName.trim();
  if (display.length >= 2) forbiddenTokens.add(display.toLowerCase());
  for (const part of display.split(/\s+/)) {
    if (part.length >= 3) forbiddenTokens.add(part.toLowerCase());
  }
  const emailPrefix = santa.email?.split('@')[0]?.trim().toLowerCase();
  if (emailPrefix && emailPrefix.length >= 3) forbiddenTokens.add(emailPrefix);

  let cleaned = text;
  for (const token of forbiddenTokens) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    cleaned = cleaned.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), 'your Secret Santa');
  }
  return cleaned;
}

function detectInterestClues(wishlist?: MysteryWishlistData): string[] {
  if (!wishlist) return [];
  const corpus = [
    ...wishlist.items.map((i) => `${i.title} ${i.note ?? ''}`),
    wishlist.sizesAndAllergies ?? '',
  ]
    .join(' ')
    .toLowerCase();

  const matches: string[] = [];
  for (const entry of INTEREST_PATTERNS) {
    if (entry.keywords.some((kw) => corpus.includes(kw))) {
      matches.push(entry.clue);
    }
  }
  return matches;
}

export function generateAnonymousClues(
  santa: ParticipantRecord,
  recipient: ParticipantRecord,
  santaWishlist: MysteryWishlistData | undefined,
  schedule: MysteryScheduleConfig,
): Array<{ order: 1 | 2 | 3 | 4; title: string; text: string; unlockAt: string }> {
  const interestClues = detectInterestClues(santaWishlist);
  const ribbonName = RIBBON_LABELS[santa.ribbonColor] ?? 'Festive';

  // Clue 1: Immediately available interest or profile signal
  const clue1Text =
    interestClues[0] ??
    (santa.wishlistReady
      ? 'Your Secret Santa has already curated their own holiday wishlist.'
      : 'Your Secret Santa is keeping a low profile without a public wishlist yet.');

  // Clue 2: Secondary interest or gift wrapping style
  const clue2Text =
    interestClues[1] ??
    `Your Secret Santa prefers gifts wrapped with a ${ribbonName} ribbon style.`;

  // Clue 3: Cross-city comparison (never exposes city name directly yet)
  const sameCity =
    santa.city.trim().toLowerCase() === recipient.city.trim().toLowerCase();
  const clue3Text = sameCity
    ? 'Your Secret Santa is celebrating from the very same city as you!'
    : 'Your Secret Santa is sending holiday cheer from a different city than yours.';

  // Clue 4: Final Eve Hint (city initial + extra non-identifying detail)
  const cityInitial = santa.city.trim().charAt(0).toUpperCase();
  const clue4Text = cityInitial
    ? `Final Eve Hint: Your Secret Santa's package originates from a city starting with "${cityInitial}" and carries a ${ribbonName} ribbon.`
    : `Final Eve Hint: Your Secret Santa carries the ${ribbonName} ribbon and is ready for the big reveal.`;

  return [
    {
      order: 1,
      title: 'Initial Whisper',
      text: sanitizeClueText(clue1Text, santa),
      unlockAt: schedule.clue1UnlockAt,
    },
    {
      order: 2,
      title: 'Style & Interest Signal',
      text: sanitizeClueText(clue2Text, santa),
      unlockAt: schedule.clue2UnlockAt,
    },
    {
      order: 3,
      title: 'Cross-City Dispatch',
      text: sanitizeClueText(clue3Text, santa),
      unlockAt: schedule.clue3UnlockAt,
    },
    {
      order: 4,
      title: 'Final Eve Hint',
      text: sanitizeClueText(clue4Text, santa),
      unlockAt: schedule.clue4UnlockAt,
    },
  ];
}

export function evaluateMysteryState(params: {
  exchange: ExchangeRecord;
  config: MysteryScheduleConfig;
  secretSanta?: ParticipantRecord;
  recipient: ParticipantRecord;
  santaWishlist?: MysteryWishlistData;
  guesses: MysteryGuessRecord[];
  bonusClueOrders: number[];
  candidates: MysteryParticipantCandidate[];
  nowMs?: number;
}): MysteryParticipantState {
  const {
    exchange,
    config,
    secretSanta,
    recipient,
    santaWishlist,
    guesses,
    bonusClueOrders,
    candidates,
    nowMs = Date.now(),
  } = params;

  const drawCompleted = exchange.status !== 'OPEN' && Boolean(secretSanta);
  const maxGuesses = config.maxGuesses || 3;
  const remainingGuesses = Math.max(0, maxGuesses - guesses.length);
  const solved = guesses.some((g) => g.isCorrect);
  const revealMs = parseIsoOrFallback(config.revealAt, nowMs + 86_400_000);
  const revealDateReached = drawCompleted && config.enabled && nowMs >= revealMs;
  const revealAuthorized = Boolean(drawCompleted && config.enabled && (solved || revealDateReached));

  let status: MysteryStatus = 'ACTIVE';
  if (!config.enabled) {
    status = 'DISABLED';
  } else if (!drawCompleted) {
    status = 'NOT_DRAWN';
  } else if (solved) {
    status = 'SOLVED';
  } else if (revealDateReached) {
    status = 'REVEALED';
  } else if (remainingGuesses <= 0) {
    status = 'OUT_OF_GUESSES';
  }

  let clues: MysteryClueItem[] = [];
  let nextClueUnlockAt: string | null = null;

  if (drawCompleted && config.enabled && secretSanta) {
    const rawClues = generateAnonymousClues(secretSanta, recipient, santaWishlist, config);
    const bonusSet = new Set(bonusClueOrders);

    clues = rawClues.map((c) => {
      const unlockMs = parseIsoOrFallback(c.unlockAt, nowMs);
      const unlockedBySchedule = nowMs >= unlockMs;
      const unlockedByGuess = bonusSet.has(c.order);
      const unlocked = unlockedBySchedule || unlockedByGuess || revealAuthorized;

      const item: MysteryClueItem = {
        id: `${exchange.id}#${recipient.userId}#clue-${c.order}`,
        order: c.order,
        title: c.title,
        unlockAt: c.unlockAt,
        unlocked,
      };
      if (unlocked) {
        item.unlockedReason = unlockedBySchedule ? 'SCHEDULE' : 'GUESS_BONUS';
        item.text = c.text;
      }
      return item;
    });

    const nextLocked = clues
      .filter((c) => !c.unlocked)
      .sort((a, b) => Date.parse(a.unlockAt) - Date.parse(b.unlockAt))[0];
    nextClueUnlockAt = nextLocked ? nextLocked.unlockAt : null;
  }

  return {
    exchangeId: exchange.id,
    exchangeName: exchange.name,
    exchangeDate: exchange.exchangeDate,
    enabled: config.enabled,
    drawCompleted,
    drawVersion: exchange.drawVersion,
    status,
    maxGuesses,
    remainingGuesses,
    guesses,
    solved,
    clues,
    nextClueUnlockAt,
    revealAt: config.revealAt,
    revealAuthorized,
    revealedSanta:
      revealAuthorized && secretSanta
        ? {
            userId: secretSanta.userId,
            displayName: secretSanta.displayName,
            city: secretSanta.city,
            ribbonColor: secretSanta.ribbonColor,
          }
        : undefined,
    candidates,
  };
}
