import {
  ArrowLeft,
  CheckCircle2,
  Gift,
  Package,
  Play,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  DELIVERY_STATUS_LABELS,
  DELIVERY_STATUS_ORDER,
} from '../../amplify/functions/shared/deliveryEngine';
import type {
  DeliveryStatus,
  MyDeliveriesResponse,
  PublicDeliveryView,
} from '../../amplify/functions/shared/types';
import { DeliveryMap } from '../components/delivery/DeliveryMap';
import { DeliveryTimeline } from '../components/delivery/DeliveryTimeline';
import { SceneCanvas } from '../components/three/SceneCanvas';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Skeleton } from '../components/ui/skeleton';
import { api } from '../lib/api';
import { useAppStore } from '../store/useAppStore';
import { DeliveryArrivalScene } from '../three/DeliveryArrivalScene';

export function GiftDeliveryTracker() {
  const { exchangeId = '' } = useParams();
  const userId = useAppStore((s) => s.user?.userId);
  const addToast = useAppStore((s) => s.addToast);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<MyDeliveriesResponse | null>(null);
  const [activeTab, setActiveTab] = useState<'incoming' | 'outgoing'>('incoming');

  // Tracking ID lookup state
  const [lookupId, setLookupId] = useState('');
  const [lookupResult, setLookupResult] = useState<PublicDeliveryView | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);

  // Incoming simulation & confirmation state
  const [simulating, setSimulating] = useState(false);
  const [confirmFeedback, setConfirmFeedback] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);

  // Outgoing sender update form state
  const [outStatus, setOutStatus] = useState<DeliveryStatus>('GIFT_PREPARED');
  const [outCourier, setOutCourier] = useState('');
  const [outLocation, setOutLocation] = useState('');
  const [outNote, setOutNote] = useState('');
  const [outDelayed, setOutDelayed] = useState(false);
  const [outDelayReason, setOutDelayReason] = useState('');
  const [savingOutgoing, setSavingOutgoing] = useState(false);

  const loadDeliveries = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getMyDeliveries(exchangeId);
      setData(res);
      if (res.outgoing) {
        setOutStatus(res.outgoing.status);
        setOutCourier(res.outgoing.courierName);
        setOutLocation(res.outgoing.currentLocation.label);
        setOutDelayed(res.outgoing.isDelayed);
        setOutDelayReason(res.outgoing.delayReason ?? '');
      }
      if (res.incoming?.status === 'DELIVERED') {
        setShowCelebration(true);
      }
    } catch (err) {
      setError((err as Error).message || 'Could not load gift deliveries');
    } finally {
      setLoading(false);
    }
  }, [exchangeId]);

  useEffect(() => {
    setLookupResult(null);
    setLookupError(null);
    setShowCelebration(false);
    loadDeliveries();
  }, [loadDeliveries, userId]);

  const handleTrackingLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupId.trim()) return;
    try {
      setLookingUp(true);
      setLookupError(null);
      const res = await api.getDeliveryByTrackingId(exchangeId, lookupId.trim());
      setLookupResult(res);
      addToast({ title: `Found tracking ${res.trackingId}`, variant: 'success' });
    } catch (err) {
      setLookupResult(null);
      setLookupError((err as Error).message || 'Unable to find tracking record');
    } finally {
      setLookingUp(false);
    }
  };

  const handleSimulateNext = async (trackingId: string) => {
    try {
      setSimulating(true);
      const updated = await api.simulateDemoDeliveryStep(exchangeId, trackingId);
      setData((prev) => {
        if (!prev) return prev;
        if (prev.incoming?.trackingId === updated.trackingId) {
          return { ...prev, incoming: updated };
        }
        if (prev.outgoing?.trackingId === updated.trackingId) {
          return { ...prev, outgoing: updated };
        }
        return prev;
      });
      if (updated.status === 'DELIVERED') {
        setShowCelebration(true);
      }
      addToast({
        title: `Moved to ${DELIVERY_STATUS_LABELS[updated.status]}`,
        description: `Location: ${updated.currentLocation.label} — in-app notification posted`,
        variant: 'success',
      });
    } catch (err) {
      addToast({ title: 'Simulation failed', description: (err as Error).message, variant: 'error' });
    } finally {
      setSimulating(false);
    }
  };

  const handleConfirmReceipt = async (e: React.FormEvent, trackingId: string) => {
    e.preventDefault();
    try {
      setConfirming(true);
      const updated = await api.confirmDeliveryReceipt(exchangeId, trackingId, confirmFeedback);
      setData((prev) => (prev ? { ...prev, incoming: updated } : prev));
      setConfirmFeedback('');
      addToast({
        title: 'Delivery Confirmed! 🎄',
        description: 'Thank you for confirming receipt of your Secret Santa gift.',
        variant: 'success',
      });
    } catch (err) {
      addToast({ title: 'Confirmation error', description: (err as Error).message, variant: 'error' });
    } finally {
      setConfirming(false);
    }
  };

  const handleOutgoingUpdate = async (e: React.FormEvent, trackingId: string) => {
    e.preventDefault();
    try {
      setSavingOutgoing(true);
      const updated = await api.updateDeliveryStatus(exchangeId, trackingId, {
        status: outStatus,
        courierName: outCourier,
        locationLabel: outLocation,
        note: outNote,
        isDelayed: outDelayed,
        delayReason: outDelayed ? outDelayReason : undefined,
      });
      setData((prev) => (prev ? { ...prev, outgoing: updated } : prev));
      setOutNote('');
      addToast({
        title: `Updated to ${DELIVERY_STATUS_LABELS[updated.status]}`,
        description: 'Timeline & map synced; recipient notification queued.',
        variant: 'success',
      });
    } catch (err) {
      addToast({ title: 'Update failed', description: (err as Error).message, variant: 'error' });
    } finally {
      setSavingOutgoing(false);
    }
  };

  const activeDelivery =
    activeTab === 'incoming' ? data?.incoming ?? null : data?.outgoing ?? null;

  return (
    <div className="relative min-h-screen pb-16">
      <SceneCanvas />

      <div className="mx-auto max-w-6xl space-y-6 px-4 pt-6 sm:px-6">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-900/80 p-4 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <Link to={`/exchange/${exchangeId}`}>
              <Button variant="ghost" size="sm">
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Back to Exchange
              </Button>
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
                  🛷 Gift Delivery Tracker
                </h1>
                <Badge variant="gold">Live Map & 6-Stage Flow</Badge>
              </div>
              <p className="text-xs text-slate-300">
                {data?.exchangeName ?? 'Secret Santa Exchange'} — track arrivals while keeping your
                Secret Santa anonymous
              </p>
            </div>
          </div>
        </div>

        {/* Tracking ID Lookup Card */}
        <Card className="border-white/10 bg-slate-900/80 backdrop-blur-md">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base text-white">
              <Search className="h-4 w-4 text-amber-300" />
              Track by Authorized Tracking ID
            </CardTitle>
            <CardDescription className="text-xs text-slate-300">
              Only packages you are sending, receiving, or organizing can be accessed.
            </CardDescription>
          </CardHeader>
          <div className="px-6 pb-5">
            <form onSubmit={handleTrackingLookup} className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value)}
                placeholder="Enter Tracking ID (e.g., SSS-XXXX-XXXX)"
                aria-label="Tracking ID search"
              />
              <Button type="submit" disabled={lookingUp} variant="gold">
                {lookingUp ? 'Searching…' : 'Lookup Tracking'}
              </Button>
            </form>
            {lookupError && (
              <p role="alert" className="mt-2 text-xs font-medium text-rose-300">
                {lookupError}
              </p>
            )}
            {lookupResult && (
              <div className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs text-emerald-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-semibold">{lookupResult.trackingId}</span>
                  <Badge variant="green">{DELIVERY_STATUS_LABELS[lookupResult.status]}</Badge>
                </div>
                <p className="mt-1">
                  Destination: <strong>{lookupResult.destination.label}</strong> • Last location:{' '}
                  <strong>{lookupResult.currentLocation.label}</strong>
                </p>
              </div>
            )}
          </div>
        </Card>

        {loading && (
          <div className="space-y-4">
            <Skeleton className="h-64 w-full rounded-2xl" />
            <Skeleton className="h-40 w-full rounded-2xl" />
          </div>
        )}

        {!loading && error && (
          <Card className="border-rose-500/40 bg-rose-950/50 p-6 text-rose-100">
            <p className="font-semibold">Unable to load deliveries</p>
            <p className="mt-1 text-sm text-rose-200">{error}</p>
          </Card>
        )}

        {!loading && !error && data && !data.drawCompleted && (
          <Card className="border-amber-300/30 bg-slate-900/80 p-8 text-center backdrop-blur-md">
            <Package className="mx-auto h-10 w-10 text-amber-300" />
            <h2 className="mt-3 text-lg font-bold text-white">
              Delivery Tracking Activates After the Draw
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Once the organizer runs the Secret Santa draw, unique tracking IDs and interactive
              delivery maps are created automatically.
            </p>
          </Card>
        )}

        {!loading && !error && data && data.drawCompleted && (
          <div className="space-y-6">
            {/* Incoming vs Outgoing Tabs */}
            <div className="flex flex-wrap gap-2">
              <Button
                variant={activeTab === 'incoming' ? 'gold' : 'outline'}
                onClick={() => setActiveTab('incoming')}
              >
                <Gift className="mr-1.5 h-4 w-4" />
                Incoming Gift to Me
              </Button>
              <Button
                variant={activeTab === 'outgoing' ? 'gold' : 'outline'}
                onClick={() => setActiveTab('outgoing')}
              >
                <Send className="mr-1.5 h-4 w-4" />
                Gift I&apos;m Sending
              </Button>
            </div>

            {activeDelivery ? (
              <div className="space-y-6">
                {/* Summary Banner */}
                <Card className="border-white/10 bg-slate-900/80 p-5 backdrop-blur-md">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={activeDelivery.status === 'DELIVERED' ? 'green' : 'gold'}>
                          {DELIVERY_STATUS_LABELS[activeDelivery.status]}
                        </Badge>
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {activeTab === 'incoming'
                            ? 'From: Anonymous Secret Santa (Identity Protected)'
                            : `Recipient: ${activeDelivery.recipientName}`}
                        </span>
                      </div>
                      <h2 className="font-display text-xl font-bold text-white">
                        {activeTab === 'incoming'
                          ? 'Your Incoming Secret Santa Gift'
                          : `Sending to ${activeDelivery.recipientName}`}
                      </h2>
                      <p className="text-xs text-slate-300">
                        Tracking ID:{' '}
                        <span className="font-mono text-amber-200">{activeDelivery.trackingId}</span>{' '}
                        • Courier: <strong>{activeDelivery.courierName}</strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {activeDelivery.mode === 'DEMO_MODE' &&
                        activeDelivery.status !== 'DELIVERED' && (
                          <Button
                            onClick={() => handleSimulateNext(activeDelivery.trackingId)}
                            disabled={simulating}
                            variant="gold"
                          >
                            <Play className="mr-1.5 h-4 w-4" />
                            {simulating
                              ? 'Moving Sleigh…'
                              : 'Simulate Next Movement (DEMO MODE)'}
                          </Button>
                        )}
                      {activeTab === 'incoming' && activeDelivery.status === 'DELIVERED' && (
                        <Button
                          onClick={() => setShowCelebration((prev) => !prev)}
                          variant="gold"
                        >
                          <Sparkles className="mr-1.5 h-4 w-4" />
                          {showCelebration ? 'Hide 3D Arrival Scene' : 'Open 3D Arrival Celebration'}
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>

                {/* 3D Arrival Celebration (only once DELIVERED on incoming view) */}
                {activeTab === 'incoming' &&
                  activeDelivery.status === 'DELIVERED' &&
                  showCelebration && (
                    <DeliveryArrivalScene
                      trackingId={activeDelivery.trackingId}
                      destinationCity={activeDelivery.destination.label}
                      courierName={activeDelivery.courierName}
                    />
                  )}

                {/* Interactive Leaflet Map */}
                <Card className="border-white/10 bg-slate-900/80 p-5 backdrop-blur-md">
                  <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-white">
                    <Truck className="h-4 w-4 text-amber-300" />
                    Interactive Route Map
                  </h3>
                  <DeliveryMap delivery={activeDelivery} />
                </Card>

                {/* 6-Stage Delivery Timeline */}
                <Card className="border-white/10 bg-slate-900/80 p-5 backdrop-blur-md">
                  <h3 className="mb-4 text-base font-semibold text-white">
                    6-Stage Delivery Timeline & History
                  </h3>
                  <DeliveryTimeline delivery={activeDelivery} />
                </Card>

                {/* Recipient Delivery Confirmation */}
                {activeTab === 'incoming' && activeDelivery.status === 'DELIVERED' && (
                  <Card className="border-emerald-400/30 bg-emerald-950/35 p-5 backdrop-blur-md">
                    <h3 className="flex items-center gap-2 text-base font-semibold text-emerald-200">
                      <CheckCircle2 className="h-5 w-5" />
                      Recipient Delivery Confirmation
                    </h3>
                    {activeDelivery.recipientConfirmed ? (
                      <div className="mt-2 space-y-1 text-sm text-emerald-100">
                        <p className="font-semibold">
                          ✅ Confirmed received on{' '}
                          {activeDelivery.recipientConfirmedAt
                            ? new Date(activeDelivery.recipientConfirmedAt).toLocaleString()
                            : 'today'}
                        </p>
                        {activeDelivery.recipientFeedback && (
                          <p className="text-xs text-emerald-200/90">
                            Note: &ldquo;{activeDelivery.recipientFeedback}&rdquo;
                          </p>
                        )}
                      </div>
                    ) : (
                      <form
                        onSubmit={(e) => handleConfirmReceipt(e, activeDelivery.trackingId)}
                        className="mt-3 space-y-3"
                      >
                        <p className="text-xs text-slate-300">
                          Let the organizer know your Secret Santa parcel arrived safely!
                        </p>
                        <Input
                          value={confirmFeedback}
                          onChange={(e) => setConfirmFeedback(e.target.value)}
                          placeholder="Optional arrival note (e.g., Package arrived neatly wrapped!)"
                          aria-label="Delivery confirmation note"
                        />
                        <Button type="submit" disabled={confirming} variant="gold">
                          {confirming ? 'Confirming…' : 'Confirm Gift Received'}
                        </Button>
                      </form>
                    )}
                  </Card>
                )}

                {/* Outgoing Sender Status Control */}
                {activeTab === 'outgoing' && (
                  <Card className="border-amber-300/25 bg-slate-900/85 p-5 backdrop-blur-md">
                    <h3 className="text-base font-semibold text-white">
                      Update Shipment Status for Your Giftee
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-300">
                      Keeping shipment stages updated sends automatic anonymous delivery alerts to
                      your recipient.
                    </p>
                    <form
                      onSubmit={(e) => handleOutgoingUpdate(e, activeDelivery.trackingId)}
                      className="mt-4 grid gap-4 sm:grid-cols-2"
                    >
                      <div>
                        <label
                          htmlFor="outgoing-status"
                          className="mb-1 block text-xs font-medium text-slate-300"
                        >
                          Delivery Stage
                        </label>
                        <select
                          id="outgoing-status"
                          value={outStatus}
                          onChange={(e) => setOutStatus(e.target.value as DeliveryStatus)}
                          className="w-full rounded-xl border border-white/15 bg-slate-950/90 px-3 py-2 text-sm text-white"
                        >
                          {DELIVERY_STATUS_ORDER.map((st) => (
                            <option key={st} value={st}>
                              {DELIVERY_STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="outgoing-courier"
                          className="mb-1 block text-xs font-medium text-slate-300"
                        >
                          Courier Service
                        </label>
                        <Input
                          id="outgoing-courier"
                          value={outCourier}
                          onChange={(e) => setOutCourier(e.target.value)}
                          placeholder="Courier name"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="outgoing-location"
                          className="mb-1 block text-xs font-medium text-slate-300"
                        >
                          Current Hub / Location Note
                        </label>
                        <Input
                          id="outgoing-location"
                          value={outLocation}
                          onChange={(e) => setOutLocation(e.target.value)}
                          placeholder="e.g., Central Sorting Hub"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="outgoing-note"
                          className="mb-1 block text-xs font-medium text-slate-300"
                        >
                          Timeline Note
                        </label>
                        <Input
                          id="outgoing-note"
                          value={outNote}
                          onChange={(e) => setOutNote(e.target.value)}
                          placeholder="e.g., Dispatched with festive wrapping"
                        />
                      </div>

                      <div className="sm:col-span-2 flex flex-wrap items-center gap-4">
                        <label className="inline-flex items-center gap-2 text-xs text-amber-200">
                          <input
                            type="checkbox"
                            checked={outDelayed}
                            onChange={(e) => setOutDelayed(e.target.checked)}
                            className="h-4 w-4 rounded border-white/20"
                          />
                          Flag as Delayed Shipment
                        </label>
                        {outDelayed && (
                          <Input
                            value={outDelayReason}
                            onChange={(e) => setOutDelayReason(e.target.value)}
                            placeholder="Delay reason (e.g., Heavy snowstorm near transit hub)"
                            className="flex-1"
                            aria-label="Delay reason"
                          />
                        )}
                      </div>

                      <div className="sm:col-span-2">
                        <Button type="submit" disabled={savingOutgoing} variant="gold">
                          {savingOutgoing ? 'Updating…' : 'Update Delivery Status & Notify'}
                        </Button>
                      </div>
                    </form>
                  </Card>
                )}
              </div>
            ) : (
              <Card className="border-white/10 bg-slate-900/80 p-6 text-center text-sm text-slate-300">
                No {activeTab} delivery record found for your participant account yet.
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
