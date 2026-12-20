import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Gift,
  Link2,
  ShieldBan,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useInRouterContext } from 'react-router-dom';
import { z } from 'zod';
import { checkFeasibility } from '../../../amplify/functions/shared/drawAlgorithm';
import type { ExchangeRecord, ForbiddenPairInput } from '../../../amplify/functions/shared/types';
import { api } from '../../lib/api';
import { useAppStore } from '../../store/useAppStore';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Switch } from '../ui/switch';

const wizardSchema = z.object({
  name: z.string().trim().min(2, 'Exchange name must be at least 2 characters').max(80),
  displayName: z.string().trim().min(2, 'Your name is required').max(60),
  city: z.string().trim().min(2, 'Your city is required').max(60),
  exchangeDate: z.string().min(1, 'Please pick an exchange date'),
  budgetAmount: z.coerce.number().positive('Budget must be greater than 0').max(100000),
  currency: z.enum(['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD']),
  singleCycleMode: z.boolean().default(true),
  letterSignaturePolicy: z
    .enum(['GIVER_CHOICE', 'ALWAYS_ANONYMOUS', 'ALWAYS_REVEAL'])
    .default('GIVER_CHOICE'),
});

type WizardValues = z.infer<typeof wizardSchema>;

export function VisualPairPicker({
  participants,
  pairs,
  onChange,
  singleCycleMode,
}: {
  participants: { userId: string; displayName: string; ribbonColor?: string }[];
  pairs: ForbiddenPairInput[];
  onChange: (next: ForbiddenPairInput[]) => void;
  singleCycleMode: boolean;
}) {
  const [selectedFirst, setSelectedFirst] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const togglePair = (idA: string, idB: string) => {
    if (idA === idB) return;
    const [a, b] = [idA, idB].sort();
    const exists = pairs.some((p) => {
      const [pa, pb] = [p.userAId, p.userBId].sort();
      return pa === a && pb === b;
    });
    if (exists) {
      onChange(
        pairs.filter((p) => {
          const [pa, pb] = [p.userAId, p.userBId].sort();
          return !(pa === a && pb === b);
        }),
      );
    } else {
      onChange([...pairs, { userAId: a!, userBId: b! }]);
    }
  };

  const feasibility = useMemo(
    () =>
      checkFeasibility(
        participants.map((p) => p.userId),
        pairs,
        singleCycleMode,
      ),
    [participants, pairs, singleCycleMode],
  );

  const nameMap = useMemo(
    () => new Map(participants.map((p) => [p.userId, p.displayName])),
    [participants],
  );

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-slate-950/50 p-3 text-xs text-slate-300">
        Drag one gift onto another (or click two names in sequence) to mark them as{' '}
        <span className="font-semibold text-amber-300">off-limits</span> so neither can draw the
        other.
      </div>

      <div className="flex flex-wrap gap-2">
        {participants.map((p) => {
          const isSelected = selectedFirst === p.userId;
          return (
            <button
              key={p.userId}
              type="button"
              draggable
              onDragStart={() => setDraggedId(p.userId)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (draggedId && draggedId !== p.userId) {
                  togglePair(draggedId, p.userId);
                }
                setDraggedId(null);
              }}
              onClick={() => {
                if (!selectedFirst) {
                  setSelectedFirst(p.userId);
                } else if (selectedFirst === p.userId) {
                  setSelectedFirst(null);
                } else {
                  togglePair(selectedFirst, p.userId);
                  setSelectedFirst(null);
                }
              }}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
                isSelected
                  ? 'border-[#F5C542] bg-amber-400/20 text-amber-200 ring-2 ring-[#F5C542]/50'
                  : 'border-white/15 bg-white/5 text-slate-100 hover:bg-white/15'
              }`}
            >
              <Gift
                className="h-3.5 w-3.5"
                style={{ color: p.ribbonColor ?? '#F5C542' }}
                aria-hidden="true"
              />
              {p.displayName}
            </button>
          );
        })}
      </div>

      {pairs.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Off-limits rules ({pairs.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {pairs.map((pair, i) => (
              <span
                key={`${pair.userAId}-${pair.userBId}-${i}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-500/15 px-3 py-1 text-xs text-rose-100"
              >
                <ShieldBan className="h-3 w-3 text-rose-300" aria-hidden="true" />
                {nameMap.get(pair.userAId) ?? pair.userAId} ↔{' '}
                {nameMap.get(pair.userBId) ?? pair.userBId}
                <button
                  type="button"
                  aria-label="Remove off-limits pair"
                  onClick={() => togglePair(pair.userAId, pair.userBId)}
                  className="ml-1 text-rose-300 hover:text-white"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Live Feasibility Indicator */}
      <div
        role="status"
        className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
          feasibility.feasible
            ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100'
            : 'border-amber-400/40 bg-amber-500/15 text-amber-100'
        }`}
      >
        {feasibility.feasible ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
        ) : (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        )}
        <div>
          <div className="font-semibold">
            {feasibility.feasible
              ? 'Draw feasibility: Valid draw guaranteed'
              : 'Draw feasibility check'}
          </div>
          {feasibility.reason && <div className="mt-0.5 opacity-90">{feasibility.reason}</div>}
        </div>
      </div>
    </div>
  );
}

export function CreateExchangeWizard({
  onCreated,
}: {
  onCreated?: (exchange: ExchangeRecord) => void;
}) {
  const user = useAppStore((s) => s.user);
  const addToast = useAppStore((s) => s.addToast);
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [createdExchange, setCreatedExchange] = useState<ExchangeRecord | null>(null);
  const [previewNames, setPreviewNames] = useState<string[]>([
    user?.displayName || 'Organizer (You)',
    'Partner / Sibling',
    'Friend in London',
    'Friend in Tokyo',
  ]);
  const [newPreviewName, setNewPreviewName] = useState('');
  const [previewPairs, setPreviewPairs] = useState<ForbiddenPairInput[]>([]);

  const defaultDate = new Date(Date.now() + 1000 * 60 * 60 * 24 * 10).toISOString().slice(0, 10);

  const form = useForm<WizardValues>({
    resolver: zodResolver(wizardSchema),
    defaultValues: {
      name: '',
      displayName: user?.displayName ?? '',
      city: '',
      exchangeDate: defaultDate,
      budgetAmount: 35,
      currency: 'USD',
      singleCycleMode: true,
      letterSignaturePolicy: 'GIVER_CHOICE',
    },
  });

  const stepLabels = ['Basics', 'Budget', 'Off-Limits Pairs', 'Invite'];

  const handleNext = async () => {
    if (step === 0) {
      const ok = await form.trigger(['name', 'displayName', 'city', 'exchangeDate']);
      if (!ok) return;
    }
    if (step === 1) {
      const ok = await form.trigger(['budgetAmount', 'currency']);
      if (!ok) return;
    }
    setStep((s) => Math.min(3, s + 1));
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setSubmitting(true);
    try {
      const ex = await api.createExchange(values);
      setCreatedExchange(ex);
      setStep(3);
      addToast({
        title: 'Secret Santa exchange created!',
        description: `Share invite code ${ex.inviteCode} with your friends.`,
        variant: 'success',
      });
      onCreated?.(ex);
    } catch (err) {
      addToast({
        title: 'Could not create exchange',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  });

  const inRouter = useInRouterContext();
  const inviteUrl = createdExchange
    ? `${window.location.origin}/join?code=${encodeURIComponent(createdExchange.inviteCode)}`
    : '';
  const wishlistPath = createdExchange
    ? `/exchange/${encodeURIComponent(createdExchange.id)}/wishlist`
    : '/dashboard';

  return (
    <Card className="mx-auto max-w-2xl">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#F5C542]" />
            Start a Secret Santa Exchange
          </CardTitle>
          <Badge variant="gold">Step {step + 1} of 4</Badge>
        </div>
        <CardDescription>
          Set your budget, test off-limits pairs before inviting, and get a private invite link.
        </CardDescription>

        {/* Stepper Bar */}
        <div className="mt-4 grid grid-cols-4 gap-2">
          {stepLabels.map((label, i) => (
            <button
              key={label}
              type="button"
              disabled={Boolean(createdExchange) && i < 3}
              onClick={() => !createdExchange && i <= step && setStep(i)}
              className={`rounded-xl px-2 py-2 text-center text-xs font-medium transition ${
                i === step
                  ? 'bg-[#B3202A] text-white'
                  : i < step
                    ? 'bg-[#0F5132]/70 text-emerald-100'
                    : 'bg-white/5 text-slate-400'
              }`}
            >
              {i + 1}. {label}
            </button>
          ))}
        </div>
      </CardHeader>

      <form onSubmit={onSubmit} className="space-y-5">
        {step === 0 && (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="exchange-name"
                className="mb-1 block text-xs font-medium text-slate-200"
              >
                Exchange Name
              </label>
              <Input
                id="exchange-name"
                placeholder="e.g. Cross-City Friends Xmas 2026"
                {...form.register('name')}
              />
              {form.formState.errors.name && (
                <p className="mt-1 text-xs text-rose-300">{form.formState.errors.name.message}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="org-name" className="mb-1 block text-xs font-medium text-slate-200">
                  Your Display Name
                </label>
                <Input id="org-name" placeholder="Alex Rivera" {...form.register('displayName')} />
                {form.formState.errors.displayName && (
                  <p className="mt-1 text-xs text-rose-300">
                    {form.formState.errors.displayName.message}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="org-city" className="mb-1 block text-xs font-medium text-slate-200">
                  Your City
                </label>
                <Input id="org-city" placeholder="Seattle" {...form.register('city')} />
                {form.formState.errors.city && (
                  <p className="mt-1 text-xs text-rose-300">{form.formState.errors.city.message}</p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="exchange-date"
                className="mb-1 block text-xs font-medium text-slate-200"
              >
                Gift Exchange Date
              </label>
              <Input id="exchange-date" type="date" {...form.register('exchangeDate')} />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="budget-amount"
                  className="mb-1 block text-xs font-medium text-slate-200"
                >
                  Gift Budget
                </label>
                <Input
                  id="budget-amount"
                  type="number"
                  min={1}
                  step="1"
                  {...form.register('budgetAmount')}
                />
                {form.formState.errors.budgetAmount && (
                  <p className="mt-1 text-xs text-rose-300">
                    {form.formState.errors.budgetAmount.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="currency" className="mb-1 block text-xs font-medium text-slate-200">
                  Currency
                </label>
                <select
                  id="currency"
                  {...form.register('currency')}
                  className="h-10 w-full rounded-xl border border-white/20 bg-slate-950/60 px-3 text-sm text-slate-100"
                >
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="INR">INR (₹)</option>
                  <option value="CAD">CAD ($)</option>
                  <option value="AUD">AUD ($)</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/15 bg-white/5 p-4">
              <div>
                <div className="text-sm font-medium text-white">Single Big Loop Mode</div>
                <div className="text-xs text-slate-300">
                  Ensures one continuous gift chain so two friends never just swap with each other.
                </div>
              </div>
              <Switch
                ariaLabel="Enable Single Big Loop mode"
                checked={form.watch('singleCycleMode')}
                onCheckedChange={(checked) => form.setValue('singleCycleMode', checked)}
              />
            </div>

            <div>
              <label htmlFor="sig-policy" className="mb-1 block text-xs font-medium text-slate-200">
                Santa Letter Signature Policy
              </label>
              <select
                id="sig-policy"
                {...form.register('letterSignaturePolicy')}
                className="h-10 w-full rounded-xl border border-white/20 bg-slate-950/60 px-3 text-sm text-slate-100"
              >
                <option value="GIVER_CHOICE">Giver chooses (anonymous or reveal)</option>
                <option value="ALWAYS_ANONYMOUS">Always anonymous</option>
                <option value="ALWAYS_REVEAL">Always reveal giver name when opened</option>
              </select>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <p className="text-xs text-slate-300">
              Simulate your group roster here to verify off-limits rules before creating, and add
              final pairs once everyone joins via your invite link.
            </p>
            <div className="flex gap-2">
              <Input
                placeholder="Add friend name to test feasibility..."
                value={newPreviewName}
                onChange={(e) => setNewPreviewName(e.target.value)}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const trimmed = newPreviewName.trim();
                  if (trimmed && !previewNames.includes(trimmed)) {
                    setPreviewNames([...previewNames, trimmed]);
                    setNewPreviewName('');
                  }
                }}
              >
                Add
              </Button>
            </div>
            <VisualPairPicker
              participants={previewNames.map((n) => ({ userId: n, displayName: n }))}
              pairs={previewPairs}
              onChange={setPreviewPairs}
              singleCycleMode={form.watch('singleCycleMode')}
            />
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            {!createdExchange ? (
              <div className="rounded-xl border border-amber-300/30 bg-amber-400/10 p-4 text-sm text-amber-100">
                Ready to generate your encrypted exchange and high-entropy invite code!
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-4">
                <div className="text-xs uppercase tracking-wider text-emerald-300">
                  Your Invite Code
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <code className="font-display text-2xl font-bold tracking-wider text-white">
                    {createdExchange.inviteCode}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    variant="gold"
                    onClick={() => {
                      navigator.clipboard?.writeText(inviteUrl);
                      addToast({ title: 'Invite link copied!', variant: 'success' });
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy Invite Link
                  </Button>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-300">
                  <Link2 className="h-3.5 w-3.5" />
                  <span className="truncate">{inviteUrl}</span>
                </div>
                <div className="pt-2">
                  {inRouter ? (
                    <Link
                      to={wishlistPath}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#0F5132] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c4228]"
                    >
                      Continue to Step 1: Private Wishlist <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : (
                    <a
                      href={wishlistPath}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#0F5132] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c4228]"
                    >
                      Continue to Step 1: Private Wishlist <ArrowRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-white/10 pt-4">
          <Button
            type="button"
            variant="ghost"
            disabled={step === 0 || Boolean(createdExchange)}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            Back
          </Button>
          {step < 2 && (
            <Button type="button" variant="gold" onClick={handleNext}>
              Continue
            </Button>
          )}
          {step === 2 && !createdExchange && (
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Creating Exchange...' : 'Create Exchange & Get Invite'}
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}
