import { z } from 'zod';
import type {
  MemoryAlbumSection,
  MemoryAlbumStory,
  MemoryTimelinePhase,
  MemoryWallPost,
  MemoryWallPostType,
} from './types';

export const WALL_POST_TYPE_LABELS: Record<MemoryWallPostType, string> = {
  GIFT_PHOTO: 'Gift Photos',
  THANK_YOU_NOTE: 'Thank-You Notes',
  EVENT_MEMORY: 'Event Moments',
  GROUP_PICTURE: 'Group Pictures',
};

export const WALL_PHASE_LABELS: Record<MemoryTimelinePhase, string> = {
  CHRISTMAS_EVE: 'Christmas Eve – Gift Exchange Preparation',
  CHRISTMAS_CELEBRATION: 'Christmas Celebration – Secret Santa Gift Opening',
  SPECIAL_MOMENTS: 'Special Moments – Group Photographs & Highlights',
  AFTER_CELEBRATION: 'After the Celebration – Thank-You Messages',
};

const PHASE_ORDER: MemoryTimelinePhase[] = [
  'CHRISTMAS_EVE',
  'CHRISTMAS_CELEBRATION',
  'SPECIAL_MOMENTS',
  'AFTER_CELEBRATION',
];

function formatShortDate(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  return new Date(ms).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function countTotalReactions(post: MemoryWallPost): number {
  return (
    (post.reactions.LOVE?.length ?? 0) +
    (post.reactions.CHRISTMAS?.length ?? 0) +
    (post.reactions.FUNNY?.length ?? 0) +
    (post.reactions.MAGICAL?.length ?? 0)
  );
}

export function generateAlbumStoryInDemoMode(params: {
  exchangeId: string;
  exchangeName: string;
  posts: MemoryWallPost[];
}): MemoryAlbumStory {
  const { exchangeId, exchangeName, posts } = params;
  const eligible = posts
    .filter((p) => p.includeInAlbum && !p.moderatedHidden)
    .sort((a, b) => Date.parse(a.eventDate) - Date.parse(b.eventDate));

  if (eligible.length === 0) {
    throw new Error('No permitted memories are available to create the Christmas story album.');
  }

  const sections: MemoryAlbumSection[] = [];
  for (const phase of PHASE_ORDER) {
    const phasePosts = eligible.filter((p) => p.timelinePhase === phase);
    if (phasePosts.length === 0) continue;

    const firstDate = formatShortDate(phasePosts[0]!.eventDate);
    const lastDate = formatShortDate(phasePosts[phasePosts.length - 1]!.eventDate);
    const dateRange = firstDate === lastDate ? firstDate : `${firstDate} – ${lastDate}`;

    const highlights = phasePosts.map((p) => {
      const kind = WALL_POST_TYPE_LABELS[p.type].toLowerCase();
      return `${p.authorName} shared "${p.title}" (${kind}): "${p.caption}"`;
    });

    const totalReacts = phasePosts.reduce((sum, p) => sum + countTotalReactions(p), 0);
    const totalComments = phasePosts.reduce((sum, p) => sum + p.comments.length, 0);

    const narrative = [
      `Across ${phasePosts.length} cherished upload${phasePosts.length === 1 ? '' : 's'}, ${highlights.join(' • ')}.`,
      totalReacts > 0 || totalComments > 0
        ? `Friends celebrated these moments with ${totalReacts} festive reaction${totalReacts === 1 ? '' : 's'} and ${totalComments} heartfelt comment${totalComments === 1 ? '' : 's'}.`
        : '',
    ]
      .filter(Boolean)
      .join(' ');

    sections.push({
      phaseTitle: WALL_PHASE_LABELS[phase],
      dateRange,
      narrative,
      highlightPostIds: phasePosts.map((p) => p.id),
    });
  }

  const uniqueAuthors = Array.from(new Set(eligible.map((p) => p.authorName)));
  const giftCount = eligible.filter((p) => p.type === 'GIFT_PHOTO').length;
  const noteCount = eligible.filter((p) => p.type === 'THANK_YOU_NOTE').length;
  const groupCount = eligible.filter((p) => p.type === 'GROUP_PICTURE').length;
  const eventCount = eligible.filter((p) => p.type === 'EVENT_MEMORY').length;

  const summaryParts: string[] = [];
  if (giftCount > 0) summaryParts.push(`${giftCount} gift photo${giftCount === 1 ? '' : 's'}`);
  if (noteCount > 0) summaryParts.push(`${noteCount} thank-you note${noteCount === 1 ? '' : 's'}`);
  if (eventCount > 0) summaryParts.push(`${eventCount} event moment${eventCount === 1 ? '' : 's'}`);
  if (groupCount > 0) summaryParts.push(`${groupCount} group picture${groupCount === 1 ? '' : 's'}`);

  const summary = `${uniqueAuthors.join(', ')} came together in "${exchangeName}" to preserve ${eligible.length} shared memories (${summaryParts.join(', ')}), weaving together gratitude, surprises, and holiday friendship.`;

  return {
    exchangeId,
    title: `Our ${exchangeName} Christmas – A Celebration of Gifts, Surprises & Friendship`,
    generatedAt: new Date().toISOString(),
    source: 'demo_rule_engine',
    modelLabel: 'Demo Album Storyteller (Local Rule Engine)',
    summary,
    totalMemoriesIncluded: eligible.length,
    sections,
  };
}

const aiAlbumSchema = z.object({
  title: z.string().min(4).max(160),
  summary: z.string().min(10).max(800),
  sections: z
    .array(
      z.object({
        phaseTitle: z.string().min(2).max(140),
        dateRange: z.string().min(2).max(80),
        narrative: z.string().min(10).max(900),
        highlightPostIds: z.array(z.string().min(1)).min(1),
      }),
    )
    .min(1),
});

export async function generateAlbumStoryWithGemini(params: {
  exchangeId: string;
  exchangeName: string;
  posts: MemoryWallPost[];
  apiKey?: string;
  model?: string;
}): Promise<MemoryAlbumStory> {
  const {
    exchangeId,
    exchangeName,
    posts,
    apiKey = process.env.GEMINI_API_KEY?.trim(),
    model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
  } = params;

  const eligible = posts
    .filter((p) => p.includeInAlbum && !p.moderatedHidden)
    .sort((a, b) => Date.parse(a.eventDate) - Date.parse(b.eventDate));

  if (eligible.length === 0) {
    throw new Error('No permitted memories are available to create the Christmas story album.');
  }

  if (!apiKey) {
    return generateAlbumStoryInDemoMode({ exchangeId, exchangeName, posts: eligible });
  }

  const factualInput = eligible.map((p) => ({
    id: p.id,
    authorName: p.authorName,
    type: WALL_POST_TYPE_LABELS[p.type],
    title: p.title,
    caption: p.caption,
    eventDate: p.eventDate,
    timelinePhase: WALL_PHASE_LABELS[p.timelinePhase],
    connectedSantaName: p.connectedSantaName,
  }));

  const prompt = [
    'You are creating a warm digital Christmas scrapbook story from REAL uploaded Secret Santa event memories.',
    'STRICT RULE: Do NOT invent any events, gifts, dates, or participant names that are not in the JSON below.',
    `Exchange Name: ${exchangeName}`,
    'Return ONLY valid JSON: { "title": string, "summary": string, "sections": [ { "phaseTitle": string, "dateRange": string, "narrative": string, "highlightPostIds": string[] } ] }',
    `Uploaded memories: ${JSON.stringify(factualInput)}`,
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
          temperature: 0.4,
          responseMimeType: 'application/json',
        },
      }),
    });
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);

    const envelope = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = envelope.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error('Empty Gemini response');

    const parsed = aiAlbumSchema.parse(JSON.parse(rawText));
    return {
      exchangeId,
      title: parsed.title,
      generatedAt: new Date().toISOString(),
      source: 'gemini_ai',
      modelLabel: `Gemini (${model})`,
      summary: parsed.summary,
      totalMemoriesIncluded: eligible.length,
      sections: parsed.sections,
    };
  } catch {
    return generateAlbumStoryInDemoMode({ exchangeId, exchangeName, posts: eligible });
  } finally {
    clearTimeout(timer);
  }
}
