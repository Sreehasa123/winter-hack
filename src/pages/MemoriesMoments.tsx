import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Gift,
  Heart,
  Lock,
  Share2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type {
  ExchangeRecord,
  MemoryRecord,
  MemorySuggestionBundle,
} from '../../amplify/functions/shared/types';
import { MemoryForm } from '../components/memories/MemoryForm';
import { MemoryGiftCard } from '../components/memories/MemoryGiftCard';
import { MemoryScrapbookCard } from '../components/memories/MemoryScrapbookCard';
import { SceneCanvas } from '../components/three/SceneCanvas';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Skeleton } from '../components/ui/skeleton';
import { Switch } from '../components/ui/switch';
import { api } from '../lib/api';
import type { MemoryInput } from '../lib/mockEngine';
import { useAppStore } from '../store/useAppStore';

export default function MemoriesMoments() {
  const { exchangeId = '' } = useParams();
  const user = useAppStore((s) => s.user);
  const addToast = useAppStore((s) => s.addToast);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [exchange, setExchange] = useState<ExchangeRecord | null>(null);
  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  const [bundle, setBundle] = useState<MemorySuggestionBundle | null>(null);
  const [editingMemory, setEditingMemory] = useState<MemoryRecord | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [detail, memRes] = await Promise.all([
        api.getExchangeDetail(exchangeId),
        api.listMyMemories(exchangeId),
      ]);
      setExchange(detail.exchange);
      setMemories(memRes.memories);
      setBundle(memRes.bundle);
    } catch (err) {
      addToast({
        title: 'Could not load Memories & Moments',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setEditingMemory(null);
    if (exchangeId) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exchangeId, user?.userId]);

  const handleSaveMemory = async (input: MemoryInput, editingId?: string) => {
    setBusy(true);
    try {
      if (editingId) {
        await api.updateMemory(exchangeId, editingId, input);
        addToast({ title: 'Memory updated!', variant: 'success' });
        setEditingMemory(null);
      } else {
        await api.createMemory(exchangeId, input);
        addToast({ title: 'Memory added to your scrapbook!', variant: 'success' });
      }
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteMemory = async (memoryId: string) => {
    setBusy(true);
    try {
      await api.deleteMemory(exchangeId, memoryId);
      if (editingMemory?.id === memoryId) setEditingMemory(null);
      addToast({ title: 'Memory deleted', variant: 'success' });
      await load();
    } catch (err) {
      addToast({
        title: 'Could not delete memory',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateGifts = async () => {
    setAnalyzing(true);
    setBusy(true);
    try {
      // Brief magical analysis beat so user sees the AI processing animation cleanly
      await new Promise((resolve) => window.setTimeout(resolve, 650));
      const generated = await api.generateMemoryGiftSuggestions(exchangeId);
      setBundle(generated);
      addToast({
        title: 'Memory-based gift ideas ready!',
        description: `Created ${generated.suggestions.length} personalized suggestions across 3 categories.`,
        variant: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Could not generate gift suggestions',
        description: err instanceof Error ? err.message : 'Add at least one shared memory first.',
        variant: 'error',
      });
    } finally {
      setAnalyzing(false);
      setBusy(false);
    }
  };

  const handleToggleApproval = async (approved: boolean) => {
    setBusy(true);
    try {
      const updated = await api.setMemorySuggestionsApproval(exchangeId, approved);
      setBundle(updated);
      addToast({
        title: approved
          ? 'Approved gift suggestions shared with your Secret Santa!'
          : 'Gift suggestions set to private only.',
        variant: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Could not update sharing preference',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const sharedCount = memories.filter((m) => m.shareForRecommendations).length;
  const nostalgiaGifts = bundle?.suggestions.filter((s) => s.category === 'NOSTALGIA') ?? [];
  const passionGifts = bundle?.suggestions.filter((s) => s.category === 'PASSION') ?? [];
  const emotionalGifts =
    bundle?.suggestions.filter((s) => s.category === 'EMOTIONAL_SURPRISE') ?? [];

  return (
    <div className="relative min-h-[calc(100vh-65px)] py-8">
      <SceneCanvas />

      <main className="mx-auto max-w-6xl space-y-6 px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to="/dashboard">
            <Button variant="ghost">
              <ArrowLeft className="h-4 w-4" /> Back to Dashboard
            </Button>
          </Link>
          <div className="flex flex-wrap gap-2">
            <Link to={`/exchange/${exchangeId}/wishlist`}>
              <Button size="sm" variant="outline">
                My Wishlist
              </Button>
            </Link>
            <Link to={`/exchange/${exchangeId}/mystery`}>
              <Button size="sm" variant="outline">
                Mystery Detective
              </Button>
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-40" />
            <Skeleton className="h-80" />
          </div>
        ) : !exchange ? (
          <Card className="text-center">
            <CardTitle>Exchange Not Found</CardTitle>
          </Card>
        ) : (
          <>
            {/* Magical Scrapbook Header */}
            <Card className="border-amber-300/35 bg-gradient-to-r from-[#0B132B]/90 via-[#1b1236]/90 to-[#0B132B]/90">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="gold">
                      <Heart className="h-3.5 w-3.5 text-rose-300" /> Memories &amp; Moments
                    </Badge>
                    <Badge variant="green">
                      <Lock className="h-3 w-3" /> Private Scrapbook
                    </Badge>
                  </div>
                  <h1 className="mt-2 font-display text-3xl font-bold text-white">
                    Memory-Based Gift Suggestions
                  </h1>
                  <p className="mt-1 max-w-2xl text-sm text-slate-300">
                    Turn your favourite childhood stories, hobbies, and cherished moments in{' '}
                    <span className="font-semibold text-white">{exchange.name}</span> into
                    meaningful gift ideas within your {exchange.budgetAmount} {exchange.currency}{' '}
                    exchange budget.
                  </p>
                </div>

                <Button
                  variant="gold"
                  size="lg"
                  disabled={busy || sharedCount === 0}
                  onClick={handleGenerateGifts}
                >
                  <Wand2 className="h-5 w-5" />
                  Turn My Memories Into Gifts ✨
                </Button>
              </div>
            </Card>

            {/* AI Magical Processing Animation */}
            {analyzing && (
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-amber-300/50 bg-slate-950/90 p-8 text-center shadow-2xl"
              >
                <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-300/50 bg-[#B3202A]/85 shadow-lg shadow-amber-500/20">
                  <Gift className="h-8 w-8 animate-bounce text-[#F5C542]" />
                  <Sparkles className="absolute -right-2 -top-2 h-5 w-5 animate-pulse text-[#F5C542]" />
                </div>
                <div className="font-display text-xl font-bold text-white">
                  Turning Your Memories Into Thoughtful Gifts...
                </div>
                <p className="text-xs text-amber-200">
                  Understanding emotional context, hobbies, nostalgic elements, and crafting
                  personalized gift stories within budget.
                </p>
              </motion.div>
            )}

            {/* Add / Edit Memory Form + Polaroid Scrapbook */}
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <MemoryForm
                  currency={exchange.currency}
                  defaultBudget={exchange.budgetAmount}
                  editingMemory={editingMemory}
                  busy={busy}
                  onSave={handleSaveMemory}
                  onCancelEdit={() => setEditingMemory(null)}
                />
              </div>

              <div className="space-y-4 lg:col-span-7">
                <Card>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle>
                        Your Memory Scrapbook ({memories.length})
                      </CardTitle>
                      <Badge variant={sharedCount > 0 ? 'green' : 'muted'}>
                        {sharedCount} selected for gift ideas
                      </Badge>
                    </div>
                    <CardDescription>
                      Only memories marked &ldquo;Used for Gifts&rdquo; are analyzed. You can edit
                      or delete any memory at any time.
                    </CardDescription>
                  </CardHeader>

                  {memories.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/15 bg-slate-950/40 p-6 text-center text-sm text-slate-300">
                      Your scrapbook is empty! Add an optional memory on the left, then click{' '}
                      <span className="font-semibold text-amber-300">
                        Turn My Memories Into Gifts ✨
                      </span>
                      .
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2">
                      {memories.map((mem, idx) => (
                        <MemoryScrapbookCard
                          key={mem.id}
                          memory={mem}
                          currency={exchange.currency}
                          index={idx}
                          onEdit={(m) => setEditingMemory(m)}
                          onDelete={handleDeleteMemory}
                        />
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            </div>

            {/* Generated 3-Category Recommendations */}
            {bundle && bundle.suggestions.length > 0 && (
              <Card className="border-emerald-400/30">
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="flex items-center gap-2">
                          <Sparkles className="h-5 w-5 text-[#F5C542]" />
                          Your Memory-Inspired Gift Recommendations
                        </CardTitle>
                        <Badge variant={bundle.source === 'gemini_ai' ? 'green' : 'gold'}>
                          {bundle.modelLabel}
                        </Badge>
                      </div>
                      <CardDescription className="mt-1">
                        Analyzed {bundle.analyzedMemoryCount} shared memor
                        {bundle.analyzedMemoryCount === 1 ? 'y' : 'ies'} within{' '}
                        {bundle.budgetLimit} {bundle.currency}. Extracted themes:{' '}
                        {bundle.extractedThemes.join(', ')}.
                      </CardDescription>
                    </div>

                    <div className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-slate-950/60 px-3.5 py-2">
                      <Share2 className="h-4 w-4 text-emerald-300" />
                      <div className="text-xs">
                        <div className="font-medium text-white">
                          Share Approved Ideas with My Secret Santa
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {bundle.approvedForSanta
                            ? 'Your Secret Santa sees these gift ideas (not raw stories)'
                            : 'Hidden — private preview only'}
                        </div>
                      </div>
                      <Switch
                        checked={bundle.approvedForSanta}
                        onCheckedChange={handleToggleApproval}
                        ariaLabel="Share approved gift suggestions with Secret Santa"
                      />
                    </div>
                  </div>
                </CardHeader>

                <div className="space-y-6">
                  {nostalgiaGifts.length > 0 && (
                    <section className="space-y-3">
                      <h3 className="font-display text-lg font-bold text-amber-300">
                        A. Nostalgia Gifts
                      </h3>
                      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {nostalgiaGifts.map((s, idx) => (
                          <MemoryGiftCard key={s.id} suggestion={s} index={idx} />
                        ))}
                      </div>
                    </section>
                  )}

                  {passionGifts.length > 0 && (
                    <section className="space-y-3">
                      <h3 className="font-display text-lg font-bold text-emerald-300">
                        B. Passion-Based Gifts
                      </h3>
                      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {passionGifts.map((s, idx) => (
                          <MemoryGiftCard key={s.id} suggestion={s} index={idx} />
                        ))}
                      </div>
                    </section>
                  )}

                  {emotionalGifts.length > 0 && (
                    <section className="space-y-3">
                      <h3 className="font-display text-lg font-bold text-rose-300">
                        C. Emotional Surprise Gifts
                      </h3>
                      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {emotionalGifts.map((s, idx) => (
                          <MemoryGiftCard key={s.id} suggestion={s} index={idx} />
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              </Card>
            )}
          </>
        )}
      </main>
    </div>
  );
}
