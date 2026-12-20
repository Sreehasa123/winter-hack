import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Clock, MapPin, Navigation, PackageCheck, Shield } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { PublicDeliveryView } from '../../../amplify/functions/shared/types';
import { DELIVERY_STATUS_LABELS } from '../../../amplify/functions/shared/deliveryEngine';
import { Badge } from '../ui/badge';

interface DeliveryMapProps {
  delivery: PublicDeliveryView;
}

export function DeliveryMap({ delivery }: DeliveryMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const waypoints = delivery.routeWaypoints ?? [];
  const startCoord = waypoints[0] ?? delivery.currentLocation;
  const endCoord = waypoints[waypoints.length - 1] ?? delivery.currentLocation;
  const currentCoord = delivery.currentLocation;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    try {
      const map = L.map(el, {
        center: [currentCoord.lat, currentCoord.lng],
        zoom: 4,
        scrollWheelZoom: false,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(map);

      const group = L.layerGroup().addTo(map);
      mapRef.current = map;
      layerGroupRef.current = group;
    } catch {
      // Fallback safely in non-DOM/jsdom test environments without throwing
    }

    return () => {
      try {
        mapRef.current?.stop();
        mapRef.current?.remove();
      } catch {
        // Ignore cleanup errors
      }
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // Initialize map container once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    try {
      group.clearLayers();

      const fullLatLngs: [number, number][] = waypoints.map((w) => [w.lat, w.lng]);
      if (fullLatLngs.length >= 2) {
        L.polyline(fullLatLngs, {
          color: '#f5c451',
          weight: 3,
          dashArray: '8 8',
          opacity: 0.75,
        }).addTo(group);

        L.polyline(
          [
            [startCoord.lat, startCoord.lng],
            [currentCoord.lat, currentCoord.lng],
          ],
          {
            color: delivery.isDelayed ? '#f97316' : '#22c55e',
            weight: 4,
            opacity: 0.95,
          },
        ).addTo(group);
      }

      const pickupIcon = L.divIcon({
        className: 'delivery-pickup-pin',
        html: '<div style="width:28px;height:28px;border-radius:9999px;background:#1e293b;border:2px solid #f5c451;display:flex;align-items:center;justify-content:center;font-size:14px;box-shadow:0 4px 12px rgba(0,0,0,.45);">🎅</div>',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const destIcon = L.divIcon({
        className: 'delivery-dest-pin',
        html: '<div style="width:28px;height:28px;border-radius:9999px;background:#14532d;border:2px solid #4ade80;display:flex;align-items:center;justify-content:center;font-size:14px;box-shadow:0 4px 12px rgba(0,0,0,.45);">🏠</div>',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const giftIcon = L.divIcon({
        className: 'delivery-gift-pin',
        html: `<div style="width:36px;height:36px;border-radius:9999px;background:${
          delivery.isDelayed ? '#ea580c' : '#d93b47'
        };border:2px solid #fde68a;display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 0 18px rgba(245,196,81,.75);animation:pulse 1.6s infinite;">🎁</div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });

      L.marker([startCoord.lat, startCoord.lng], { icon: pickupIcon })
        .bindPopup(`<strong>Pickup Hub:</strong> ${delivery.pickup.label}`)
        .addTo(group);

      L.marker([endCoord.lat, endCoord.lng], { icon: destIcon })
        .bindPopup(`<strong>Destination:</strong> ${delivery.destination.label}`)
        .addTo(group);

      L.marker([currentCoord.lat, currentCoord.lng], { icon: giftIcon, zIndexOffset: 500 })
        .bindPopup(
          `<strong>${DELIVERY_STATUS_LABELS[delivery.status]}</strong><br/>${currentCoord.label}<br/>Courier: ${delivery.courierName}`,
        )
        .addTo(group);

      if (fullLatLngs.length >= 2) {
        const bounds = L.latLngBounds(fullLatLngs);
        map.fitBounds(bounds.pad(0.25), { animate: false });
      } else {
        map.setView([currentCoord.lat, currentCoord.lng], 5, { animate: false });
      }
    } catch {
      // Ignore Leaflet layout errors in headless/test environments
    }
  }, [
    waypoints,
    startCoord.lat,
    startCoord.lng,
    endCoord.lat,
    endCoord.lng,
    currentCoord.lat,
    currentCoord.lng,
    delivery.pickup.label,
    delivery.destination.label,
    delivery.status,
    delivery.courierName,
    delivery.isDelayed,
  ]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={delivery.mode === 'DEMO_MODE' ? 'gold' : 'green'}>
            {delivery.mode === 'DEMO_MODE'
              ? 'DEMO MODE • Simulated Delivery Route'
              : 'Live Tracking Sync'}
          </Badge>
          <span className="inline-flex items-center gap-1 text-xs text-slate-300">
            <Shield className="h-3.5 w-3.5 text-emerald-400" />
            Secret Santa origin hub anonymized
          </span>
        </div>
        <span className="text-xs font-mono text-amber-200">{delivery.trackingId}</span>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-amber-300/25 bg-slate-950/90 shadow-xl">
        <div
          ref={containerRef}
          data-testid="delivery-leaflet-map"
          aria-label="Interactive gift delivery route map"
          className="h-64 w-full sm:h-80"
        />

        {/* Subtle overlay legend */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap gap-2 rounded-xl border border-white/15 bg-slate-950/85 px-3 py-1.5 text-[11px] text-slate-200 backdrop-blur-md">
          <span>🎅 {delivery.pickup.label}</span>
          <span className="text-amber-300">→</span>
          <span className="font-semibold text-amber-200">🎁 {currentCoord.label}</span>
          <span className="text-emerald-300">→</span>
          <span>🏠 {delivery.destination.label}</span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Navigation className="h-3.5 w-3.5 text-amber-300" />
            Last Location Update
          </div>
          <p className="mt-1 text-sm font-medium text-white">{currentCoord.label}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {currentCoord.lat.toFixed(2)}°, {currentCoord.lng.toFixed(2)}° •{' '}
            {new Date(delivery.updatedAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Clock className="h-3.5 w-3.5 text-emerald-300" />
            Estimated Arrival
          </div>
          <p className="mt-1 text-sm font-medium text-white">
            {new Date(delivery.estimatedArrival).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Courier: {delivery.courierName}
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            {delivery.status === 'DELIVERED' ? (
              <PackageCheck className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <MapPin className="h-3.5 w-3.5 text-rose-300" />
            )}
            Route Progress
          </div>
          <p className="mt-1 text-sm font-medium text-white">
            {delivery.progressPercent}% ({DELIVERY_STATUS_LABELS[delivery.status]})
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Destination: {delivery.destination.label}
          </p>
        </div>
      </div>
    </div>
  );
}
