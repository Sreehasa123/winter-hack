import { Component, type ReactNode, Suspense, lazy, useEffect, useState } from 'react';
import { FAQ } from '../components/landing/FAQ';
import { FeaturesGrid } from '../components/landing/FeaturesGrid';
import { FinalCTA } from '../components/landing/FinalCTA';
import { Hero } from '../components/landing/Hero';
import { HowItWorks } from '../components/landing/HowItWorks';
import { Privacy } from '../components/landing/Privacy';
import { ScrollProgress } from '../components/landing/ScrollProgress';
import { SmartDrawDemo } from '../components/landing/SmartDrawDemo';
import { StickyNav } from '../components/landing/StickyNav';
import { Tradition } from '../components/landing/Tradition';
import { TrustStrip } from '../components/landing/TrustStrip';
import { useIntroTimeline } from '../hooks/useIntroTimeline';
import { useLiteMode } from '../hooks/useLiteMode';
import { playJingle, playSleighBells } from '../lib/sound';
import { useAppStore } from '../store/useAppStore';

const LazyIntroScene = lazy(() => import('../three/IntroScene'));

class SceneFallbackBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function SnowySkeletonLoader() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 flex items-center justify-center bg-gradient-to-b from-[#0B1B3A] via-[#13294B] to-[#081229]"
    >
      <div className="glass-panel rounded-2xl px-5 py-3 text-sm font-medium text-amber-200">
        Santa is on his way...
      </div>
    </div>
  );
}

// Keep reference so tree-shaking never complains when FAQ is rendered inside FinalCTA
void FAQ;

export default function Landing() {
  const { liteMode, isCompact, toggleLiteMode } = useLiteMode();
  const timeline = useIntroTimeline({ disabled: liteMode });
  const snowIntensity = useAppStore((s) => s.snowIntensity);
  const timeOfDay = useAppStore((s) => s.timeOfDay);
  const muted = useAppStore((s) => s.muted);

  const [scrollProgress, setScrollProgress] = useState(0);
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const [smartDrawShuffling, setSmartDrawShuffling] = useState(false);
  const [blockedDemoPair, setBlockedDemoPair] = useState<[string, string] | null>([
    'Alex',
    'Priya',
  ]);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      setScrollProgress(Math.min(1, Math.max(0, window.scrollY / maxScroll)));
      setScrolledPastHero(window.scrollY > window.innerHeight * 0.65);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (liteMode) return;
    if (timeline.phase === 'ARRIVE') {
      playSleighBells(muted);
    } else if (timeline.phase === 'LAND') {
      playJingle(muted);
    }
  }, [liteMode, muted, timeline.phase]);

  return (
    <div className="relative min-h-screen text-[#F8FAFC]">
      {!liteMode && (
        <SceneFallbackBoundary fallback={<SnowySkeletonLoader />}>
          <Suspense fallback={<SnowySkeletonLoader />}>
            <LazyIntroScene
              phase={timeline.phase}
              elapsed={timeline.elapsed}
              scrollProgress={scrollProgress}
              snowIntensity={snowIntensity}
              timeOfDay={timeOfDay}
              isCompact={isCompact}
              smartDrawShuffling={smartDrawShuffling}
              blockedDemoPair={blockedDemoPair}
            />
          </Suspense>
        </SceneFallbackBoundary>
      )}

      <StickyNav
        scrolledPastHero={scrolledPastHero}
        liteMode={liteMode}
        onToggleLite={toggleLiteMode}
        showReplay={!timeline.isPlaying}
        onReplayIntro={() => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          timeline.replay();
        }}
      />

      <ScrollProgress scrollProgress={scrollProgress} />

      <main>
        <Hero
          phase={timeline.phase}
          isPlaying={timeline.isPlaying}
          liteMode={liteMode}
          onSkip={timeline.skip}
          onReplay={() => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            timeline.replay();
          }}
        />

        <Tradition />
        <HowItWorks />
        <SmartDrawDemo
          onShufflingChange={setSmartDrawShuffling}
          onActivePairHighlight={setBlockedDemoPair}
        />
        <Privacy />
        <FeaturesGrid />
        <TrustStrip />
        <FinalCTA />
      </main>
    </div>
  );
}
