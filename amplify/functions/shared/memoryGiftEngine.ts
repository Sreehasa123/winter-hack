import { z } from 'zod';
import type {
  MemoryCategory,
  MemoryGiftCategory,
  MemoryGiftSuggestion,
  MemoryRecord,
  MemorySuggestionBundle,
} from './types';

export const MEMORY_CATEGORY_LABELS: Record<MemoryCategory, string> = {
  CHILDHOOD: 'Childhood Memory',
  CELEBRATION: 'Birthday / Celebration',
  SCHOOL_COLLEGE: 'School / College Moment',
  HOBBIES: 'Hobby & Interest',
  MEDIA_GAMES: 'Movie, Music, Book or Game',
  ACHIEVEMENT: 'Special Achievement',
  FAVOURITE_PLACES: 'Beloved Place',
  HAPPY_THINGS: 'Little Joys',
  WISH_DREAM: 'Always Wanted',
};

const GIFT_CATEGORY_LABELS: Record<MemoryGiftCategory, string> = {
  NOSTALGIA: 'Nostalgia Gifts',
  PASSION: 'Passion-Based Gifts',
  EMOTIONAL_SURPRISE: 'Emotional Surprise Gifts',
};

interface ThemeRule {
  id: string;
  label: string;
  keywords: string[];
  visualMotif: string;
  nostalgia: {
    giftName: string;
    description: string;
    personalizationIdeas: string[];
  };
  passion: {
    giftName: string;
    description: string;
    personalizationIdeas: string[];
  };
  emotional: {
    giftName: string;
    description: string;
    personalizationIdeas: string[];
  };
}

