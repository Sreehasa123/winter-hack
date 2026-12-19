import { motion } from 'framer-motion';
import { ArrowDown, ArrowRight, FastForward, Gift, RotateCcw } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import type { IntroPhase } from '../../hooks/useIntroTimeline';
import { useAppStore } from '../../store/useAppStore';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

interface HeroProps {
  phase: IntroPhase;
  isPlaying: boolean;
  liteMode: boolean;
  onSkip: () => void;
  onReplay: () => void;
}

function LiteSnowAndIllustration() {
  const flakes = Array.from({ length: 18 }, (_, i) => ({
    left: `${(i * 19 + 5) % 96}%`,
    delay: `${(i % 6) * 1.1}s`,
    duration: `${7 + (i % 5) * 1.6}s`,
    size: 4 + (i % 4) * 2,
  }));

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-to-b from-[#0B1B3A] via-[#13294B] to-[#081229]"
    >
      {/* CSS-animated snow for Lite mode */}
      {flakes.map((f, idx) => (
        <span
          key={idx}
          className="css-snowflake absolute -top-6 rounded-full bg-white/75"
          style={{
            left: f.left,
            width: `${f.size}px`,
            height: `${f.size}px`,
            animationDelay: f.delay,
            animationDuration: f.duration,
          }}
        />
      ))}

      {/* Illustrated SVG Snowy Dusk Village & Sleigh */}
      <svg
        viewBox="0 0 1200 500"
        className="absolute bottom-0 left-0 w-full opacity-45"
        preserveAspectRatio="xMidYMax slice"
      >
        <circle cx="960" cy="110" r="46" fill="#F5C542" opacity="0.28" />
        <path
          d="M0 430 Q300 370 600 415 T1200 400 L1200 500 L0 500 Z"
          fill="#e2e8f0"
          opacity="0.18"
        />
        <polygon points="140,420 185,300 230,420" fill="#0F5132" />
        <polygon points="210,425 260,280 310,425" fill="#146c43" />
        <polygon points="940,420 990,290 1040,420" fill="#0F5132" />
        <rect x="760" y="345" width="90" height="75" rx="6" fill="#B3202A" />
        <polygon points="750,350 805,295 860,350" fill="#F8FAFC" />
        <rect x="792" y="370" width="26" height="26" rx="3" fill="#F5C542" />
      </svg>
    </div>
  );
}

export function Hero({ phase, isPlaying, liteMode, onSkip, onReplay }: HeroProps) {
  const user = useAppStore((s) => s.user);
  const showTitleFull = liteMode || phase === 'TITLE' || phase === 'IDLE';

  useEffect(() => {
    if (liteMode || !isPlaying) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onSkip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPlaying, liteMode, onSkip]);

  return (
    <section
      id="hero"
      className="relative flex min-h-screen flex-col items-center justify-center px-4 pb-16 pt-24 text-center"
    >
      {liteMode && <LiteSnowAndIllustration />}

      {/* Skip control fixed on right side */}
      {!liteMode && isPlaying && (
        <div className="fixed right-4 top-1/2 z-40 -translate-y-1/2">
          <Button
            size="sm"
            variant="outline"
            onClick={onSkip}
            aria-label="Skip intro"
            className="border-amber-300/60 bg-[#0B1B3A]/85 text-amber-200 shadow-xl backdrop-blur hover:border-[#F5C542]"
          >
            <FastForward className="h-3.5 w-3.5" aria-hidden="true" /> Skip intro
          </Button>
        </div>
      )}

      <motion.div
        initial={false}
        animate={{
          opacity: showTitleFull ? 1 : 0.72,
          y: showTitleFull ? 0 : 12,
        }}
        transition={{ duration: 0.7 }}
        className="glass-panel mx-auto max-w-3xl rounded-3xl px-6 py-8 sm:px-10 sm:py-11"
      >
        <Badge variant="gold" className="mb-4">
          {isPlaying && !liteMode
            ? `North Pole Arrival • ${phase.replace('_', ' ')}`
            : 'Cross-City Christmas Gift Exchange'}
        </Badge>

        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-6xl">
          <span className="text-shimmer-gold">Secret Santa, Sorted</span>
        </h1>

        <p className="mx-auto mt-4 max-w-xl text-base text-slate-100 sm:text-xl">
          Draw names. Keep secrets. Spread joy.
        </p>

        {/* CTAs remain reachable via Tab at all times */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
          <Link to={user ? '/create' : '/auth'}>
            <Button
              size="lg"
              variant="primary"
              className="transition-transform hover:scale-[1.03] active:scale-[0.98]"
            >
              <Gift className="h-5 w-5 text-[#F5C542]" />
              Start a Secret Santa
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>

          <Link to="/join">
            <Button size="lg" variant="outline" className="transition-transform hover:scale-[1.03]">
              Join with a code
            </Button>
          </Link>

          {!liteMode && !isPlaying && (
            <Button
              size="lg"
              variant="ghost"
              onClick={onReplay}
              aria-label="Replay 3D opening sequence"
            >
              <RotateCcw className="h-4 w-4 text-[#F5C542]" />
              Replay intro
            </Button>
          )}
        </div>
      </motion.div>

      <a
        href="#tradition"
        className="mt-10 inline-flex flex-col items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium text-slate-200 hover:text-[#F5C542]"
      >
        <span>Scroll to see how it works</span>
        <ArrowDown className="h-4 w-4 animate-bounce text-[#F5C542]" />
      </a>
    </section>
  );
}
