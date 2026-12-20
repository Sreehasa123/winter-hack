import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Calendar,
  Lock,
  Search,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { MysteryParticipantState } from '../../amplify/functions/shared/types';
import { ClueTimeline } from '../components/mystery/ClueTimeline';
import { GuessChallengePanel } from '../components/mystery/GuessChallengePanel';
import { SceneCanvas } from '../components/three/SceneCanvas';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardDescription, CardTitle } from '../components/ui/card';
import { Skeleton } from '../components/ui/skeleton';
import { useCountdown } from '../hooks/useCountdown';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { api } from '../lib/api';
import { playUnwrap } from '../lib/sound';
import { formatDateShort } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';
import { MysteryRevealScene } from '../three/MysteryRevealScene';

export default function MysteryDetective() {
  const { exchangeId = '' } = useParams();
  const user = useAppStore((s) => s.user);
  const liteMode = useAppStore((s) => s.liteMode);
  const muted = useAppStore((s) => s.muted);
  const addToast = useAppStore((s) => s.addToast);
  const prefersReduced = useReducedMotion();

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<MysteryParticipantState | null>(null);
  const [revealPlaying, setRevealPlaying] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [newlyUnlockedOrder, setNewlyUnlockedOrder] = useState<number | null>(null);
  const unlockedCountRef = useRef<number | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.getMysteryState(exchangeId);
      setState(data);
      if (data.revealAuthorized && data.revealedSanta) {
        setRevealPlaying(true);
      }
      const currentUnlocked = data.clues.filter((c) => c.unlocked).length;
      if (
        unlockedCountRef.current !== null &&
        currentUnlocked > unlockedCountRef.current
      ) {
        const latest = data.clues.filter((c) => c.unlocked).pop();
        if (latest) {
          setNewlyUnlockedOrder(latest.order);
          addToast({
            title: `New Mystery Clue Unlocked! (#${latest.order})`,
            description: latest.title,
            variant: 'success',
          });
        }
      }
      unlockedCountRef.current = currentUnlocked;
    } catch (err) {
      addToast({
        title: 'Could not load Mystery Detective',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    unlockedCountRef.current = null;
    setRevealPlaying(false);
    setFeedbackMessage(null);
    setNewlyUnlockedOrder(null);
    if (exchangeId) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exchangeId, user?.userId]);

  const countdown = useCountdown(state?.exchangeDate ?? '');

  const handleRevealComplete = useCallback(() => {
    playUnwrap(muted);
    if (!prefersReduced && !liteMode) {
      try {
        void confetti({
          particleCount: 110,
          spread: 85,
          origin: { y: 0.5 },
          colors: ['#B3202A', '#0F5132', '#F5C542', '#F8FAFC'],
        });
      } catch {
        // Ignore confetti failures in headless test environments
      }
    }
  }, [liteMode, muted, prefersReduced]);

  const handleSubmitGuess = async (guessedUserId: string) => {
    setBusy(true);
    try {
      const res = await api.submitMysteryGuess(exchangeId, guessedUserId);
      setState(res.state);
      setFeedbackMessage(res.guessResult.message);
      unlockedCountRef.current = res.state.clues.filter((c) => c.unlocked).length;

      if (res.guessResult.isCorrect) {
        addToast({
          title: 'Secret Santa Identified!',
          description: 'Opening your magical 3D Mystery Reveal...',
          variant: 'success',
        });
        setRevealPlaying(true);
      } else {
        if (res.guessResult.newlyUnlockedClueOrder) {
          setNewlyUnlockedOrder(res.guessResult.newlyUnlockedClueOrder);
        }
        addToast({
          title: 'Not quite!',
          description: res.guessResult.message,
          variant: 'default',
        });
      }
    } catch (err) {
      addToast({
        title: 'Guess could not be submitted',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-65px)] py-8">
      <SceneCanvas />

      <main className="mx-auto max-w-6xl space-y-6 px-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/dashboard">
            <Button variant="ghost">
              <ArrowLeft className="h-4 w-4" /> Back to Dashboard
            </Button>
          </Link>
          <div className="flex flex-wrap gap-2">
            <Link to={`/exchange/${exchangeId}/draw`}>
              <Button size="sm" variant="outline">
                My Giftee Match
              </Button>
            </Link>
            <Link to={`/exchange/${exchangeId}/admin`}>
              <Button size="sm" variant="ghost">
                Group Village
              </Button>
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-80" />
            <Skeleton className="h-64" />
          </div>
        ) : !state ? (
          <Card className="text-center">
            <CardTitle>Mystery Detective Unavailable</CardTitle>
            <CardDescription className="mt-2">
              Unable to load this exchange&apos;s detective case file.
            </CardDescription>
          </Card>
        ) : !state.enabled ? (
          <Card className="text-center">
            <CardTitle>Mystery Detective Paused</CardTitle>
            <CardDescription className="mt-2">
              The organizer has currently disabled Mystery Identity Detective for{' '}
              {state.exchangeName}.
            </CardDescription>
          </Card>
        ) : !state.drawCompleted ? (
          <Card className="text-center">
            <CardTitle>Waiting for Secret Santa Draw</CardTitle>
            <CardDescription className="mt-2">
              Once the organizer runs the Secret Santa draw for {state.exchangeName}, your first
              anonymous clue will unlock automatically!
            </CardDescription>
          </Card>
        ) : (
          <>
            {/* Detective Case Header & Countdown */}
            <Card className="border-amber-300/35">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="gold">
                      <Search className="h-3.5 w-3.5" /> Mystery Identity Detective
                    </Badge>
                    <Badge variant={state.revealAuthorized ? 'green' : 'muted'}>
                      {state.status === 'SOLVED'
                        ? 'Case Cracked!'
                        : state.status === 'REVEALED'
                          ? 'Final Reveal Unlocked'
                          : state.status === 'OUT_OF_GUESSES'
                            ? '0 Guesses Left'
                            : 'Active Investigation'}
                    </Badge>
                  </div>
                  <h1 className="mt-2 font-display text-3xl font-bold text-white">
                    Who Is Your Secret Santa?
                  </h1>
                  <p className="mt-1 text-sm text-slate-300">
                    {state.exchangeName} • Draw v{state.drawVersion} • Guess who is buying a gift{' '}
                    <span className="font-semibold text-amber-300">for you</span> (different from
                    who you are gifting to on My Giftee Match).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="rounded-xl border border-white/15 bg-slate-950/60 px-4 py-2.5 text-center">
                    <div className="flex items-center justify-center gap-1 text-[11px] uppercase tracking-wider text-amber-300">
                      <Calendar className="h-3.5 w-3.5" /> Exchange Countdown
                    </div>
                    <div className="mt-0.5 font-display text-lg font-bold text-white">
                      {countdown.isPast
                        ? 'Christmas Exchange Day!'
                        : `${countdown.days}d ${countdown.hours}h ${countdown.minutes}m`}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {formatDateShort(state.exchangeDate)}
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/15 bg-slate-950/60 px-4 py-2.5 text-center">
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">
                      Remaining Guesses
                    </div>
                    <div className="mt-0.5 font-display text-2xl font-bold text-[#F5C542]">
                      {state.remainingGuesses} / {state.maxGuesses}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {state.clues.filter((c) => c.unlocked).length} of {state.clues.length} clues
                      unlocked
                    </div>
                  </div>
                </div>
              </div>
            </Card>

            {/* Dramatic 3D Mystery Box & Reveal Stage */}
            <div className="space-y-3">
              <MysteryRevealScene
                revealAuthorized={state.revealAuthorized}
                revealPlaying={revealPlaying}
                revealedSanta={state.revealedSanta}
                liteMode={liteMode}
                reducedMotion={prefersReduced}
                onRevealComplete={handleRevealComplete}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3">
                <div className="text-xs text-slate-300">
                  {state.revealAuthorized && state.revealedSanta ? (
                    <span className="flex items-center gap-1.5 text-emerald-300">
                      <Sparkles className="h-4 w-4" />
                      {`Secret Santa Revealed: ${state.revealedSanta.displayName} (${state.revealedSanta.city}).`}
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 text-slate-300">
                      <Lock className="h-4 w-4 text-amber-300" />
                      Mystery Sealed: Guess your Secret Santa correctly to reveal the answer.
                    </span>
                  )}
                </div>

                {state.revealAuthorized && state.revealedSanta ? (
                  <Badge variant="green">
                    <Sparkles className="h-3.5 w-3.5" /> Secret Santa: {state.revealedSanta.displayName}
                  </Badge>
                ) : (
                  <Badge variant="muted">
                    <Lock className="h-3.5 w-3.5" /> Answer Locked Until Guessed
                  </Badge>
                )}
              </div>
            </div>

            {/* Clue Timeline + 3-Guess Challenge */}
            <div className="grid gap-6 lg:grid-cols-2">
              <ClueTimeline clues={state.clues} newlyUnlockedOrder={newlyUnlockedOrder} />

              <GuessChallengePanel
                candidates={state.candidates}
                guesses={state.guesses}
                maxGuesses={state.maxGuesses}
                remainingGuesses={state.remainingGuesses}
                solved={state.solved}
                disabled={state.status !== 'ACTIVE'}
                busy={busy}
                feedbackMessage={feedbackMessage}
                onSubmitGuess={handleSubmitGuess}
              />
            </div>
          </>
        )}
      </main>
    </div>
  );
}
