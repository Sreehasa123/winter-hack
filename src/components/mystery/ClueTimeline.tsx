import { motion } from 'framer-motion';
import { Clock, Lock, Sparkles, Unlock } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MysteryClueItem } from '../../../amplify/functions/shared/types';
import { Badge } from '../ui/badge';
import { Card, CardDescription, CardHeader, CardTitle } from '../ui/card';

interface ClueTimelineProps {
  clues: MysteryClueItem[];
  newlyUnlockedOrder: number | null;
}

function formatRemaining(targetIso: string, nowMs: number): string {
  const diff = Math.max(0, Date.parse(targetIso) - nowMs);
  if (diff <= 0) return 'Unlocking now...';
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  const secs = Math.floor((diff % 60_000) / 1000);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  return `${hours}h ${mins}m ${secs}s`;
}

export function ClueTimeline({ clues, newlyUnlockedOrder }: ClueTimelineProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[#F5C542]" />
          Progressive Clue Timeline
        </CardTitle>
        <CardDescription>
          Clues unlock automatically over time — or immediately when an incorrect guess triggers a
          bonus hint.
        </CardDescription>
      </CardHeader>

      <div className="space-y-3">
        {clues.map((clue) => {
          const isNew = newlyUnlockedOrder === clue.order;
          return (
            <motion.div
              key={clue.id}
              initial={isNew ? { scale: 0.96, opacity: 0.4 } : false}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.35 }}
              className={`rounded-xl border p-4 transition ${
                clue.unlocked
                  ? isNew
                    ? 'border-[#F5C542] bg-amber-500/10 shadow-lg shadow-amber-500/10'
                    : 'border-emerald-400/35 bg-emerald-950/25'
                  : 'border-white/10 bg-slate-950/50'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {clue.unlocked ? (
                    <Unlock className="h-4 w-4 text-emerald-300" />
                  ) : (
                    <Lock className="h-4 w-4 text-slate-400" />
                  )}
                  <span className="font-display text-sm font-bold text-white">
                    Clue #{clue.order}: {clue.title}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {isNew && <Badge variant="gold">NEWLY UNLOCKED</Badge>}
                  {clue.unlocked ? (
                    <Badge variant="green">
                      {clue.unlockedReason === 'GUESS_BONUS' ? 'Bonus Hint' : 'Unlocked'}
                    </Badge>
                  ) : (
                    <Badge variant="muted">
                      <Clock className="h-3 w-3" /> {formatRemaining(clue.unlockAt, nowMs)}
                    </Badge>
                  )}
                </div>
              </div>

              {clue.unlocked && clue.text ? (
                <p className="mt-2.5 text-sm leading-relaxed text-amber-100">{clue.text}</p>
              ) : (
                <p className="mt-2 text-xs text-slate-400">
                  Scheduled unlock: {new Date(clue.unlockAt).toLocaleString()}
                </p>
              )}
            </motion.div>
          );
        })}
      </div>
    </Card>
  );
}
