import { Gift, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { Button } from '../ui/button';

const STEPS = [
  {
    title: 'Welcome! I am Pip the Elf',
    body: 'Hover over any floating 3D gift in the village to see who is in the exchange — Santa will pause and wave!',
  },
  {
    title: 'Off-Limits Pairs & Zero-Leak Privacy',
    body: 'Set couples or siblings as off-limits before drawing. Even the organizer never sees who drew whom!',
  },
  {
    title: 'Customize Your View',
    body: 'Use the top bar to switch Day/Dusk, adjust snow intensity, mute jingles, or turn on Lite Mode anytime.',
  },
];

export function ElfTour() {
  const tourOpen = useAppStore((s) => s.tourOpen);
  const setTourOpen = useAppStore((s) => s.setTourOpen);
  const [idx, setIdx] = useState(0);

  if (!tourOpen) return null;
  const current = STEPS[idx]!;

  return (
    <aside
      aria-label="Elf helper guided tour"
      className="glass-panel fixed bottom-4 left-4 z-40 max-w-xs rounded-2xl border border-amber-300/40 p-4 shadow-2xl"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-amber-300">
          <Sparkles className="h-4 w-4" />
          <span className="font-display text-sm font-semibold">{current.title}</span>
        </div>
        <button
          type="button"
          aria-label="Close Elf tour"
          onClick={() => setTourOpen(false)}
          className="rounded p-1 text-slate-300 hover:bg-white/10"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-200">{current.body}</p>
      <div className="mt-3 flex items-center justify-between">
        <span className="flex items-center gap-1 text-[11px] text-slate-400">
          <Gift className="h-3 w-3" /> {idx + 1} / {STEPS.length}
        </span>
        <div className="flex gap-2">
          {idx < STEPS.length - 1 ? (
            <Button size="sm" variant="gold" onClick={() => setIdx(idx + 1)}>
              Next tip
            </Button>
          ) : (
            <Button size="sm" variant="gold" onClick={() => setTourOpen(false)}>
              Got it!
            </Button>
          )}
        </div>
      </div>
    </aside>
  );
}
