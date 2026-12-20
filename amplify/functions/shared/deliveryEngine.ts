import type {
  DeliveryCoordinate,
  DeliveryRecord,
  DeliveryStatus,
  ParticipantRecord,
  PublicDeliveryView,
} from './types';

export const DELIVERY_STATUS_ORDER: DeliveryStatus[] = [
  'GIFT_PREPARED',
  'GIFT_PACKED',
  'GIFT_DISPATCHED',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = {
  GIFT_PREPARED: 'Gift Prepared',
  GIFT_PACKED: 'Gift Packed',
  GIFT_DISPATCHED: 'Gift Dispatched',
  IN_TRANSIT: 'In Transit',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
};

export const DELIVERY_STATUS_PROGRESS: Record<DeliveryStatus, number> = {
  GIFT_PREPARED: 10,
  GIFT_PACKED: 25,
  GIFT_DISPATCHED: 45,
  IN_TRANSIT: 70,
  OUT_FOR_DELIVERY: 90,
  DELIVERED: 100,
};

// City-level regional hubs only (never street addresses)
const CITY_HUBS: Record<string, { lat: number; lng: number }> = {
  seattle: { lat: 47.6062, lng: -122.3321 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  london: { lat: 51.5072, lng: -0.1276 },
  tokyo: { lat: 35.6762, lng: 139.6503 },
  toronto: { lat: 43.6532, lng: -79.3832 },
  'new york': { lat: 40.7128, lng: -74.006 },
  'san francisco': { lat: 37.7749, lng: -122.4194 },
  paris: { lat: 48.8566, lng: 2.3522 },
  oslo: { lat: 59.9139, lng: 10.7522 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  delhi: { lat: 28.6139, lng: 77.209 },
  hyderabad: { lat: 17.385, lng: 78.4867 },
  sydney: { lat: -33.8688, lng: 151.2093 },
  singapore: { lat: 1.3521, lng: 103.8198 },
};

export function resolveCityHub(city: string, labelOverride?: string): DeliveryCoordinate {
  const key = city.trim().toLowerCase();
  const known = CITY_HUBS[key];
  if (known) {
    return {
      lat: known.lat,
      lng: known.lng,
      label: labelOverride ?? `${city.trim()} Regional Hub`,
    };
  }
  // Deterministic fallback hash for any custom city name
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) % 10_000;
  }
  const lat = Number((((hash % 90) - 40) + 0.25).toFixed(4));
  const lng = Number((((Math.floor(hash / 90) % 200) - 100) + 0.45).toFixed(4));
  return {
    lat,
    lng,
    label: labelOverride ?? `${city.trim() || 'Holiday'} Regional Hub`,
  };
}

export function buildRouteWaypoints(
  pickup: DeliveryCoordinate,
  destination: DeliveryCoordinate,
): DeliveryCoordinate[] {
  const steps = 5;
  const points: DeliveryCoordinate[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Slight arc offset so route looks natural on map
    const arc = Math.sin(t * Math.PI) * 3.5;
    const lat = Number((pickup.lat + (destination.lat - pickup.lat) * t + arc).toFixed(4));
    const lng = Number((pickup.lng + (destination.lng - pickup.lng) * t).toFixed(4));
    const label =
      i === 0
        ? pickup.label
        : i === steps
          ? destination.label
          : `North Pole Air Corridor Relay #${i}`;
    points.push({ lat, lng, label });
  }
  return points;
}

export function interpolateAlongRoute(
  waypoints: DeliveryCoordinate[],
  progressPercent: number,
  customLabel?: string,
): DeliveryCoordinate {
  if (waypoints.length === 0) {
    return { lat: 0, lng: 0, label: customLabel ?? 'Transit Hub' };
  }
  if (waypoints.length === 1 || progressPercent <= 0) {
    const first = waypoints[0]!;
    return { ...first, label: customLabel ?? first.label };
  }
  if (progressPercent >= 100) {
    const last = waypoints[waypoints.length - 1]!;
    return { ...last, label: customLabel ?? last.label };
  }

  const clamped = Math.max(0, Math.min(100, progressPercent)) / 100;
  const scaled = clamped * (waypoints.length - 1);
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  const a = waypoints[idx]!;
  const b = waypoints[Math.min(waypoints.length - 1, idx + 1)]!;

  return {
    lat: Number((a.lat + (b.lat - a.lat) * frac).toFixed(4)),
    lng: Number((a.lng + (b.lng - a.lng) * frac).toFixed(4)),
    label: customLabel ?? (frac < 0.5 ? a.label : b.label),
  };
}

export function generateTrackingId(exchangeId: string, index: number): string {
  const prefix = exchangeId
    .replace(/[^a-z0-9]/gi, '')
    .toUpperCase()
    .slice(0, 4)
    .padEnd(4, 'X');
  const num = String(1001 + index * 137).slice(-4);
  return `SSS-${prefix}-${num}`;
}

export function createInitialDeliveryRecord(params: {
  exchangeId: string;
  exchangeDate: string;
  giver: Pick<ParticipantRecord, 'userId' | 'displayName' | 'city'>;
  recipient: Pick<ParticipantRecord, 'userId' | 'displayName' | 'city'>;
  index: number;
  mode: 'DEMO_MODE' | 'LIVE_CARRIER';
  initialStatus?: DeliveryStatus;
}): DeliveryRecord {
  const {
    exchangeId,
    exchangeDate,
    giver,
    recipient,
    index,
    mode,
    initialStatus = 'GIFT_PREPARED',
  } = params;

  const trackingId = generateTrackingId(exchangeId, index);
  const pickup = resolveCityHub(giver.city, 'Secret Santa Dispatch Hub');
  const destination = resolveCityHub(recipient.city, `${recipient.city} Delivery Hub`);
  const routeWaypoints = buildRouteWaypoints(pickup, destination);
  const progressPercent = DELIVERY_STATUS_PROGRESS[initialStatus];
  const currentLocation = interpolateAlongRoute(routeWaypoints, progressPercent);
  const now = new Date().toISOString();

  return {
    id: `${exchangeId}#${trackingId}`,
    trackingId,
    exchangeId,
    giverId: giver.userId,
    recipientId: recipient.userId,
    recipientName: recipient.displayName,
    status: initialStatus,
    progressPercent,
    pickup,
    destination,
    currentLocation,
    routeWaypoints,
    courierName: mode === 'DEMO_MODE' ? 'North Pole Sleigh Express (DEMO)' : 'Holiday Express Courier',
    estimatedArrival: exchangeDate,
    isDelayed: false,
    recipientConfirmed: false,
    mode,
    history: [
      {
        id: `hist-${Date.now()}-${index}`,
        status: initialStatus,
        locationLabel: currentLocation.label,
        note: `Shipment initialized (${DELIVERY_STATUS_LABELS[initialStatus]}).`,
        coordinates: currentLocation,
        timestamp: now,
      },
    ],
    updatedAt: now,
  };
}

export function toPublicDeliveryView(
  record: DeliveryRecord,
  role: 'RECIPIENT' | 'GIVER' | 'ORGANIZER',
  options?: { hideGifteeName?: boolean },
): PublicDeliveryView {
  const safeRecipientName =
    role === 'GIVER' && options?.hideGifteeName
      ? 'Secret Giftee (Locked)'
      : record.recipientName;

  // Never expose giverId or Santa's personal origin city to recipients or organizer table
  const safePickup: DeliveryCoordinate =
    role === 'RECIPIENT' || role === 'ORGANIZER'
      ? {
          lat: record.pickup.lat,
          lng: record.pickup.lng,
          label: 'Secret Santa Dispatch Hub (Protected)',
        }
      : record.pickup;

  return {
    id: record.id,
    trackingId: record.trackingId,
    exchangeId: record.exchangeId,
    role,
    recipientName: safeRecipientName,
    status: record.status,
    progressPercent: record.progressPercent,
    pickup: safePickup,
    destination: record.destination,
    currentLocation: record.currentLocation,
    routeWaypoints: record.routeWaypoints,
    courierName: record.courierName,
    estimatedArrival: record.estimatedArrival,
    isDelayed: record.isDelayed,
    delayReason: record.delayReason,
    recipientConfirmed: record.recipientConfirmed,
    recipientConfirmedAt: record.recipientConfirmedAt,
    recipientFeedback: record.recipientFeedback,
    mode: record.mode,
    history: record.history,
    updatedAt: record.updatedAt,
  };
}
