import { AlertTriangle, CheckCircle2, Clock, MapPin, Package, Truck } from 'lucide-react';
import {
  DELIVERY_STATUS_LABELS,
  DELIVERY_STATUS_ORDER,
} from '../../../amplify/functions/shared/deliveryEngine';
import type { PublicDeliveryView } from '../../../amplify/functions/shared/types';
import { Badge } from '../ui/badge';

interface DeliveryTimelineProps {
  delivery: PublicDeliveryView;
}

export function DeliveryTimeline({ delivery }: DeliveryTimelineProps) {
  const currentIdx = DELIVERY_STATUS_ORDER.indexOf(delivery.status);

  return (
    <div className="space-y-5">
      {delivery.isDelayed && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-400/40 bg-amber-500/15 p-3.5 text-amber-100"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
          <div>
            <p className="text-sm font-semibold">Delivery Delay Notice</p>
            <p className="text-xs text-amber-200/90">
              {delivery.delayReason ?? 'Holiday weather or courier hub delay reported.'}
            </p>
          </div>
        </div>
      )}

      {/* Progress bar */}
      <div>
        <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
          <span className="font-medium text-white">Delivery Milestone Progress</span>
          <span className="font-semibold text-amber-300">{delivery.progressPercent}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 transition-all duration-500"
            style={{ width: `${delivery.progressPercent}%` }}
          />
        </div>
      </div>

      {/* 6-step milestone grid */}
      <ol className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Delivery stages">
        {DELIVERY_STATUS_ORDER.map((stage, idx) => {
          const isCompleted = idx < currentIdx || (idx === currentIdx && stage === 'DELIVERED');
          const isCurrent = idx === currentIdx && stage !== 'DELIVERED';
          const label = DELIVERY_STATUS_LABELS[stage];

          return (
            <li
              key={stage}
              data-stage={stage}
              data-active={idx <= currentIdx ? 'true' : 'false'}
              className={`flex items-center gap-3 rounded-xl border p-3 transition-all ${
                isCompleted
                  ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-100'
                  : isCurrent
                    ? 'border-amber-300/60 bg-amber-500/15 text-amber-50 shadow-md shadow-amber-500/10'
                    : 'border-white/10 bg-slate-900/50 text-slate-400'
              }`}
            >
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${
                  isCompleted
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                    : isCurrent
                      ? 'border-amber-300 bg-amber-400/20 text-amber-200 animate-pulse'
                      : 'border-slate-700 bg-slate-800 text-slate-500'
                }`}
              >
                {isCompleted ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : isCurrent ? (
                  <Truck className="h-4 w-4" />
                ) : (
                  <Package className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold">
                  {idx + 1}. {label}
                </p>
                <p className="text-[11px] opacity-80">
                  {isCompleted ? 'Completed' : isCurrent ? 'Current Stage' : 'Pending'}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      {/* Chronological Delivery History */}
      <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-sm font-semibold text-white">Delivery History Log</h4>
          <Badge variant="default">{delivery.history.length} update(s)</Badge>
        </div>
        <div className="space-y-3">
          {[...delivery.history].reverse().map((entry) => (
            <div
              key={entry.id}
              className="flex flex-col gap-1 border-l-2 border-amber-300/40 pl-3 text-xs sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-amber-200">
                    {DELIVERY_STATUS_LABELS[entry.status]}
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-300">
                    <MapPin className="h-3 w-3 text-emerald-300" />
                    {entry.locationLabel}
                  </span>
                </div>
                <p className="mt-0.5 text-slate-400">{entry.note}</p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-400">
                <Clock className="h-3 w-3" />
                {new Date(entry.timestamp).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
