import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { generateAnonymousClues } from '../amplify/functions/shared/mysteryDetective';
import type { ParticipantRecord } from '../amplify/functions/shared/types';
import { ClueTimeline } from '../src/components/mystery/ClueTimeline';
import { GuessChallengePanel } from '../src/components/mystery/GuessChallengePanel';
import { mockEngine } from '../src/lib/mockEngine';
import { MysteryRevealScene } from '../src/three/MysteryRevealScene';

const EX_ID = 'demo-global-2026';

describe('Mystery Identity Detective', () => {
  beforeEach(() => {
    mockEngine.reset();
    mockEngine.switchDemoUser('user-alex');
    mockEngine.runDraw(EX_ID, true);
  });

  it('gives participant their first clue immediately and never exposes Santa name or locked clue text', () => {
    mockEngine.switchDemoUser('user-priya');
    const now = Date.now();
    const state = mockEngine.getMysteryState(EX_ID, now);

    expect(state.drawCompleted).toBe(true);
    expect(state.enabled).toBe(true);
    expect(state.maxGuesses).toBe(3);
    expect(state.remainingGuesses).toBe(3);
    expect(state.revealAuthorized).toBe(false);
    expect(state.revealedSanta).toBeUndefined();

    // Clue 1 unlocked immediately, clues 2..4 locked with no leaked text
    expect(state.clues).toHaveLength(4);
    expect(state.clues[0]!.unlocked).toBe(true);
    expect(state.clues[0]!.text).toBeTruthy();
    expect(state.clues[1]!.unlocked).toBe(false);
    expect(state.clues[1]!.text).toBeUndefined();
    expect(state.clues[2]!.unlocked).toBe(false);
    expect(state.clues[2]!.text).toBeUndefined();

    // Clues never expose the actual Santa name
    const actualSantaId = mockEngine.getAllPairingsForAdmin
      ? (() => {
          mockEngine.switchDemoUser('user-alex');
          const pair = mockEngine
            .getAllPairingsForAdmin(EX_ID)
            .find((p) => p.receiverId === 'user-priya');
          mockEngine.switchDemoUser('user-priya');
          return pair?.giverName ?? '';
        })()
      : '';
    expect(actualSantaId).not.toBe('');
    expect(state.clues[0]!.text!.toLowerCase()).not.toContain(actualSantaId.toLowerCase());
  });

  it('unlocks second and third clues at the organizer-configured times', () => {
    const base = Date.UTC(2026, 11, 20, 12, 0, 0);
    const clue2 = new Date(base + 2 * 86_400_000).toISOString();
    const clue3 = new Date(base + 4 * 86_400_000).toISOString();
    const clue4 = new Date(base + 5 * 86_400_000).toISOString();
    const reveal = new Date(base + 6 * 86_400_000).toISOString();

    mockEngine.switchDemoUser('user-alex');
    mockEngine.updateMysteryConfig(EX_ID, {
      enabled: true,
      clue1UnlockAt: new Date(base).toISOString(),
      clue2UnlockAt: clue2,
      clue3UnlockAt: clue3,
      clue4UnlockAt: clue4,
      revealAt: reveal,
    });

    mockEngine.switchDemoUser('user-priya');
    const atDay1 = mockEngine.getMysteryState(EX_ID, base + 1 * 86_400_000);
    expect(atDay1.clues.filter((c) => c.unlocked).map((c) => c.order)).toEqual([1]);

    const atDay2 = mockEngine.getMysteryState(EX_ID, base + 2 * 86_400_000);
    expect(atDay2.clues.filter((c) => c.unlocked).map((c) => c.order)).toEqual([1, 2]);

    const atDay4 = mockEngine.getMysteryState(EX_ID, base + 4 * 86_400_000);
    expect(atDay4.clues.filter((c) => c.unlocked).map((c) => c.order)).toEqual([1, 2, 3]);

    const atReveal = mockEngine.getMysteryState(EX_ID, base + 6 * 86_400_000);
    expect(atReveal.revealAuthorized).toBe(true);
    expect(atReveal.revealedSanta).toBeDefined();
  });

  it('handles incorrect guesses, unlocks next hint, prevents duplicates, and blocks > 3 guesses', () => {
    mockEngine.switchDemoUser('user-alex');
    const actualSantaId = mockEngine
      .getAllPairingsForAdmin(EX_ID)
      .find((p) => p.receiverId === 'user-priya')!.giverId;

    mockEngine.switchDemoUser('user-priya');
    const state = mockEngine.getMysteryState(EX_ID);
    const wrongCandidates = state.candidates
      .filter((c) => c.userId !== actualSantaId)
      .map((c) => c.userId);
    expect(wrongCandidates.length).toBeGreaterThanOrEqual(3);

    // Guess #1 (wrong) -> unlocks clue 2
    const res1 = mockEngine.submitMysteryGuess(EX_ID, wrongCandidates[0]!);
    expect(res1.guessResult.isCorrect).toBe(false);
    expect(res1.guessResult.newlyUnlockedClueOrder).toBe(2);
    expect(res1.state.remainingGuesses).toBe(2);
    expect(res1.state.clues[1]!.unlocked).toBe(true);

    // Duplicate guess rejected
    expect(() => mockEngine.submitMysteryGuess(EX_ID, wrongCandidates[0]!)).toThrow(
      /already guessed/i,
    );

    // Guess #2 and #3 (wrong)
    const res2 = mockEngine.submitMysteryGuess(EX_ID, wrongCandidates[1]!);
    expect(res2.guessResult.newlyUnlockedClueOrder).toBe(3);
    expect(res2.state.remainingGuesses).toBe(1);

    const res3 = mockEngine.submitMysteryGuess(EX_ID, wrongCandidates[2]!);
    expect(res3.state.remainingGuesses).toBe(0);
    expect(res3.state.status).toBe('OUT_OF_GUESSES');
    expect(res3.state.revealAuthorized).toBe(false);

    // 4th guess exceeds limit and is rejected
    expect(() => mockEngine.submitMysteryGuess(EX_ID, actualSantaId)).toThrow(
      /No guesses remaining/i,
    );
  });

  it('authorizes reveal when participant submits the correct guess', () => {
    mockEngine.switchDemoUser('user-alex');
    const actualSanta = mockEngine
      .getAllPairingsForAdmin(EX_ID)
      .find((p) => p.receiverId === 'user-liam')!;

    mockEngine.switchDemoUser('user-liam');
    const res = mockEngine.submitMysteryGuess(EX_ID, actualSanta.giverId);

    expect(res.guessResult.isCorrect).toBe(true);
    expect(res.state.solved).toBe(true);
    expect(res.state.status).toBe('SOLVED');
    expect(res.state.revealAuthorized).toBe(true);
    expect(res.state.revealedSanta?.userId).toBe(actualSanta.giverId);
    expect(res.state.revealedSanta?.displayName).toBe(actualSanta.giverName);

    // Giftee identity is also revealed only after Mystery Detective is solved
    const unlockedAssignment = mockEngine.getMyAssignment(EX_ID);
    expect(unlockedAssignment.recipient.displayName).not.toBe('Secret Giftee (Locked)');
  });

  it('hides giftee name until Mystery Detective is solved by guessing', () => {
    mockEngine.switchDemoUser('user-priya');
    const beforeSolve = mockEngine.getMyAssignment(EX_ID);
    expect(beforeSolve.recipient.userId).toBe('locked');
    expect(beforeSolve.recipient.displayName).toBe('Secret Giftee (Locked)');
  });

  it('prevents non-organizers from accessing organizer controls and keeps per-user mysteries isolated', () => {
    mockEngine.switchDemoUser('user-priya');
    const priyaMystery = mockEngine.getMysteryState(EX_ID);

    // Self-guess rejected
    expect(() => mockEngine.submitMysteryGuess(EX_ID, 'user-priya')).toThrow(
      /cannot guess yourself/i,
    );

    // Ordinary participant cannot access organizer stats, schedule updates, or reset
    expect(() => mockEngine.getMysteryAdminStats(EX_ID)).toThrow(/Organizer only/i);
    expect(() =>
      mockEngine.updateMysteryConfig(EX_ID, {
        enabled: false,
        clue1UnlockAt: priyaMystery.clues[0]!.unlockAt,
        clue2UnlockAt: priyaMystery.clues[1]!.unlockAt,
        clue3UnlockAt: priyaMystery.clues[2]!.unlockAt,
        clue4UnlockAt: priyaMystery.clues[3]!.unlockAt,
        revealAt: priyaMystery.revealAt,
      }),
    ).toThrow(/Organizer only/i);
    expect(() => mockEngine.resetMysteryGame(EX_ID, true)).toThrow(/Organizer only/i);

    // Organizer reset requires explicit confirmation and clears participant guesses
    mockEngine.switchDemoUser('user-priya');
    const wrongId = priyaMystery.candidates[0]!.userId;
    mockEngine.submitMysteryGuess(EX_ID, wrongId);

    mockEngine.switchDemoUser('user-alex');
    expect(() => mockEngine.resetMysteryGame(EX_ID, false)).toThrow(/confirmation/i);
    const statsBefore = mockEngine.getMysteryAdminStats(EX_ID);
    expect(statsBefore.totalGuessesSubmitted).toBe(1);

    mockEngine.resetMysteryGame(EX_ID, true);
    const statsAfter = mockEngine.getMysteryAdminStats(EX_ID);
    expect(statsAfter.totalGuessesSubmitted).toBe(0);
  });

  it('sanitizes Santa name from generated clues', () => {
    const santa: ParticipantRecord = {
      id: 'ex#s1',
      exchangeId: 'ex',
      userId: 's1',
      displayName: 'Priya Nair',
      email: 'priya@northpole.dev',
      city: 'Mumbai',
      status: 'ACTIVE',
      wishlistReady: true,
      letterWritten: false,
      ribbonColor: '#0F5132',
      joinedAt: new Date().toISOString(),
    };
    const recipient: ParticipantRecord = {
      ...santa,
      id: 'ex#r1',
      userId: 'r1',
      displayName: 'Liam Chen',
      city: 'London',
    };
    const clues = generateAnonymousClues(
      santa,
      recipient,
      {
        items: [{ id: '1', title: 'Matcha set for Priya', note: 'Priya loves tea' }],
        sizesAndAllergies: 'Tea lover',
      },
      {
        enabled: true,
        clue1UnlockAt: new Date().toISOString(),
        clue2UnlockAt: new Date().toISOString(),
        clue3UnlockAt: new Date().toISOString(),
        clue4UnlockAt: new Date().toISOString(),
        revealAt: new Date().toISOString(),
        maxGuesses: 3,
        updatedAt: new Date().toISOString(),
      },
    );
    for (const c of clues) {
      expect(c.text.toLowerCase()).not.toContain('priya');
      expect(c.text.toLowerCase()).not.toContain('nair');
    }
  });

  it('renders ClueTimeline, GuessChallengePanel, and MysteryRevealScene reveal animation cleanly', async () => {
    const user = userEvent.setup();
    const onSubmitGuess = vi.fn().mockResolvedValue(undefined);
    const onRevealComplete = vi.fn();

    mockEngine.switchDemoUser('user-priya');
    const state = mockEngine.getMysteryState(EX_ID);

    render(
      <div>
        <ClueTimeline clues={state.clues} newlyUnlockedOrder={1} />
        <GuessChallengePanel
          candidates={state.candidates}
          guesses={[]}
          maxGuesses={3}
          remainingGuesses={3}
          solved={false}
          disabled={false}
          busy={false}
          feedbackMessage={null}
          onSubmitGuess={onSubmitGuess}
        />
        <MysteryRevealScene
          revealAuthorized
          revealPlaying
          revealedSanta={{
            userId: 'user-alex',
            displayName: 'Alex Rivera',
            city: 'Seattle',
            ribbonColor: '#B3202A',
          }}
          liteMode
          reducedMotion
          onRevealComplete={onRevealComplete}
        />
      </div>,
    );

    expect(screen.getByText(/Progressive Clue Timeline/i)).toBeInTheDocument();
    expect(screen.getByText(/NEWLY UNLOCKED/i)).toBeInTheDocument();
    expect(screen.getByText(/Your Secret Santa Is\.\.\./i)).toBeInTheDocument();
    expect(screen.getByText('Alex Rivera')).toBeInTheDocument();
    await waitFor(() => expect(onRevealComplete).toHaveBeenCalledTimes(1));

    await user.type(screen.getByLabelText('Search Secret Santa suspects'), 'Alex');
    await user.click(screen.getByRole('button', { name: 'Submit Guess' }));
    await waitFor(() => expect(onSubmitGuess).toHaveBeenCalledWith('user-alex'));
  });
});
