import { CheckCircle2, HelpCircle, Search, ShieldCheck, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  MysteryGuessRecord,
  MysteryParticipantCandidate,
} from '../../../amplify/functions/shared/types';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';

interface GuessChallengePanelProps {
  candidates: MysteryParticipantCandidate[];
  guesses: MysteryGuessRecord[];
  maxGuesses: number;
  remainingGuesses: number;
  solved: boolean;
  disabled: boolean;
  busy: boolean;
  feedbackMessage: string | null;
  onSubmitGuess: (guessedUserId: string) => Promise<void>;
}

export function GuessChallengePanel({
  candidates,
  guesses,
  maxGuesses,
  remainingGuesses,
  solved,
  disabled,
  busy,
  feedbackMessage,
  onSubmitGuess,
}: GuessChallengePanelProps) {
  const [search, setSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');

  const guessedIds = useMemo(() => new Set(guesses.map((g) => g.guessedUserId)), [guesses]);

  const availableCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates
      .filter((c) => !guessedIds.has(c.userId))
      .filter(
        (c) =>
          !q ||
          c.displayName.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q),
      );
  }, [candidates, guessedIds, search]);

  const canGuess = !disabled && !solved && remainingGuesses > 0 && availableCandidates.length > 0;
  const activeSelection = availableCandidates.some((c) => c.userId === selectedUserId)
    ? selectedUserId
    : (availableCandidates[0]?.userId ?? '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canGuess || !activeSelection) return;
    await onSubmitGuess(activeSelection);
    setSearch('');
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-[#F5C542]" />
            Three Guess Challenge
          </CardTitle>
          <Badge variant={solved ? 'green' : remainingGuesses > 0 ? 'gold' : 'red'}>
            {solved
              ? 'Mystery Solved!'
              : `${remainingGuesses} / ${maxGuesses} Guesses Left`}
          </Badge>
        </div>
        <CardDescription>
          Pick who you think is your Secret Santa. Every wrong guess unlocks your next available
          hint!
        </CardDescription>
      </CardHeader>

      {feedbackMessage && (
        <div
          className={`mb-4 rounded-xl border px-3.5 py-2.5 text-sm ${
            solved
              ? 'border-emerald-400/50 bg-emerald-950/50 text-emerald-200'
              : 'border-amber-300/40 bg-amber-950/40 text-amber-100'
          }`}
          role="status"
        >
          {feedbackMessage}
        </div>
      )}

      {!solved && remainingGuesses > 0 && !disabled && (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              aria-label="Search Secret Santa suspects"
              placeholder="Search suspects by name or city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <div>
            <label
              htmlFor="mystery-suspect-select"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Select Suspect ({availableCandidates.length} available)
            </label>
            <select
              id="mystery-suspect-select"
              aria-label="Select Secret Santa suspect"
              value={activeSelection}
              onChange={(e) => setSelectedUserId(e.target.value)}
              disabled={busy || availableCandidates.length === 0}
              className="h-10 w-full rounded-xl border border-white/15 bg-slate-950/80 px-3 text-sm text-white focus:border-[#F5C542] focus:outline-none"
            >
              {availableCandidates.length === 0 ? (
                <option value="">No matching suspects</option>
              ) : (
                availableCandidates.map((c) => (
                  <option key={c.userId} value={c.userId}>
                    {c.displayName} ({c.city})
                  </option>
                ))
              )}
            </select>
          </div>

          <Button
            type="submit"
            variant="gold"
            className="w-full"
            disabled={busy || !activeSelection}
          >
            {busy ? 'Checking with North Pole...' : 'Submit Guess'}
          </Button>
        </form>
      )}

      {!solved && remainingGuesses === 0 && (
        <div className="rounded-xl border border-rose-400/30 bg-rose-950/30 p-3.5 text-sm text-rose-200">
          All 3 guesses have been used. Keep checking the countdown — the dramatic 3D reveal
          unlocks automatically on the scheduled Reveal Date!
        </div>
      )}

      {guesses.length > 0 && (
        <div className="mt-5 border-t border-white/10 pt-4">
          <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-wider text-slate-400">
            <span>Investigation Log</span>
            <span className="flex items-center gap-1 text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" /> Server Validated
            </span>
          </div>
          <ul className="space-y-2 text-sm">
            {guesses.map((g, idx) => (
              <li
                key={g.id}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/50 px-3.5 py-2"
              >
                <div className="flex items-center gap-2">
                  {g.isCorrect ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <XCircle className="h-4 w-4 text-rose-400" />
                  )}
                  <span className="font-medium text-white">
                    Guess #{idx + 1}: {g.guessedDisplayName}
                  </span>
                </div>
                <Badge variant={g.isCorrect ? 'green' : 'red'}>
                  {g.isCorrect ? 'Correct' : 'Not Them'}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
