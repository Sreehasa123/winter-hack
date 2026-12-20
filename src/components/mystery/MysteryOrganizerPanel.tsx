import { RotateCcw, Save, Search, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MysteryAdminStats } from '../../../amplify/functions/shared/types';
import { api } from '../../lib/api';
import { useAppStore } from '../../store/useAppStore';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Dialog, DialogContent, DialogTrigger } from '../ui/dialog';
import { Input } from '../ui/input';
import { Switch } from '../ui/switch';

interface MysteryOrganizerPanelProps {
  exchangeId: string;
  onUpdated?: () => void;
}

function toDatetimeLocalValue(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocalValue(value: string, fallbackIso: string): string {
  if (!value) return fallbackIso;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallbackIso : parsed.toISOString();
}

export function MysteryOrganizerPanel({ exchangeId, onUpdated }: MysteryOrganizerPanelProps) {
  const addToast = useAppStore((s) => s.addToast);
  const [stats, setStats] = useState<MysteryAdminStats | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [clue1, setClue1] = useState('');
  const [clue2, setClue2] = useState('');
  const [clue3, setClue3] = useState('');
  const [clue4, setClue4] = useState('');
  const [revealAt, setRevealAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  const loadStats = async () => {
    try {
      const data = await api.getMysteryAdminStats(exchangeId);
      setStats(data);
      setEnabled(data.config.enabled);
      setClue1(toDatetimeLocalValue(data.config.clue1UnlockAt));
      setClue2(toDatetimeLocalValue(data.config.clue2UnlockAt));
      setClue3(toDatetimeLocalValue(data.config.clue3UnlockAt));
      setClue4(toDatetimeLocalValue(data.config.clue4UnlockAt));
      setRevealAt(toDatetimeLocalValue(data.config.revealAt));
    } catch {
      // Ignore stats error if organizer just changed
    }
  };

  useEffect(() => {
    if (exchangeId) void loadStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exchangeId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stats) return;
    setBusy(true);
    try {
      await api.updateMysteryConfig(exchangeId, {
        enabled,
        clue1UnlockAt: fromDatetimeLocalValue(clue1, stats.config.clue1UnlockAt),
        clue2UnlockAt: fromDatetimeLocalValue(clue2, stats.config.clue2UnlockAt),
        clue3UnlockAt: fromDatetimeLocalValue(clue3, stats.config.clue3UnlockAt),
        clue4UnlockAt: fromDatetimeLocalValue(clue4, stats.config.clue4UnlockAt),
        revealAt: fromDatetimeLocalValue(revealAt, stats.config.revealAt),
      });
      addToast({ title: 'Mystery Detective schedule saved', variant: 'success' });
      await loadStats();
      onUpdated?.();
    } catch (err) {
      addToast({
        title: 'Failed to update schedule',
        description: err instanceof Error ? err.message : 'Invalid schedule',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setBusy(true);
    setResetOpen(false);
    try {
      const res = await api.resetMysteryGame(exchangeId, true);
      addToast({
        title: 'Mystery Detective reset',
        description: `Cleared progress for ${res.clearedCases} participant case(s).`,
        variant: 'success',
      });
      await loadStats();
      onUpdated?.();
    } catch (err) {
      addToast({
        title: 'Reset failed',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  if (!stats) return null;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Search className="h-5 w-5 text-[#F5C542]" />
            Organizer Controls: Mystery Detective
          </CardTitle>
          <Badge variant={enabled ? 'green' : 'muted'}>
            {enabled ? 'Enabled' : 'Disabled'}
          </Badge>
        </div>
        <CardDescription>
          Configure progressive clue unlock times, final reveal date, and monitor detective stats
          without exposing assignments.
        </CardDescription>
      </CardHeader>

      {/* Aggregate Stats */}
      <div className="mb-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-slate-950/50 p-3 text-center">
          <div className="text-[11px] text-slate-400">Detectives Active</div>
          <div className="font-display text-lg font-bold text-white">
            {stats.participantsWithGuesses} / {stats.totalParticipants}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-slate-950/50 p-3 text-center">
          <div className="text-[11px] text-slate-400">Total Guesses</div>
          <div className="font-display text-lg font-bold text-amber-300">
            {stats.totalGuessesSubmitted}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-slate-950/50 p-3 text-center">
          <div className="text-[11px] text-slate-400">Cases Solved</div>
          <div className="font-display text-lg font-bold text-emerald-300">
            {stats.solvedCount}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-slate-950/50 p-3 text-center">
          <div className="text-[11px] text-slate-400">Out of Guesses</div>
          <div className="font-display text-lg font-bold text-rose-300">
            {stats.outOfGuessesCount}
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
          <div>
            <div className="text-sm font-medium text-white">Enable Mystery Detective</div>
            <div className="text-xs text-slate-400">
              Allow participants to unlock clues, submit 3 guesses, and trigger the 3D reveal.
            </div>
          </div>
          <Switch
            checked={enabled}
            onCheckedChange={setEnabled}
            ariaLabel="Enable Mystery Detective"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="clue1-unlock" className="mb-1 block text-xs text-slate-300">
              Clue #1 Unlock (Initial)
            </label>
            <Input
              id="clue1-unlock"
              type="datetime-local"
              value={clue1}
              onChange={(e) => setClue1(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="clue2-unlock" className="mb-1 block text-xs text-slate-300">
              Clue #2 Unlock (+2 Days Default)
            </label>
            <Input
              id="clue2-unlock"
              type="datetime-local"
              value={clue2}
              onChange={(e) => setClue2(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="clue3-unlock" className="mb-1 block text-xs text-slate-300">
              Clue #3 Unlock (+4 Days Default)
            </label>
            <Input
              id="clue3-unlock"
              type="datetime-local"
              value={clue3}
              onChange={(e) => setClue3(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="clue4-unlock" className="mb-1 block text-xs text-slate-300">
              Clue #4 Unlock (Eve Hint)
            </label>
            <Input
              id="clue4-unlock"
              type="datetime-local"
              value={clue4}
              onChange={(e) => setClue4(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label htmlFor="mystery-reveal-at" className="mb-1 block text-xs text-slate-300">
            Final 3D Reveal Unlock Date
          </label>
          <Input
            id="mystery-reveal-at"
            type="datetime-local"
            value={revealAt}
            onChange={(e) => setRevealAt(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Button type="submit" variant="secondary" size="sm" disabled={busy}>
            <Save className="h-4 w-4" /> Save Mystery Schedule
          </Button>

          <Dialog open={resetOpen} onOpenChange={setResetOpen}>
            <DialogTrigger asChild>
              <Button type="button" variant="ghost" size="sm" disabled={busy}>
                <RotateCcw className="h-4 w-4 text-rose-300" /> Reset Detective Game
              </Button>
            </DialogTrigger>
            <DialogContent
              title="Reset Mystery Detective?"
              description="This clears all participants' guesses and bonus-unlocked hints for this exchange while keeping Secret Santa pairings intact."
            >
              <div className="flex items-center justify-between gap-2 pt-2">
                <span className="flex items-center gap-1 text-xs text-emerald-300">
                  <ShieldCheck className="h-4 w-4" /> Pairings untouched
                </span>
                <div className="flex gap-2">
                  <Button type="button" variant="ghost" onClick={() => setResetOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="button" variant="primary" onClick={handleReset} disabled={busy}>
                    Confirm Reset
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </form>
    </Card>
  );
}