const THEME_RULES: ThemeRule[] = [
  {
    id: 'gaming',
    label: 'Gaming & Retro Nostalgia',
    keywords: [
      'video game',
      'video games',
      'gaming',
      'console',
      'controller',
      'arcade',
      'nintendo',
      'playstation',
      'xbox',
      'retro',
      'pixel',
      'brother',
      'co-op',
      'board game',
    ],
    visualMotif: 'retro-gaming',
    nostalgia: {
      giftName: 'Personalized Retro Gaming Coaster & Pixel Frame',
      description:
        'A nostalgic arcade-inspired desk frame and pixel art coaster set celebrating classic controller memories.',
      personalizationIdeas: [
        'Engrave a favorite childhood game quote or year on the frame border',
        'Include a small note honoring sibling or co-op gaming nights',
      ],
    },
    passion: {
      giftName: 'Custom Retro Controller Stand & Keycap Accent Set',
      description:
        'A tactile gaming desk accessory that keeps controllers or mechanical keyboards organized with nostalgic flair.',
      personalizationIdeas: [
        'Match the accent color to their favorite classic console era',
        'Add an engraved player-one initials tag',
      ],
    },
    emotional: {
      giftName: 'Custom "Player 1 & Player 2" Pixel Keepsake Print',
      description:
        'A warm illustrated pixel-art keepsake inspired by happy hours spent gaming together.',
      personalizationIdeas: [
        'Title the artwork with a playful nostalgic memory date',
        'Package with a handwritten holiday memory card',
      ],
    },
  },
  {
    id: 'music',
    label: 'Music & Live Moments',
    keywords: [
      'music',
      'song',
      'guitar',
      'piano',
      'concert',
      'vinyl',
      'album',
      'band',
      'singing',
      'playlist',
      'headphone',
      'melody',
    ],
    visualMotif: 'music-vinyl',
    nostalgia: {
      giftName: 'Vintage Vinyl-Style Memory Plaque',
      description:
        'A custom retro record-inspired tabletop display highlighting a cherished song or concert memory.',
      personalizationIdeas: [
        'Feature the title of a song or concert era they mentioned',
        'Add a small scannable playlist QR card on the back',
      ],
    },
    passion: {
      giftName: 'Acoustic Pick Holder & Lyric Notebook',
      description:
        'A thoughtfully crafted music journal and pick or cable organizer built for everyday listening and songwriting.',
      personalizationIdeas: [
        'Stamp their initials onto the notebook cover',
        'Include a brass bookmark shaped like a treble clef',
      ],
    },
    emotional: {
      giftName: 'Custom Soundwave Keepsake Frame',
      description:
        'Minimalist framed artwork turning a meaningful song or musical memory into timeless decor.',
      personalizationIdeas: [
        'Add a short caption beneath the waveform referencing their favorite musical moment',
        'Pair with festive gold ribbon wrapping',
      ],
    },
  },
  {
    id: 'travel',
    label: 'Travel & Beloved Places',
    keywords: [
      'travel',
      'trip',
      'mountain',
      'beach',
      'train',
      'flight',
      'city',
      'road trip',
      'hiking',
      'passport',
      'campus',
      'hometown',
      'park',
      'sunset',
    ],
    visualMotif: 'travel-compass',
    nostalgia: {
      giftName: 'Vintage Postcard & Memory Photo Album',
      description:
        'A linen-bound travel keepsake book designed for saving ticket stubs, snapshots, and stories from special places.',
      personalizationIdeas: [
        'Insert a custom map bookmark of a city or place they love',
        'Gold-foil stamp the album spine with "Adventures & Memories"',
      ],
    },
    passion: {
      giftName: 'Engraved Brass Pocket Compass & Travel Tag Set',
      description:
        'Durable luggage and daypack gear crafted for future journeys and weekend explorations.',
      personalizationIdeas: [
        'Engrave coordinates of a cherished destination on the tag',
        'Include a waterproof travel packing checklist card',
      ],
    },
    emotional: {
      giftName: 'Custom Illustrated Map Art Print',
      description:
        'A warm minimalist watercolor-style map print celebrating a place close to their heart.',
      personalizationIdeas: [
        'Highlight a meaningful landmark or hometown route with a gold star',
        'Frame in warm walnut or natural oak',
      ],
    },
  },
  {
    id: 'books',
    label: 'Reading & Quiet Reflection',
    keywords: [
      'book',
      'books',
      'reading',
      'library',
      'novel',
      'story',
      'journal',
      'writing',
      'poetry',
      'notebook',
      'study',
      'school',
      'college',
    ],
    visualMotif: 'books-lantern',
    nostalgia: {
      giftName: 'Library-Card Style Custom Bookplate & Bookmark Set',
      description:
        'A nostalgic vintage library checkout card bookmark and personalized ex-libris stamp set.',
      personalizationIdeas: [
        'Customize the stamp with "From the Library of..."',
        'Bundle inside a kraft gift sleeve tied with twine',
      ],
    },
    passion: {
      giftName: 'Hand-Stitched Leatherette Reading Journal & Book Light',
      description:
        'A cozy companion for tracking favorite reads, quotes, and late-night reading sessions.',
      personalizationIdeas: [
        'Include a handwritten note recommending a favorite winter story',
        'Add ribbon page markers in festive crimson and gold',
      ],
    },
    emotional: {
      giftName: 'Custom Literary Quote Typography Print',
      description:
        'An artful framed quote print inspired by stories and learning memories they cherish.',
      personalizationIdeas: [
        'Choose warm cream archival cardstock with subtle star accents',
        'Include a personal holiday dedication on the reverse',
      ],
    },
  },
  {
    id: 'art',
    label: 'Art, Craft & Creative Expression',
    keywords: [
      'art',
      'paint',
      'painting',
      'draw',
      'drawing',
      'sketch',
      'craft',
      'handmade',
      'pottery',
      'photo',
      'photography',
      'camera',
      'polaroid',
    ],
    visualMotif: 'art-palette',
    nostalgia: {
      giftName: 'Retro Polaroid-Style String Display & Clip Kit',
      description:
        'A warm fairy-lit display board for hanging favorite snapshots, doodles, and nostalgic moments.',
      personalizationIdeas: [
        'Include mini wooden clothespins painted in holiday tones',
        'Attach a blank starter card for their next favorite memory',
      ],
    },
    passion: {
      giftName: 'Travel Watercolor Tin & Cotton Sketchbook Set',
      description:
        'Portable fine-art supplies ready for capturing everyday inspiration anywhere.',
      personalizationIdeas: [
        'Add a personalized brass pen clip or palette label',
        'Wrap in reusable cloth furoshiki fabric',
      ],
    },
    emotional: {
      giftName: 'Custom Minimalist Portrait / Memory Illustration',
      description:
        'A bespoke illustrated keepsake turning a cherished moment or creative passion into framed art.',
      personalizationIdeas: [
        'Incorporate subtle motifs from the memory they shared',
        'Include a "Why This Moment Matters" gift card',
      ],
    },
  },
  {
    id: 'food_cozy',
    label: 'Cozy Gatherings & Warm Treats',
    keywords: [
      'coffee',
      'tea',
      'matcha',
      'bake',
      'baking',
      'cake',
      'cooking',
      'kitchen',
      'chocolate',
      'birthday',
      'family',
      'grandma',
      'dinner',
      'winter',
      'snow',
    ],
    visualMotif: 'cozy-mug',
    nostalgia: {
      giftName: 'Heirloom Recipe Tin & Keepsake Card Set',
      description:
        'A charming vintage-inspired recipe box for preserving beloved family treats and celebration traditions.',
      personalizationIdeas: [
        'Write a cozy holiday hot-cocoa or cookie recipe on the first card',
        'Label divider tabs by celebration season',
      ],
    },
    passion: {
      giftName: 'Handcrafted Ceramic Mug & Artisan Cocoa / Tea Sampler',
      description:
        'A comforting mug paired with small-batch tea, coffee, or spiced hot chocolate for slow mornings.',
      personalizationIdeas: [
        'Add a custom wooden coaster engraved with a warm winter wish',
        'Choose flavors aligned with their favorite cozy ritual',
      ],
    },
    emotional: {
      giftName: 'Custom Memory Cookbook / Celebration Keepsake Booklet',
      description:
        'A personalized keepsake notebook dedicated to warm gatherings, birthdays, and favorite comfort moments.',
      personalizationIdeas: [
        'Inscribe the cover page with a thoughtful seasonal note',
        'Include polaroid photo corner stickers for recipe memories',
      ],
    },
  },
  {
    id: 'achievement',
    label: 'Milestones & Pride',
    keywords: [
      'achievement',
      'award',
      'graduation',
      'graduate',
      'medal',
      'trophy',
      'won',
      'first',
      'marathon',
      'promoted',
      'milestone',
      'proud',
    ],
    visualMotif: 'star-trophy',
    nostalgia: {
      giftName: 'Engraved Milestone Shadow-Box Frame',
      description:
        'A clean keepsake frame built to showcase ticket stubs, badges, ribbons, or milestone photos.',
      personalizationIdeas: [
        'Add an engraved plate noting the proud milestone theme',
        'Include acid-free mounting corners for photos or certificates',
      ],
    },
    passion: {
      giftName: 'Goal-Tracker Desk Folio & Brass Pen Set',
      description:
        'An elevated workspace companion to celebrate past wins and map out next big dreams.',
      personalizationIdeas: [
        'Emboss initials on the folio cover',
        'Write an encouraging note inside the front flap',
      ],
    },
    emotional: {
      giftName: 'Custom Star-Map or Milestone Keepsake Plaque',
      description:
        'A celebratory keepsake honoring the dedication and joy behind their proudest moments.',
      personalizationIdeas: [
        'Customize with a motivating quote tied to their achievement',
        'Gift wrap in deep evergreen and gold',
      ],
    },
  },
];

