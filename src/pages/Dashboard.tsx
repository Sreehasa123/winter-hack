import { Calendar, Camera, Gift, Heart, KeyRound, Plus, RotateCcw, Search, Settings, Sparkles, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ExchangeRecord, MysteryParticipantState } from '../../amplify/functions/shared/types';
import { SceneCanvas } from '../components/three/SceneCanvas';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Skeleton } from '../components/ui/skeleton';
import { api } from '../lib/api';
import { mockEngine, type MyMemoriesResponse } from '../lib/mockEngine';
import { formatBudget, formatDateShort } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

export default function Dashboard() {
  const user = useAppStore((s) => s.user);
  const addToast = useAppStore((s) => s.addToast);
  const [exchanges, setExchanges] = useState<ExchangeRecord[]>([]);
  const [mysteryPreview, setMysteryPreview] = useState<MysteryParticipantState | null>(null);
  const [memoriesPreview, setMemoriesPreview] = useState<MyMemoriesResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const list = await api.listExchanges();
      setExchanges(list);
      const target = list.find((e) => e.status === 'DRAWN') ?? list[0];
      if (target) {
        const [ms, mem] = await Promise.all([
          api.getMysteryState(target.id).catch(() => null),
          api.listMyMemories(target.id).catch(() => null),
        ]);
        setMysteryPreview(ms);
        setMemoriesPreview(mem);
      } else {
        setMysteryPreview(null);
        setMemoriesPreview(null);
      }
    } catch (err) {
      addToast({
        title: 'Failed to load exchanges',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.userId]);

  return (
    <div className="relative min-h-[calc(100vh-65px)] py-8">
      <SceneCanvas />

      <main className="mx-auto max-w-5xl space-y-6 px-4">
        <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
          <div>
            <h1 className="font-display text-3xl font-bold text-white">
              Welcome back, {user?.displayName ?? 'Friend'}
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              Manage your Secret Santa exchanges, edit your private wishlists, or uncover your
              Secret Santa in Mystery Detective.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/create">
              <Button variant="primary">
                <Plus className="h-4 w-4" /> New Exchange
              </Button>
            </Link>
            <Link to="/join">
              <Button variant="outline">
                <KeyRound className="h-4 w-4" /> Join with Code
              </Button>
            </Link>
            {api.isMockMode() && (
              <Button
                variant="ghost"
                onClick={() => {
                  mockEngine.reset();
                  void load();
                  addToast({ title: 'Demo data reset to fresh seed', variant: 'success' });
                }}
              >
                <RotateCcw className="h-4 w-4" /> Reset Demo
              </Button>
            )}
          </div>
        </div>

        {/* Mystery Detective Participant Spotlight Section */}
        {!loading && exchanges.length > 0 && (
          <Card className="border-amber-300/35 bg-gradient-to-r from-[#0B132B]/90 via-[#152042]/90 to-[#0B132B]/90">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-300/40 bg-[#B3202A]/85 shadow-lg shadow-amber-500/15">
                  <Search className="h-6 w-6 text-[#F5C542]" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl font-bold text-white">
                      Mystery Detective
                    </h2>
                    <Badge variant="gold">3 Guesses</Badge>
                    {mysteryPreview && (
                      <Badge variant={mysteryPreview.revealAuthorized ? 'green' : 'muted'}>
                        {mysteryPreview.status === 'SOLVED'
                          ? 'Solved!'
                          : mysteryPreview.drawCompleted
                            ? `${mysteryPreview.remainingGuesses} / ${mysteryPreview.maxGuesses} Guesses Left`
                            : 'Awaiting Draw'}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-300">
                    {mysteryPreview?.drawCompleted
                      ? `You know who you're gifting to on My Giftee Match — now investigate clues to guess who is gifting to YOU in ${mysteryPreview.exchangeName}.`
                      : 'Solve who is gifting to YOU with progressive clues, 3 guesses, and a magical 3D reveal once the draw runs.'}
                  </p>
                </div>
              </div>

              <Link to={`/exchange/${(mysteryPreview?.exchangeId ?? exchanges[0]!.id)}/mystery`}>
                <Button variant="gold">
                  <Sparkles className="h-4 w-4" /> Open Mystery Detective
                </Button>
              </Link>
            </div>
          </Card>
        )}

        {/* Memories & Moments Participant Spotlight Section */}
        {!loading && exchanges.length > 0 && (
          <Card className="border-rose-300/30 bg-gradient-to-r from-[#0B132B]/90 via-[#22112e]/90 to-[#0B132B]/90">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-rose-300/40 bg-[#0F5132]/85 shadow-lg shadow-rose-500/15">
                  <Heart className="h-6 w-6 text-rose-300" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl font-bold text-white">
                      Memories &amp; Moments
                    </h2>
                    <Badge variant="green">Optional &amp; Private</Badge>
                    {memoriesPreview && (
                      <Badge variant="gold">
                        {memoriesPreview.memories.length} Memor
                        {memoriesPreview.memories.length === 1 ? 'y' : 'ies'} Saved
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-300">
                    Share favourite childhood stories, hobbies, or moments—your stories stay
                    private while approved gift ideas help your Secret Santa find something truly
                    meaningful.
                  </p>
                </div>
              </div>

              <Link to={`/exchange/${(mysteryPreview?.exchangeId ?? exchanges[0]!.id)}/memories`}>
                <Button variant="secondary">
                  <Heart className="h-4 w-4 text-rose-300" /> Open Memories &amp; Moments
                </Button>
              </Link>
            </div>
          </Card>
        )}

        {/* Secret Santa Memory Wall Participant Spotlight */}
        {!loading && exchanges.length > 0 && (
          <Card className="border-emerald-400/30 bg-gradient-to-r from-[#0B132B]/90 via-[#0f2924]/90 to-[#0B132B]/90">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-300/40 bg-[#B3202A]/85 shadow-lg shadow-amber-500/15">
                  <Camera className="h-6 w-6 text-[#F5C542]" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl font-bold text-white">
                      Our Christmas Memories ❤️
                    </h2>
                    <Badge variant="gold">Shared Photo Wall</Badge>
                  </div>
                  <p className="mt-1 text-sm text-slate-300">
                    Share gift photos, thank-you notes, group pictures, and celebration moments, or
                    generate a Christmas Story scrapbook album.
                  </p>
                </div>
              </div>

              <Link to={`/exchange/${(mysteryPreview?.exchangeId ?? exchanges[0]!.id)}/memory-wall`}>
                <Button variant="gold">
                  <Camera className="h-4 w-4" /> Open Memory Wall
                </Button>
              </Link>
            </div>
          </Card>
        )}

        {/* Gift Delivery Tracker Spotlight */}
        {!loading && exchanges.length > 0 && (
          <Card className="border-amber-300/35 bg-gradient-to-r from-[#0B132B]/90 via-[#1f1a14]/90 to-[#0B132B]/90">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-300/40 bg-[#B3202A]/85 shadow-lg">
                  <Truck className="h-6 w-6 text-[#F5C542]" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl font-bold text-white">
                      Gift Delivery Tracker
                    </h2>
                    <Badge variant="gold">Interactive Map &amp; 3D Arrival</Badge>
                  </div>
                  <p className="mt-1 text-sm text-slate-300">
                    Follow your Secret Santa gift route on an interactive OpenStreetMap map across
                    6 stages while keeping Santa anonymous.
                  </p>
                </div>
              </div>

              <Link to={`/exchange/${(mysteryPreview?.exchangeId ?? exchanges[0]!.id)}/delivery`}>
                <Button variant="gold">
                  <Truck className="h-4 w-4" /> Open Delivery Tracker
                </Button>
              </Link>
            </div>
          </Card>
        )}

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
          </div>
        ) : exchanges.length === 0 ? (
          <Card className="text-center">
            <CardHeader>
              <CardTitle>No Exchanges Yet</CardTitle>
              <CardDescription>
                Create a new Secret Santa group or join one using an invite code from your
                organizer.
              </CardDescription>
            </CardHeader>
            <div className="flex justify-center gap-3">
              <Link to="/create">
                <Button variant="gold">Create Exchange</Button>
              </Link>
              <Link to="/join">
                <Button variant="outline">Join Exchange</Button>
              </Link>
            </div>
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {exchanges.map((ex) => {
              const isOrganizer = ex.organizerId === user?.userId;
              return (
                <Card key={ex.id} className="flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-display text-xl font-bold text-white">{ex.name}</h2>
                      <Badge variant={ex.status !== 'OPEN' ? 'green' : 'gold'}>
                        {ex.status === 'REVEAL_OPEN'
                          ? 'Gifts Open'
                          : ex.status === 'DRAWN'
                            ? 'Drawn'
                            : 'Open'}
                      </Badge>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-300">
                      <span className="flex items-center gap-1">
                        <Gift className="h-3.5 w-3.5 text-[#F5C542]" />
                        Budget: {formatBudget(ex.budgetAmount, ex.currency)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-sky-300" />
                        {formatDateShort(ex.exchangeDate)}
                      </span>
                      {isOrganizer && <Badge variant="muted">Organizer</Badge>}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-white/10 pt-3">
                    <Link to={`/exchange/${ex.id}/wishlist`}>
                      <Button size="sm" variant="outline">
                        My Wishlist
                      </Button>
                    </Link>
                    {ex.status !== 'OPEN' && (
                      <Link to={`/exchange/${ex.id}/draw`}>
                        <Button size="sm" variant="gold">
                          <Sparkles className="h-3.5 w-3.5" />{' '}
                          {ex.status === 'REVEAL_OPEN' ? 'Open My Gift' : 'My Giftee Match'}
                        </Button>
                      </Link>
                    )}
                    <Link to={`/exchange/${ex.id}/mystery`}>
                      <Button size="sm" variant="outline">
                        <Search className="h-3.5 w-3.5" /> Mystery Detective
                      </Button>
                    </Link>
                    <Link to={`/exchange/${ex.id}/memories`}>
                      <Button size="sm" variant="outline">
                        <Heart className="h-3.5 w-3.5 text-rose-300" /> Memories
                      </Button>
                    </Link>
                    <Link to={`/exchange/${ex.id}/memory-wall`}>
                      <Button size="sm" variant="outline">
                        <Camera className="h-3.5 w-3.5 text-[#F5C542]" /> Memory Wall
                      </Button>
                    </Link>
                    <Link to={`/exchange/${ex.id}/delivery`}>
                      <Button size="sm" variant="outline">
                        <Truck className="h-3.5 w-3.5 text-amber-300" /> Delivery
                      </Button>
                    </Link>
                    {isOrganizer && (
                      <Link to={`/exchange/${ex.id}/deliveries-admin`}>
                        <Button size="sm" variant="outline">
                          <Truck className="h-3.5 w-3.5 text-emerald-300" /> Deliveries Admin
                        </Button>
                      </Link>
                    )}
                    <Link to={`/exchange/${ex.id}/admin`}>
                      <Button size="sm" variant={isOrganizer ? 'secondary' : 'ghost'}>
                        <Settings className="h-3.5 w-3.5" />
                        {isOrganizer ? 'Manage & Draw' : 'Group Village'}
                      </Button>
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
