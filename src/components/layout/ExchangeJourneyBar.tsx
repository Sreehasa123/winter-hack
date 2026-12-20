import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Gift,
  Heart,
  ListChecks,
  Search,
  Sparkles,
  Truck,
  Users,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '../ui/button';

export interface ExchangeStepDef {
  id: string;
  label: string;
  shortLabel: string;
  segment: string;
  icon: typeof Gift;
}

export const EXCHANGE_STEPS: ExchangeStepDef[] = [
  {
    id: 'wishlist',
    label: '1. Private Wishlist',
    shortLabel: '1. Wishlist',
    segment: 'wishlist',
    icon: ListChecks,
  },
  {
    id: 'admin',
    label: '2. Group & Draw',
    shortLabel: '2. Group & Draw',
    segment: 'admin',
    icon: Users,
  },
  {
    id: 'draw',
    label: '3. My Draw & Letter',
    shortLabel: '3. My Draw',
    segment: 'draw',
    icon: Gift,
  },
  {
    id: 'mystery',
    label: '4. Mystery Detective',
    shortLabel: '4. Mystery',
    segment: 'mystery',
    icon: Search,
  },
  {
    id: 'delivery',
    label: '5. Gift Delivery',
    shortLabel: '5. Delivery',
    segment: 'delivery',
    icon: Truck,
  },
  {
    id: 'memories',
    label: '6. Memories & Gifts',
    shortLabel: '6. Memories',
    segment: 'memories',
    icon: Heart,
  },
  {
    id: 'memory-wall',
    label: '7. Memory Wall',
    shortLabel: '7. Memory Wall',
    segment: 'memory-wall',
    icon: Camera,
  },
];

export function parseExchangeRoute(pathname: string): {
  exchangeId: string;
  segment: string;
  currentIndex: number;
} | null {
  const match = /^\/exchange\/([^/]+)\/([^/]+)$/.exec(pathname);
  if (!match) return null;
  const exchangeId = decodeURIComponent(match[1]!);
  const segment = match[2]!;
  const currentIndex = EXCHANGE_STEPS.findIndex((s) => s.segment === segment);
  return { exchangeId, segment, currentIndex };
}

export function ExchangeJourneyBar() {
  const location = useLocation();
  const parsed = parseExchangeRoute(location.pathname);
  if (!parsed) return null;

  const { exchangeId, segment, currentIndex } = parsed;
  const nextStep =
    currentIndex >= 0 && currentIndex < EXCHANGE_STEPS.length - 1
      ? EXCHANGE_STEPS[currentIndex + 1]!
      : null;

  return (
    <nav
      aria-label="Exchange sequential step navigation"
      className="border-b border-white/10 bg-[#0B1B3A]/85 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {EXCHANGE_STEPS.map((step, idx) => {
            const Icon = step.icon;
            const isCurrent = step.segment === segment;
            const isDone = currentIndex > idx;
            return (
              <Link
                key={step.id}
                to={`/exchange/${encodeURIComponent(exchangeId)}/${step.segment}`}
                aria-current={isCurrent ? 'step' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                  isCurrent
                    ? 'bg-[#B3202A] text-white shadow ring-1 ring-[#F5C542]/60'
                    : isDone
                      ? 'bg-[#0F5132]/75 text-emerald-100 hover:bg-[#0F5132]'
                      : 'bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 text-[#F5C542]" aria-hidden="true" />
                <span>{step.shortLabel}</span>
              </Link>
            );
          })}

          <Link
            to={`/exchange/${encodeURIComponent(exchangeId)}/deliveries-admin`}
            aria-current={segment === 'deliveries-admin' ? 'step' : undefined}
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
              segment === 'deliveries-admin'
                ? 'bg-[#B3202A] text-white shadow'
                : 'border border-white/15 bg-white/5 text-amber-200 hover:bg-white/15'
            }`}
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Host Deliveries
          </Link>
        </div>

        {nextStep && (
          <Link to={`/exchange/${encodeURIComponent(exchangeId)}/${nextStep.segment}`}>
            <Button size="sm" variant="gold">
              Next: {nextStep.shortLabel}
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        )}
      </div>
    </nav>
  );
}

export function ExchangeStepFooter() {
  const location = useLocation();
  const parsed = parseExchangeRoute(location.pathname);
  if (!parsed) return null;

  const { exchangeId, currentIndex } = parsed;
  if (currentIndex === -1) return null;

  const prevStep = currentIndex > 0 ? EXCHANGE_STEPS[currentIndex - 1]! : null;
  const nextStep =
    currentIndex < EXCHANGE_STEPS.length - 1 ? EXCHANGE_STEPS[currentIndex + 1]! : null;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-4">
        <div>
          {prevStep ? (
            <Link to={`/exchange/${encodeURIComponent(exchangeId)}/${prevStep.segment}`}>
              <Button variant="outline">
                <ArrowLeft className="h-4 w-4" />
                Previous: {prevStep.label}
              </Button>
            </Link>
          ) : (
            <Link to="/dashboard">
              <Button variant="ghost">
                <ArrowLeft className="h-4 w-4" />
                All Exchanges
              </Button>
            </Link>
          )}
        </div>

        <div className="text-xs text-slate-300">
          Step {currentIndex + 1} of {EXCHANGE_STEPS.length}
        </div>

        <div>
          {nextStep ? (
            <Link to={`/exchange/${encodeURIComponent(exchangeId)}/${nextStep.segment}`}>
              <Button variant="gold">
                Continue to {nextStep.label}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          ) : (
            <Link to="/dashboard">
              <Button variant="secondary">Finish & Return to Dashboard</Button>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
