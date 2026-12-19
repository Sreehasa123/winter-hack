import { Calendar, Gift, KeyRound, Plus, RotateCcw, Settings, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ExchangeRecord } from '../../amplify/functions/shared/types';
import { SceneCanvas } from '../components/three/SceneCanvas';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Skeleton } from '../components/ui/skeleton';
import { api } from '../lib/api';
import { mockEngine } from '../lib/mockEngine';
import { formatBudget, formatDateShort } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

export default function Dashboard() {
  const user = useAppStore((s) => s.user);
  const addToast = useAppStore((s) => s.addToast);
  const [exchanges, setExchanges] = useState<ExchangeRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const list = await api.listExchanges();
      setExchanges(list);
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
              Manage your Secret Santa exchanges, edit your private wishlists, or unwrap your match.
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
                          {ex.status === 'REVEAL_OPEN' ? 'Open My Gift' : 'My Draw'}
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
