import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Gift, ShieldBan, Shuffle, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { checkFeasibility } from '../../../amplify/functions/shared/drawAlgorithm';
import type { ForbiddenPairInput } from '../../../amplify/functions/shared/types';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card } from '../ui/card';

const DEMO_PARTICIPANTS = [
  { id: 'demo-alex', name: 'Alex', color: '#B3202A' },
  { id: 'demo-priya', name: 'Priya', color: '#0F5132' },
  { id: 'demo-liam', name: 'Liam', color: '#F5C542' },
  { id: 'demo-maya', name: 'Maya', color: '#1D4ED8' },
  { id: 'demo-sam', name: 'Sam', color: '#9333EA' },
] as const;

interface SmartDrawDemoProps {
  onShufflingChange?: (shuffling: boolean) => void;
  onActivePairHighlight?: (pair: [string, string] | null) => void;
}

export function SmartDrawDemo({ onShufflingChange, onActivePairHighlight }: SmartDrawDemoProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pairs, setPairs] = useState<ForbiddenPairInput[]>([
    { userAId: 'demo-alex', userBId: 'demo-priya' },
  ]);
  const [shuffling, setShuffling] = useState(false);
  const [drawStatus, setDrawStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const nameMap = useMemo(
    () => new Map<string, string>(DEMO_PARTICIPANTS.map((p) => [p.id, p.name])),
    [],
  );

  const togglePair = (idA: string, idB: string) => {
    if (idA === idB) return;
    const [a, b] = [idA, idB].sort();
    const exists = pairs.some((p) => {
      const [pa, pb] = [p.userAId, p.userBId].sort();
      return pa === a && pb === b;
    });
    const next = exists
      ? pairs.filter((p) => {
          const [pa, pb] = [p.userAId, p.userBId].sort();
          return !(pa === a && pb === b);
        })
      : [...pairs, { userAId: a!, userBId: b! }];
    setPairs(next);
    setDrawStatus(null);
    onActivePairHighlight?.(
      next.length > 0
        ? [nameMap.get(next[0]!.userAId) ?? '', nameMap.get(next[0]!.userBId) ?? '']
        : null,
    );
  };

  const handleTryDraw = () => {
    setDrawStatus(null);
    setShuffling(true);
    onShufflingChange?.(true);

    const check = checkFeasibility(
      DEMO_PARTICIPANTS.map((p) => p.id),
      pairs,
      false,
    );

    window.setTimeout(() => {
      setShuffling(false);
      onShufflingChange?.(false);
      if (check.feasible) {
        // Purely cosmetic: never computes or exposes pairings
        setDrawStatus({
          ok: true,
          message: '✓ Valid draw found (pairings remain 100% secret)',
        });
      } else {
        setDrawStatus({
          ok: false,
          message: check.reason ?? 'Too many off-limits pairs to form a valid draw.',
        });
      }
    }, 650);
  };

  return (
    <section
      id="smart-draw"
      className="mx-auto flex min-h-[85vh] max-w-5xl items-center px-4 py-20"
    >
      <motion.div
        initial={{ opacity: 0, y: 26 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.55 }}
        className="w-full"
      >
        <Card className="mx-auto max-w-3xl">
          <Badge variant="gold" className="mb-3">
            The Hard Part, Solved
          </Badge>
          <h2 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Smart draws with off-limits pairs
          </h2>
          <p className="mt-2 text-sm text-slate-200 sm:text-base">
            Couples, siblings, or roommates shouldn&apos;t draw each other. Click any two names
            below to mark them <strong>&ldquo;can&apos;t draw each other&rdquo;</strong>, then test
            a draw — our graph solver verifies fairness without ever spoiling who got whom.
          </p>

          <div className="mt-6 flex flex-wrap gap-2.5">
            {DEMO_PARTICIPANTS.map((p) => {
              const isSelected = selectedId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    if (!selectedId) {
                      setSelectedId(p.id);
                    } else if (selectedId === p.id) {
                      setSelectedId(null);
                    } else {
                      togglePair(selectedId, p.id);
                      setSelectedId(null);
                    }
                  }}
                  aria-pressed={isSelected}
                  className={`flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-medium transition ${
                    isSelected
                      ? 'border-[#F5C542] bg-amber-400/20 text-amber-200 ring-2 ring-[#F5C542]/60'
                      : 'border-white/20 bg-white/5 text-white hover:bg-white/15'
                  }`}
                >
                  <Gift className="h-4 w-4" style={{ color: p.color }} aria-hidden="true" />
                  {p.name}
                </button>
              );
            })}
          </div>

          {pairs.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {pairs.map((pair, idx) => (
                <span
                  key={`${pair.userAId}-${pair.userBId}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-500/15 px-3 py-1 text-xs text-rose-100"
                >
                  <ShieldBan className="h-3.5 w-3.5 text-rose-300" aria-hidden="true" />
                  {nameMap.get(pair.userAId)} ↔ {nameMap.get(pair.userBId)} can&apos;t draw each
                  other
                  <button
                    type="button"
                    aria-label={`Remove constraint between ${nameMap.get(pair.userAId)} and ${nameMap.get(pair.userBId)}`}
                    onClick={() => togglePair(pair.userAId, pair.userBId)}
                    className="ml-1 text-rose-200 hover:text-white"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Button type="button" variant="gold" onClick={handleTryDraw} disabled={shuffling}>
              <Shuffle className={`h-4 w-4 ${shuffling ? 'animate-spin' : ''}`} />
              {shuffling ? 'Shuffling gifts...' : 'Try a draw'}
            </Button>

            {drawStatus && (
              <div
                role="status"
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium ${
                  drawStatus.ok
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                    : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                }`}
              >
                {drawStatus.ok ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-amber-300" />
                )}
                <span>{drawStatus.message}</span>
              </div>
            )}
          </div>
        </Card>
      </motion.div>
    </section>
  );
}
