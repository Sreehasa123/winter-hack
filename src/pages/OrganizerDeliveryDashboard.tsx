import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Package,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  DELIVERY_STATUS_LABELS,
  DELIVERY_STATUS_ORDER,
} from '../../amplify/functions/shared/deliveryEngine';
import type {
  DeliveryStatus,
  OrganizerDeliveriesResponse,
  PublicDeliveryView,
} from '../../amplify/functions/shared/types';
import { SceneCanvas } from '../components/three/SceneCanvas';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Skeleton } from '../components/ui/skeleton';
import { api } from '../lib/api';
import { useAppStore } from '../store/useAppStore';

export function OrganizerDeliveryDashboard() {
  const { exchangeId = '' } = useParams();
  const userId = useAppStore((s) => s.user?.userId);
  const addToast = useAppStore((s) => s.addToast);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<OrganizerDeliveriesResponse | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DELAYED' | DeliveryStatus>('ALL');
  const [selected, setSelected] = useState<PublicDeliveryView | null>(null);

  // Edit panel fields
  const [editStatus, setEditStatus] = useState<DeliveryStatus>('GIFT_PREPARED');
  const [editCourier, setEditCourier] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editDelayed, setEditDelayed] = useState(false);
  const [editDelayReason, setEditDelayReason] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getOrganizerDeliveries(exchangeId);
      setData(res);
    } catch (err) {
      setError((err as Error).message || 'Organizer access required');
    } finally {
      setLoading(false);
    }
  }, [exchangeId]);

  useEffect(() => {
    setSelected(null);
    setData(null);
    loadData();
  }, [loadData, userId]);

  const openEditor = (delivery: PublicDeliveryView) => {
    setSelected(delivery);
    setEditStatus(delivery.status);
    setEditCourier(delivery.courierName);
    setEditLocation(delivery.currentLocation.label);
    setEditDelayed(delivery.isDelayed);
    setEditDelayReason(delivery.delayReason ?? '');
  };

  const handleSaveUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    try {
      setSaving(true);
      await api.updateDeliveryStatus(exchangeId, selected.trackingId, {
        status: editStatus,
        courierName: editCourier,
        locationLabel: editLocation,
        isDelayed: editDelayed,
        delayReason: editDelayed ? editDelayReason : undefined,
      });
      await loadData();
      setSelected(null);
      addToast({
        title: `Updated ${selected.trackingId}`,
        description: `Status set to ${DELIVERY_STATUS_LABELS[editStatus]}`,
        variant: 'success',
      });
    } catch (err) {
      addToast({ title: 'Update failed', description: (err as Error).message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const filteredDeliveries = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.deliveries.filter((d) => {
      if (statusFilter === 'DELAYED' && !d.isDelayed) return false;
      if (
        statusFilter !== 'ALL' &&
        statusFilter !== 'DELAYED' &&
        d.status !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        d.trackingId.toLowerCase().includes(q) ||
        d.recipientName.toLowerCase().includes(q) ||
        d.courierName.toLowerCase().includes(q) ||
        d.destination.label.toLowerCase().includes(q)
      );
    });
  }, [data, searchQuery, statusFilter]);

  const delayedList = useMemo(
    () => (data?.deliveries ?? []).filter((d) => d.isDelayed),
    [data],
  );

  return (
    <div className="relative min-h-screen pb-16">
      <SceneCanvas />

      <div className="mx-auto max-w-6xl space-y-6 px-4 pt-6 sm:px-6">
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
                  📦 Organizer Delivery Control Center
                </h1>
                <Badge variant="gold">Organizer Only</Badge>
              </div>
              <p className="text-xs text-slate-300">
                Monitor shipments, resolve delays, and search tracking IDs — Secret Santa senders
                stay anonymized.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            Secret Santa Identities Protected
          </span>
        </div>

        {loading && (
          <div className="space-y-4">
            <Skeleton className="h-28 w-full rounded-2xl" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
        )}

        {!loading && error && (
          <Card className="border-rose-500/40 bg-rose-950/60 p-6 text-rose-100">
            <h2 className="text-lg font-bold">Access Restricted</h2>
            <p className="mt-1 text-sm text-rose-200">{error}</p>
          </Card>
        )}

        {!loading && !error && data && (
          <>
            {/* KPI Summary Row */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="border-white/10 bg-slate-900/80 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Total Shipments</span>
                  <Package className="h-4 w-4 text-amber-300" />
                </div>
                <p className="mt-1 text-2xl font-bold text-white">{data.totalDeliveries}</p>
              </Card>
              <Card className="border-white/10 bg-slate-900/80 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Delivered</span>
                  <Truck className="h-4 w-4 text-emerald-300" />
                </div>
                <p className="mt-1 text-2xl font-bold text-emerald-300">{data.deliveredCount}</p>
              </Card>
              <Card className="border-white/10 bg-slate-900/80 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Delayed Monitoring</span>
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                </div>
                <p className="mt-1 text-2xl font-bold text-amber-300">{data.delayedCount}</p>
              </Card>
              <Card className="border-white/10 bg-slate-900/80 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Recipient Confirmed</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                </div>
                <p className="mt-1 text-2xl font-bold text-white">{data.confirmedCount}</p>
              </Card>
            </div>

            {/* Delayed Delivery Alert Monitoring */}
            {delayedList.length > 0 && (
              <Card className="border-amber-400/40 bg-amber-950/35 p-4 backdrop-blur-md">
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-200">
                  <AlertTriangle className="h-4 w-4" />
                  Delayed Delivery Monitor ({delayedList.length})
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {delayedList.map((d) => (
                    <div
                      key={d.trackingId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-amber-300/25 bg-slate-950/60 p-3 text-xs"
                    >
                      <div>
                        <p className="font-mono font-semibold text-amber-200">
                          {d.trackingId} — {d.recipientName}
                        </p>
                        <p className="text-slate-300">{d.delayReason ?? 'Courier delay flagged'}</p>
                      </div>
                      <Button size="sm" variant="gold" onClick={() => openEditor(d)}>
                        Resolve
                      </Button>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Filter & Search Bar */}
            <Card className="border-white/10 bg-slate-900/80 p-4 backdrop-blur-md">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Tracking ID, recipient, courier, or city…"
                    className="pl-9"
                    aria-label="Search deliveries"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    variant={statusFilter === 'ALL' ? 'gold' : 'outline'}
                    onClick={() => setStatusFilter('ALL')}
                  >
                    All ({data.totalDeliveries})
                  </Button>
                  <Button
                    size="sm"
                    variant={statusFilter === 'DELAYED' ? 'gold' : 'outline'}
                    onClick={() => setStatusFilter('DELAYED')}
                  >
                    Delayed ({data.delayedCount})
                  </Button>
                  <Button
                    size="sm"
                    variant={statusFilter === 'IN_TRANSIT' ? 'gold' : 'outline'}
                    onClick={() => setStatusFilter('IN_TRANSIT')}
                  >
                    In Transit
                  </Button>
                  <Button
                    size="sm"
                    variant={statusFilter === 'DELIVERED' ? 'gold' : 'outline'}
                    onClick={() => setStatusFilter('DELIVERED')}
                  >
                    Delivered
                  </Button>
                </div>
              </div>
            </Card>

            {/* Delivery List */}
            <div className="grid gap-3">
              {filteredDeliveries.map((d) => (
                <Card
                  key={d.trackingId}
                  className="border-white/10 bg-slate-900/80 p-4 backdrop-blur-md"
                >
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-amber-200">
                          {d.trackingId}
                        </span>
                        <Badge variant={d.status === 'DELIVERED' ? 'green' : 'gold'}>
                          {DELIVERY_STATUS_LABELS[d.status]}
                        </Badge>
                        {d.isDelayed && <Badge variant="red">Delayed</Badge>}
                        {d.recipientConfirmed && <Badge variant="green">Confirmed ✓</Badge>}
                      </div>
                      <p className="text-sm text-white">
                        Recipient: <strong>{d.recipientName}</strong> ({d.destination.label}) •
                        From: <span className="text-slate-300">Anonymous Secret Santa (Protected)</span>
                      </p>
                      <p className="text-xs text-slate-400">
                        Courier: {d.courierName} • Current Hub: {d.currentLocation.label} • Progress:{' '}
                        {d.progressPercent}%
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => openEditor(d)}>
                        Manage Status
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
              {filteredDeliveries.length === 0 && (
                <Card className="border-white/10 bg-slate-900/80 p-8 text-center text-sm text-slate-300">
                  No deliveries match your current search or filter.
                </Card>
              )}
            </div>

            {/* Inline Status Edit Panel */}
            {selected && (
              <Card className="border-amber-300/40 bg-slate-950/95 p-5 shadow-2xl">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-base font-bold text-amber-200">
                    Manage Delivery {selected.trackingId} ({selected.recipientName})
                  </h3>
                  <Button size="sm" variant="ghost" onClick={() => setSelected(null)}>
                    Cancel
                  </Button>
                </div>
                <form onSubmit={handleSaveUpdate} className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="admin-status"
                      className="mb-1 block text-xs font-medium text-slate-300"
                    >
                      Status
                    </label>
                    <select
                      id="admin-status"
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as DeliveryStatus)}
                      className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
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
                      htmlFor="admin-courier"
                      className="mb-1 block text-xs font-medium text-slate-300"
                    >
                      Courier Info
                    </label>
                    <Input
                      id="admin-courier"
                      value={editCourier}
                      onChange={(e) => setEditCourier(e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="admin-location"
                      className="mb-1 block text-xs font-medium text-slate-300"
                    >
                      Location Label
                    </label>
                    <Input
                      id="admin-location"
                      value={editLocation}
                      onChange={(e) => setEditLocation(e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-2 text-xs text-amber-200">
                      <input
                        type="checkbox"
                        checked={editDelayed}
                        onChange={(e) => setEditDelayed(e.target.checked)}
                      />
                      Delayed
                    </label>
                    {editDelayed && (
                      <Input
                        value={editDelayReason}
                        onChange={(e) => setEditDelayReason(e.target.value)}
                        placeholder="Delay reason"
                        className="flex-1"
                        aria-label="Organizer delay reason"
                      />
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <Button type="submit" disabled={saving} variant="gold">
                      {saving ? 'Saving…' : 'Save Organizer Update'}
                    </Button>
                  </div>
                </form>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}
