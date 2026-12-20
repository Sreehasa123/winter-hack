import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { analyzeMemoriesInDemoMode } from '../amplify/functions/shared/memoryGiftEngine';
import { MemoryForm } from '../src/components/memories/MemoryForm';
import { MemoryGiftCard } from '../src/components/memories/MemoryGiftCard';
import { MemoryScrapbookCard } from '../src/components/memories/MemoryScrapbookCard';
import { mockEngine } from '../src/lib/mockEngine';

const EX_ID = 'demo-global-2026';

describe('Memory-Based Gift Suggestions', () => {
  beforeEach(() => {
    mockEngine.reset();
  });

  it('allows a participant to optionally add, edit, and delete memories', () => {
    mockEngine.switchDemoUser('user-priya');
    const initial = mockEngine.listMyMemories(EX_ID);
    expect(initial.memories).toHaveLength(0);

    const created = mockEngine.createMemory(EX_ID, {
      title: 'Childhood Guitar Sessions',
      description: 'Playing acoustic guitar on rainy evenings with my cousins.',
      category: 'CHILDHOOD',
      interests: ['music', 'guitar'],
      budgetPreference: 25,
      shareForRecommendations: true,
    });
    expect(created.title).toBe('Childhood Guitar Sessions');
    expect(mockEngine.listMyMemories(EX_ID).memories).toHaveLength(1);

    const updated = mockEngine.updateMemory(EX_ID, created.id, {
      title: 'Updated Guitar & Vinyl Nights',
      description: 'Listening to acoustic vinyl records and playing guitar.',
      category: 'MEDIA_GAMES',
      interests: ['music', 'vinyl'],
      budgetPreference: 30,
      shareForRecommendations: true,
    });
    expect(updated.title).toBe('Updated Guitar & Vinyl Nights');

    mockEngine.deleteMemory(EX_ID, created.id);
    expect(mockEngine.listMyMemories(EX_ID).memories).toHaveLength(0);
  });

  it('generates 3 gift categories matching actual memory content within budget and labels demo mode honestly', () => {
    mockEngine.switchDemoUser('user-liam');
    mockEngine.createMemory(EX_ID, {
      title: 'Co-Op Video Games With My Brother',
      description:
        'When I was a child, I loved playing video games with my brother. We used to spend hours playing together.',
      category: 'CHILDHOOD',
      interests: ['gaming', 'retro'],
      budgetPreference: 28,
      shareForRecommendations: true,
    });

    const bundle = mockEngine.generateMemoryGiftSuggestions(EX_ID);
    expect(bundle.source).toBe('demo_rule_engine');
    expect(bundle.modelLabel).toContain('Demo');
    expect(bundle.budgetLimit).toBe(28);
    expect(bundle.analyzedMemoryCount).toBe(1);

    const categories = bundle.suggestions.map((s) => s.category);
    expect(categories).toContain('NOSTALGIA');
    expect(categories).toContain('PASSION');
    expect(categories).toContain('EMOTIONAL_SURPRISE');

    for (const s of bundle.suggestions) {
      expect(s.estimatedPrice).toBeGreaterThan(0);
      expect(s.estimatedPrice).toBeLessThanOrEqual(28);
      expect(s.whyThisGiftIsSpecial).toContain('Co-Op Video Games With My Brother');
      expect(s.personalizationIdeas.length).toBeGreaterThan(0);
    }
  });

  it('only uses memories opted-in for recommendations and enforces strict privacy across users and organizer', () => {
    mockEngine.switchDemoUser('user-alex');
    mockEngine.runDraw(EX_ID, true);
    const pairings = mockEngine.getAllPairingsForAdmin(EX_ID);
    const liamSantaId = pairings.find((p) => p.receiverId === 'user-liam')!.giverId;

    // Liam creates one private-only memory and one shared memory
    mockEngine.switchDemoUser('user-liam');
    const privateMem = mockEngine.createMemory(EX_ID, {
      title: 'Secret Diary Entry',
      description: 'Private personal reflection that should never be analyzed.',
      category: 'HAPPY_THINGS',
      interests: ['journaling'],
      shareForRecommendations: false,
    });

    // Cannot generate from private-only memory alone
    expect(() => mockEngine.generateMemoryGiftSuggestions(EX_ID)).toThrow(
      /at least one memory to share/i,
    );

    mockEngine.createMemory(EX_ID, {
      title: 'Weekend Mountain Hiking',
      description: 'Loved hiking mountain trails and watching sunrises.',
      category: 'FAVOURITE_PLACES',
      interests: ['hiking', 'travel'],
      budgetPreference: 35,
      shareForRecommendations: true,
    });

    const bundle = mockEngine.generateMemoryGiftSuggestions(EX_ID);
    expect(bundle.analyzedMemoryCount).toBe(1);
    for (const s of bundle.suggestions) {
      expect(s.matchedMemoryTitle).not.toBe('Secret Diary Entry');
      expect(s.whyThisGiftIsSpecial).not.toContain('Secret Diary Entry');
    }

    // Even organizer Alex cannot read or delete Liam's private memories
    mockEngine.switchDemoUser('user-alex');
    const alexMemories = mockEngine.listMyMemories(EX_ID);
    expect(alexMemories.memories.some((m) => m.id === privateMem.id)).toBe(false);
    expect(() => mockEngine.deleteMemory(EX_ID, privateMem.id)).toThrow(/Memory not found/i);

    // When Liam disables Santa approval, Liam's Secret Santa sees available: false
    mockEngine.switchDemoUser('user-liam');
    mockEngine.setMemorySuggestionsApproval(EX_ID, false);

    mockEngine.switchDemoUser(liamSantaId);
    const hiddenSummary = mockEngine.getRecipientMemoryGiftSummary(EX_ID);
    expect(hiddenSummary.available).toBe(false);
    expect(hiddenSummary.suggestions).toHaveLength(0);

    // When Liam approves sharing, Secret Santa receives only gift suggestions (never raw private memories)
    mockEngine.switchDemoUser('user-liam');
    mockEngine.setMemorySuggestionsApproval(EX_ID, true);

    mockEngine.switchDemoUser(liamSantaId);
    const sharedSummary = mockEngine.getRecipientMemoryGiftSummary(EX_ID);
    expect(sharedSummary.available).toBe(true);
    expect(sharedSummary.suggestions.length).toBe(3);
  });

  it('renders MemoryForm, MemoryScrapbookCard, and MemoryGiftCard across all 3 categories', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onEdit = vi.fn();
    const onDelete = vi.fn();

    const bundle = analyzeMemoriesInDemoMode({
      exchangeId: EX_ID,
      exchangeBudget: 50,
      currency: 'USD',
      memories: [
        {
          id: 'm1',
          exchangeId: EX_ID,
          userId: 'u1',
          title: 'College Astronomy Club',
          description: 'Camping under clear night skies with friends and hot cocoa.',
          category: 'SCHOOL_COLLEGE',
          interests: ['hiking', 'coffee'],
          budgetPreference: 40,
          shareForRecommendations: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
    });

    render(
      <div>
        <MemoryForm
          currency="USD"
          defaultBudget={50}
          editingMemory={null}
          busy={false}
          onSave={onSave}
        />
        <MemoryScrapbookCard
          memory={{
            id: 'm1',
            exchangeId: EX_ID,
            userId: 'u1',
            title: 'College Astronomy Club',
            description: 'Camping under clear night skies with friends and hot cocoa.',
            category: 'SCHOOL_COLLEGE',
            interests: ['hiking'],
            budgetPreference: 40,
            shareForRecommendations: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }}
          currency="USD"
          index={0}
          onEdit={onEdit}
          onDelete={onDelete}
        />
        {bundle.suggestions.map((s, idx) => (
          <MemoryGiftCard key={s.id} suggestion={s} index={idx} />
        ))}
      </div>,
    );

    expect(screen.getByText(/Your Privacy:/i)).toBeInTheDocument();
    expect(screen.getByText('College Astronomy Club')).toBeInTheDocument();
    expect(screen.getByText('Nostalgia Gifts')).toBeInTheDocument();
    expect(screen.getByText('Passion-Based Gifts')).toBeInTheDocument();
    expect(screen.getByText('Emotional Surprise Gifts')).toBeInTheDocument();
    expect(screen.getAllByText(/Why This Gift Is Special/i)).toHaveLength(3);

    await user.type(screen.getByLabelText('Memory Title'), 'First Piano Recital');
    await user.type(
      screen.getByLabelText('Memory Story / Details'),
      'Practicing classical melodies with my sister.',
    );
    await user.click(screen.getByRole('button', { name: /Save Memory to Scrapbook/i }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
  });
});