function computePriceWithinBudget(budgetLimit: number, ratio: number): number {
  const raw = budgetLimit * ratio;
  if (budgetLimit >= 200) {
    return Math.max(50, Math.min(budgetLimit, Math.round(raw / 10) * 10));
  }
  return Math.max(1, Math.min(budgetLimit, Math.round(raw)));
}

function extractFallbackTopic(memories: MemoryRecord[]): string {
  const combinedInterests = memories.flatMap((m) => m.interests).filter(Boolean);
  if (combinedInterests.length > 0) {
    return combinedInterests[0]!;
  }
  const title = memories[0]?.title.trim();
  if (title) return title;
  return 'special memories';
}

function pickBestMemoryForTheme(memories: MemoryRecord[], keywords: string[]): MemoryRecord {
  let best = memories[0]!;
  let bestHits = -1;
  for (const m of memories) {
    const text = `${m.title} ${m.description} ${m.interests.join(' ')}`.toLowerCase();
    const hits = keywords.reduce((acc, kw) => (text.includes(kw) ? acc + 1 : acc), 0);
    if (hits > bestHits) {
      bestHits = hits;
      best = m;
    }
  }
  return best;
}

function buildSpecialStory(memory: MemoryRecord, giftName: string, themeLabel: string): string {
  const interestSnippet =
    memory.interests.length > 0
      ? `highlighting interests like ${memory.interests.slice(0, 3).join(', ')}`
      : `centered on ${themeLabel.toLowerCase()}`;
  return `Your recipient shared a meaningful ${MEMORY_CATEGORY_LABELS[memory.category].toLowerCase()} around "${memory.title}", ${interestSnippet}. Pairing ${giftName} with ${themeLabel.toLowerCase()} celebrates those joyful moments and creates a warm, lasting emotional connection.`;
}

