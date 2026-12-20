import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Gift,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  UserMinus,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { ForbiddenPairInput } from '../../amplify/functions/shared/types';
import { VisualPairPicker } from '../components/forms/CreateExchangeWizard';
import { MysteryOrganizerPanel } from '../components/mystery/MysteryOrganizerPanel';
import { SceneCanvas } from '../components/three/SceneCanvas';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Dialog, DialogContent, DialogTrigger } from '../components/ui/dialog';
import { Skeleton } from '../components/ui/skeleton';
import { useCountdown } from '../hooks/useCountdown';
import { api } from '../lib/api';
import type { AdminPairingEntry, ExchangeDetailResponse } from '../lib/mockEngine';
import { playJingle } from '../lib/sound';
import { formatBudget, formatDateShort } from '../lib/utils';
import { useAppStore } from '../store/useAppStore';

export default function ExchangeAdmin() {
  const { exchangeId = '' } = useParams();
  const user = useAppStore((s) => s.user);
  const muted = useAppStore((s) => s.muted);
  const addToast = useAppStore((s) => s.addToast);
  const setHoveredParticipantId = useAppStore((s) => s.setHoveredParticipantId);
  const setDrawAnimationActive = useAppStore((s) => s.setDrawAnimationActive);

  const [detail, setDetail] = useState<ExchangeDetailResponse | null>(null);
  const [pairs, setPairs] = useState<ForbiddenPairInput[]>([]);
  const [adminPairings, setAdminPairings] = useState<AdminPairingEntry[]>([]);
  const [showAdminPairings, setShowAdminPairings] = useState(true);
  const [loading, setLoading] = useState(true);
  const [drawConfirmOpen, setDrawConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.getExchangeDetail(exchangeId);
      setDetail(data);
      setPairs(data.forbiddenPairs.map((p) => ({ userAId: p.userAId, userBId: p.userBId })));
      if (
        api.isMockMode() &&
        data.exchange.status === 'DRAWN' &&
        data.exchange.organizerId === user?.userId
      ) {
        setAdminPairings(await api.getAdminPairings(exchangeId));
      } else {
        setAdminPairings([]);
      }
    } catch (err) {
      addToast({
        title: 'Could not load exchange',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (exchangeId) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exchangeId, user?.userId]);

  const countdown = useCountdown(detail?.exchange.exchangeDate ?? '');

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-8">
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        <Card>
          <CardTitle>Exchange Not Found</CardTitle>
          <Link to="/dashboard" className="mt-4 inline-block">
            <Button variant="gold">Back to Dashboard</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const { exchange, participants, auditLogs } = detail;
  const activeParticipants = participants.filter((p) => p.status === 'ACTIVE');
  const isOrganizer = exchange.organizerId === user?.userId;

  const handleSavePairs = async () => {
    setBusy(true);
    try {
      await api.updateForbiddenPairs(exchange.id, pairs);
      addToast({ title: 'Off-limits pairs updated', variant: 'success' });
      await load();
    } catch (err) {
      addToast({
        title: 'Constraint check failed',
        description: err instanceof Error ? err.message : 'Invalid pairs',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRunDraw = async () => {
    setBusy(true);
    setDrawConfirmOpen(false);
    setDrawAnimationActive(true);
    playJingle(muted);
    try {
      const res = await api.runDraw(exchange.id, exchange.singleCycleMode);
      window.setTimeout(() => setDrawAnimationActive(false), 2800);
      addToast({
        title: 'Secret Santa draw completed!',
        description: `Matched ${res.participantCount} participants privately (v${res.drawVersion}).`,
        variant: 'success',
      });
      await load();
    } catch (err) {
      setDrawAnimationActive(false);
      addToast({
        title: 'Draw could not be completed',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDropParticipant = async (userId: string, name: string) => {
    setBusy(true);
    try {
      const res = await api.handleDropout(exchange.id, userId);
      addToast({
        title: `${name} removed safely`,
        description:
          exchange.status === 'DRAWN'
            ? `Zero-leak repair updated ${res.affectedCount} assignment(s) (v${res.drawVersion}).`
            : 'Removed before draw.',
        variant: 'success',
      });
      await load();
    } catch (err) {
      addToast({
        title: 'Could not remove participant',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-65px)] py-8">
      <SceneCanvas participants={activeParticipants} />

      <main className="mx-auto max-w-6xl space-y-6 px-4">
        {/* Header Panel */}
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-3xl font-bold text-white">{exchange.name}</h1>
                <Badge variant={exchange.status === 'DRAWN' ? 'green' : 'gold'}>
                  {exchange.status} (v{exchange.drawVersion})
                </Badge>
              </div>
              <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-300">
                <span>Budget: {formatBudget(exchange.budgetAmount, exchange.currency)}</span>
                <span>Exchange Date: {formatDateShort(exchange.exchangeDate)}</span>
                <span className="flex items-center gap-1 text-amber-300">
                  <Clock className="h-4 w-4" />
                  {countdown.isPast
                    ? 'Exchange day is here!'
                    : `${countdown.days}d ${countdown.hours}h ${countdown.minutes}m left`}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link to={`/exchange/${exchange.id}/wishlist`}>
                <Button variant="outline">My Wishlist</Button>
              </Link>
              <Link to={`/exchange/${exchange.id}/memories`}>
                <Button variant="outline">Memories &amp; Moments</Button>
              </Link>
              <Link to={`/exchange/${exchange.id}/memory-wall`}>
                <Button variant="outline">Memory Wall</Button>
              </Link>
              <Link to={`/exchange/${exchange.id}/mystery`}>
                <Button variant="outline">Mystery Detective</Button>
              </Link>
              <Link to={`/exchange/${exchange.id}/delivery`}>
                <Button variant="outline">Delivery Tracker</Button>
              </Link>
              {isOrganizer && (
                <Link to={`/exchange/${exchange.id}/deliveries-admin`}>
                  <Button variant="secondary">Manage Deliveries</Button>
                </Link>
              )}
              {exchange.status === 'DRAWN' && (
                <Link to={`/exchange/${exchange.id}/draw`}>
                  <Button variant="gold">
                    <Sparkles className="h-4 w-4" /> My Giftee Match
                  </Button>
                </Link>
              )}
            </div>
          </div>

          {isOrganizer && exchange.inviteCode && exchange.inviteCode !== 'HIDDEN' && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-slate-950/50 px-4 py-3">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">
                  Invite Code (Organizer Only)
                </div>
                <code className="font-display text-lg font-bold text-[#F5C542]">
                  {exchange.inviteCode}
                </code>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const url = `${window.location.origin}/join?code=${encodeURIComponent(exchange.inviteCode)}`;
                    navigator.clipboard?.writeText(url);
                    addToast({ title: 'Invite link copied!', variant: 'success' });
                  }}
                >
                  <Copy className="h-3.5 w-3.5" /> Copy Link
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={async () => {
                    const code = await api.rotateInviteCode(exchange.id);
                    addToast({ title: `Invite rotated: ${code}`, variant: 'success' });
                    await load();
                  }}
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Rotate
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={async () => {
                    const r = await api.sendExchangeReminder(exchange.id);
                    addToast({
                      title: 'In-app reminder sent',
                      description: `Notified ${r.notifiedCount} active participant(s).`,
                      variant: 'success',
                    });
                    await load();
                  }}
                >
                  <Bell className="h-3.5 w-3.5" /> Send Reminder
                </Button>
              </div>
            </div>
          )}
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Participants List */}
          <Card>
            <CardHeader>
              <CardTitle>Participants ({activeParticipants.length} Active)</CardTitle>
              <CardDescription>
                Hover a friend to make Santa wave in the 3D village. No pairings are ever shown
                here.
              </CardDescription>
            </CardHeader>

            <ul className="space-y-2.5">
              {participants.map((p) => (
                <li
                  key={p.userId}
                  onMouseEnter={() => setHoveredParticipantId(p.userId)}
                  onMouseLeave={() => setHoveredParticipantId(null)}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 transition hover:border-[#F5C542]/50"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900"
                      style={{ border: `2px solid ${p.ribbonColor}` }}
                    >
                      <Gift className="h-4 w-4" style={{ color: p.ribbonColor }} />
                    </span>
                    <div>
                      <div className="flex items-center gap-2 font-medium text-white">
                        {p.displayName}
                        {p.userId === exchange.organizerId && <Badge variant="muted">Host</Badge>}
                        {p.status === 'DROPPED' && <Badge variant="red">Dropped</Badge>}
                      </div>
                      <div className="text-xs text-slate-400">{p.city}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge variant={p.wishlistReady ? 'green' : 'muted'}>
                      {p.wishlistReady ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" /> Wishlist Ready
                        </>
                      ) : (
                        'No Wishlist Yet'
                      )}
                    </Badge>
                    {isOrganizer && p.status === 'ACTIVE' && activeParticipants.length > 3 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        title="Handle dropout"
                        aria-label={`Remove or mark ${p.displayName} as dropped`}
                        onClick={() => handleDropParticipant(p.userId, p.displayName)}
                      >
                        <UserMinus className="h-4 w-4 text-rose-300" />
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            {isOrganizer && exchange.status === 'OPEN' && (
              <div className="mt-5 border-t border-white/10 pt-4">
                <Dialog open={drawConfirmOpen} onOpenChange={setDrawConfirmOpen}>
                  <DialogTrigger asChild>
                    <Button variant="primary" size="lg" className="w-full" disabled={busy}>
                      <Sparkles className="h-5 w-5" /> Run Secret Santa Draw
                    </Button>
                  </DialogTrigger>
                  <DialogContent
                    title="Run the Secret Santa Draw?"
                    description="Assignments are generated cryptographically inside AWS Lambda and stored in a KMS-encrypted DynamoDB table. Even you (the organizer) will only see your own match."
                  >
                    <div className="flex justify-end gap-2 pt-2">
                      <Button variant="ghost" onClick={() => setDrawConfirmOpen(false)}>
                        Cancel
                      </Button>
                      <Button variant="gold" onClick={handleRunDraw} disabled={busy}>
                        Confirm & Shuffle Gifts
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            )}
          </Card>

          {/* Off-Limits Pairs & Zero-Leak Audit Log */}
          <div className="space-y-6">
            {isOrganizer && exchange.status === 'OPEN' && (
              <Card>
                <CardHeader>
                  <CardTitle>Off-Limits Pairs</CardTitle>
                  <CardDescription>
                    Click or drag two friends together so they never draw each other.
                  </CardDescription>
                </CardHeader>
                <VisualPairPicker
                  participants={activeParticipants}
                  pairs={pairs}
                  onChange={setPairs}
                  singleCycleMode={exchange.singleCycleMode}
                />
                <Button
                  className="mt-4"
                  variant="secondary"
                  disabled={busy}
                  onClick={handleSavePairs}
                >
                  Save Off-Limits Rules
                </Button>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <ShieldAlert className="h-5 w-5 text-emerald-300" />
                  Zero-Leak Audit Log
                </CardTitle>
                <CardDescription>
                  Records draw and repair events without ever exposing who drew whom.
                </CardDescription>
              </CardHeader>
              <ul className="space-y-2 text-xs">
                {auditLogs.map((log) => (
                  <li
                    key={log.id}
                    className="rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2 text-slate-200"
                  >
                    <div className="flex items-center justify-between text-[11px] text-amber-300">
                      <span className="font-semibold">{log.eventType}</span>
                      <span>{new Date(log.timestamp).toLocaleString()}</span>
                    </div>
                    <div className="mt-0.5 text-slate-300">{log.details}</div>
                  </li>
                ))}
              </ul>
            </Card>

            {isOrganizer && exchange.status === 'DRAWN' && api.isMockMode() && (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Gift className="h-5 w-5 text-[#F5C542]" />
                      All Secret Santa Pairings (Admin Demo)
                    </CardTitle>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowAdminPairings((prev) => !prev)}
                    >
                      {showAdminPairings ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" /> Hide
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" /> Reveal
                        </>
                      )}
                    </Button>
                  </div>
                  <CardDescription>
                    Organizer-only local Demo Mode view showing each Secret Santa and their assigned
                    recipient.
                  </CardDescription>
                </CardHeader>

                {showAdminPairings && (
                  <ul className="space-y-2 text-sm">
                    {adminPairings.map((entry) => (
                      <li
                        key={entry.giverId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/50 px-3.5 py-2.5 text-slate-100"
                      >
                        <div>
                          <span className="font-semibold text-white">{entry.giverName}</span>
                          {entry.giverCity && (
                            <span className="ml-1.5 text-xs text-slate-400">
                              ({entry.giverCity})
                            </span>
                          )}
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0 text-[#F5C542]" />
                        <div className="text-right">
                          <span className="font-semibold text-emerald-300">
                            {entry.receiverName}
                          </span>
                          {entry.receiverCity && (
                            <span className="ml-1.5 text-xs text-slate-400">
                              ({entry.receiverCity})
                            </span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            )}

            {isOrganizer && (
              <MysteryOrganizerPanel exchangeId={exchange.id} onUpdated={() => void load()} />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