export function resolveEffectiveBudget(
  exchangeBudget: number,
  sharedMemories: MemoryRecord[],
): number {
  const prefs = sharedMemories
    .map((m) => m.budgetPreference)
    .filter((v): v is number => typeof v === 'number' && v > 0);
  if (prefs.length === 0) return exchangeBudget;
  const minPref = Math.min(...prefs);
  // Respect recipient's budget preference while never exceeding exchange cap
  return Math.min(exchangeBudget, minPref);
}

export function analyzeMemoriesInDemoMode(params: {
  exchangeId: string;
  exchangeBudget: number;
  currency: string;
  memories: MemoryRecord[];
  approvedForSanta?: boolean;
}): MemorySuggestionBundle {
  const {
    exchangeId,
    exchangeBudget,
    currency,
    memories,
    approvedForSanta = false,
  } = params;

  const shared = memories.filter((m) => m.shareForRecommendations);
  if (shared.length === 0) {
    throw new Error('Select at least one memory to share before generating gift suggestions.');
  }

  const budgetLimit = resolveEffectiveBudget(exchangeBudget, shared);
  const fullCorpus = shared
    .map((m) => `${m.title} ${m.description} ${m.interests.join(' ')} ${m.category}`)
    .join(' ')
    .toLowerCase();

  const matchedRules = THEME_RULES.map((rule) => {
    const score = rule.keywords.reduce(
      (sum, kw) => (fullCorpus.includes(kw) ? sum + 1 : sum),
      0,
    );
    return { rule, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const primaryRule = matchedRules[0]?.rule;
  const secondaryRule = matchedRules[1]?.rule ?? primaryRule;
  const tertiaryRule = matchedRules[2]?.rule ?? primaryRule;

  const extractedThemes: string[] = [];
  if (shared.some((m) => m.category === 'CHILDHOOD')) extractedThemes.push('Childhood nostalgia');
  if (shared.some((m) => m.category === 'FAVOURITE_PLACES')) extractedThemes.push('Beloved places');
  for (const entry of matchedRules.slice(0, 3)) {
    extractedThemes.push(entry.rule.label);
  }
  for (const interest of shared.flatMap((m) => m.interests)) {
    const clean = interest.trim();
    if (clean && !extractedThemes.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      extractedThemes.push(clean);
    }
  }
  if (extractedThemes.length === 0) {
    extractedThemes.push(MEMORY_CATEGORY_LABELS[shared[0]!.category]);
  }

  const topic = extractFallbackTopic(shared);
  const suggestions: MemoryGiftSuggestion[] = [];

  // A. Nostalgia Gift
  if (primaryRule) {
    const mem = pickBestMemoryForTheme(shared, primaryRule.keywords);
    suggestions.push({
      id: `${exchangeId}-mem-nostalgia-1`,
      category: 'NOSTALGIA',
      categoryLabel: GIFT_CATEGORY_LABELS.NOSTALGIA,
      giftName: primaryRule.nostalgia.giftName,
      description: primaryRule.nostalgia.description,
      whyThisGiftIsSpecial: buildSpecialStory(mem, primaryRule.nostalgia.giftName, primaryRule.label),
      matchedMemoryTitle: mem.title,
      matchedThemes: extractedThemes.slice(0, 3),
      estimatedPrice: computePriceWithinBudget(budgetLimit, 0.72),
      currency,
      personalizationIdeas: primaryRule.nostalgia.personalizationIdeas,
      visualMotif: primaryRule.visualMotif,
    });
  } else {
    const mem = shared[0]!;
    const giftName = `Personalized "${mem.title}" Memory Photo Frame`;
    suggestions.push({
      id: `${exchangeId}-mem-nostalgia-1`,
      category: 'NOSTALGIA',
      categoryLabel: GIFT_CATEGORY_LABELS.NOSTALGIA,
      giftName,
      description: `A warm wooden memory frame and archival photo print inspired by "${mem.title}".`,
      whyThisGiftIsSpecial: buildSpecialStory(mem, giftName, 'Nostalgic keepsakes'),
      matchedMemoryTitle: mem.title,
      matchedThemes: extractedThemes.slice(0, 3),
      estimatedPrice: computePriceWithinBudget(budgetLimit, 0.7),
      currency,
      personalizationIdeas: [
        `Engrave "${mem.title}" along the bottom frame edge`,
        'Include a handwritten holiday note tucked inside',
      ],
      visualMotif: 'scrapbook-frame',
    });
  }

  // B. Passion-Based Gift
  if (secondaryRule) {
    const mem = pickBestMemoryForTheme(shared, secondaryRule.keywords);
    suggestions.push({
      id: `${exchangeId}-mem-passion-1`,
      category: 'PASSION',
      categoryLabel: GIFT_CATEGORY_LABELS.PASSION,
      giftName: secondaryRule.passion.giftName,
      description: secondaryRule.passion.description,
      whyThisGiftIsSpecial: buildSpecialStory(mem, secondaryRule.passion.giftName, secondaryRule.label),
      matchedMemoryTitle: mem.title,
      matchedThemes: extractedThemes.slice(0, 3),
      estimatedPrice: computePriceWithinBudget(budgetLimit, 0.88),
      currency,
      personalizationIdeas: secondaryRule.passion.personalizationIdeas,
      visualMotif: secondaryRule.visualMotif,
    });
  } else {
    const mem = shared[0]!;
    const giftName = `Curated ${topic} Essentials Kit`;
    suggestions.push({
      id: `${exchangeId}-mem-passion-1`,
      category: 'PASSION',
      categoryLabel: GIFT_CATEGORY_LABELS.PASSION,
      giftName,
      description: `A thoughtfully assembled everyday gift kit tailored specifically to their interest in ${topic}.`,
      whyThisGiftIsSpecial: buildSpecialStory(mem, giftName, topic),
      matchedMemoryTitle: mem.title,
      matchedThemes: extractedThemes.slice(0, 3),
      estimatedPrice: computePriceWithinBudget(budgetLimit, 0.85),
      currency,
      personalizationIdeas: [
        `Include a custom card themed around ${topic}`,
        'Wrap in reusable festive ribbon',
      ],
      visualMotif: 'passion-compass',
    });
  }

  // C. Emotional Surprise Gift
  if (tertiaryRule) {
    const mem = pickBestMemoryForTheme(shared, tertiaryRule.keywords);
    suggestions.push({
      id: `${exchangeId}-mem-emotional-1`,
      category: 'EMOTIONAL_SURPRISE',
      categoryLabel: GIFT_CATEGORY_LABELS.EMOTIONAL_SURPRISE,
      giftName: tertiaryRule.emotional.giftName,
      description: tertiaryRule.emotional.description,
      whyThisGiftIsSpecial: buildSpecialStory(mem, tertiaryRule.emotional.giftName, tertiaryRule.label),
      matchedMemoryTitle: mem.title,
      matchedThemes: extractedThemes.slice(0, 3),
      estimatedPrice: computePriceWithinBudget(budgetLimit, 0.8),
      currency,
      personalizationIdeas: tertiaryRule.emotional.personalizationIdeas,
      visualMotif: tertiaryRule.visualMotif,
    });
  } else {
    const mem = shared[shared.length - 1]!;
    const giftName = `Custom Illustrated "${mem.title}" Keepsake Print`;
    suggestions.push({
      id: `${exchangeId}-mem-emotional-1`,
      category: 'EMOTIONAL_SURPRISE',
      categoryLabel: GIFT_CATEGORY_LABELS.EMOTIONAL_SURPRISE,
      giftName,
      description: `A bespoke handmade-style illustrated keepsake card and desk print honoring "${mem.title}".`,
      whyThisGiftIsSpecial: buildSpecialStory(mem, giftName, 'Emotional connection'),
      matchedMemoryTitle: mem.title,
      matchedThemes: extractedThemes.slice(0, 3),
      estimatedPrice: computePriceWithinBudget(budgetLimit, 0.78),
      currency,
      personalizationIdeas: [
        'Feature subtle artwork reflecting the exact details they shared',
        'Include a wax-sealed holiday card',
      ],
      visualMotif: 'emotional-heart',
    });
  }

  return {
    exchangeId,
    generatedAt: new Date().toISOString(),
    source: 'demo_rule_engine',
    modelLabel: 'Demo Memory Analyzer (Local Rule Engine)',
    analyzedMemoryCount: shared.length,
    extractedThemes: extractedThemes.slice(0, 6),
    budgetLimit,
    currency,
    approvedForSanta,
    suggestions,
  };
}

const aiSuggestionSchema = z.object({
  category: z.enum(['NOSTALGIA', 'PASSION', 'EMOTIONAL_SURPRISE']),
  giftName: z.string().min(2).max(120),
  description: z.string().min(5).max(400),
  whyThisGiftIsSpecial: z.string().min(10).max(600),
  matchedMemoryTitle: z.string().min(1).max(120),
  matchedThemes: z.array(z.string().min(1).max(50)).min(1).max(5),
  estimatedPrice: z.number().positive(),
  personalizationIdeas: z.array(z.string().min(2).max(200)).min(1).max(4),
  visualMotif: z.string().min(1).max(50).optional().default('scrapbook-frame'),
});

const aiBundleResponseSchema = z.object({
  extractedThemes: z.array(z.string().min(1).max(60)).min(1).max(8),
  suggestions: z.array(aiSuggestionSchema).min(3).max(9),
});

export async function generateMemorySuggestionsWithGemini(params: {
  exchangeId: string;
  exchangeBudget: number;
  currency: string;
  memories: MemoryRecord[];
  approvedForSanta?: boolean;
  apiKey?: string;
  model?: string;
}): Promise<MemorySuggestionBundle> {
  const {
    exchangeId,
    exchangeBudget,
    currency,
    memories,
    approvedForSanta = false,
    apiKey = process.env.GEMINI_API_KEY?.trim(),
    model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
  } = params;

  const shared = memories.filter((m) => m.shareForRecommendations);
  if (shared.length === 0) {
    throw new Error('Select at least one memory to share before generating gift suggestions.');
  }

  if (!apiKey) {
    return analyzeMemoriesInDemoMode({
      exchangeId,
      exchangeBudget,
      currency,
      memories: shared,
      approvedForSanta,
    });
  }

  const budgetLimit = resolveEffectiveBudget(exchangeBudget, shared);
  const sanitizedPayload = shared.map((m) => ({
    title: m.title,
    category: MEMORY_CATEGORY_LABELS[m.category],
    description: m.description,
    interests: m.interests,
  }));

  const prompt = [
    'You are an empathetic Secret Santa gift curator.',
    'Analyze ONLY the shared memories below. Do NOT invent memories, hobbies, or people the recipient never mentioned.',
    `Budget limit: ${budgetLimit} ${currency}. Every estimatedPrice MUST be <= ${budgetLimit}.`,
    'Return ONLY valid JSON matching: { "extractedThemes": string[], "suggestions": [ { "category": "NOSTALGIA" | "PASSION" | "EMOTIONAL_SURPRISE", "giftName": string, "description": string, "whyThisGiftIsSpecial": string, "matchedMemoryTitle": string, "matchedThemes": string[], "estimatedPrice": number, "personalizationIdeas": string[], "visualMotif": string } ] }.',
    'Include at least one suggestion in EACH of the three categories: NOSTALGIA, PASSION, EMOTIONAL_SURPRISE.',
    'Write a heartfelt, specific "whyThisGiftIsSpecial" story referencing the actual memory.',
    `Shared memories: ${JSON.stringify(sanitizedPayload)}`,
  ].join('\n');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.5,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Gemini HTTP ${res.status}`);
    }

    const envelope = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = envelope.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error('Empty Gemini response');

    const parsed = aiBundleResponseSchema.parse(JSON.parse(rawText));
    const hasAllThree =
      parsed.suggestions.some((s) => s.category === 'NOSTALGIA') &&
      parsed.suggestions.some((s) => s.category === 'PASSION') &&
      parsed.suggestions.some((s) => s.category === 'EMOTIONAL_SURPRISE');
    if (!hasAllThree) {
      throw new Error('AI response did not include all three gift categories');
    }

    return {
      exchangeId,
      generatedAt: new Date().toISOString(),
      source: 'gemini_ai',
      modelLabel: `Gemini (${model})`,
      analyzedMemoryCount: shared.length,
      extractedThemes: parsed.extractedThemes,
      budgetLimit,
      currency,
      approvedForSanta,
      suggestions: parsed.suggestions.map((s, idx) => ({
        id: `${exchangeId}-ai-${s.category.toLowerCase()}-${idx}`,
        category: s.category,
        categoryLabel: GIFT_CATEGORY_LABELS[s.category],
        giftName: s.giftName,
        description: s.description,
        whyThisGiftIsSpecial: s.whyThisGiftIsSpecial,
        matchedMemoryTitle: s.matchedMemoryTitle,
        matchedThemes: s.matchedThemes,
        estimatedPrice: Math.min(budgetLimit, Math.max(1, Math.round(s.estimatedPrice))),
        currency,
        personalizationIdeas: s.personalizationIdeas,
        visualMotif: s.visualMotif ?? 'scrapbook-frame',
      })),
    };
  } catch {
    // Graceful, transparent fallback labeled honestly as demo_rule_engine
    return analyzeMemoriesInDemoMode({
      exchangeId,
      exchangeBudget,
      currency,
      memories: shared,
      approvedForSanta,
    });
  } finally {
    clearTimeout(timer);
  }
}
