import { Component, type ReactNode, Suspense, lazy } from 'react';
import type { ParticipantRecord } from '../../../amplify/functions/shared/types';
import { useAppStore } from '../../store/useAppStore';

const LazyScene = lazy(() => import('../../three/Scene'));

interface SceneCanvasProps {
  participants?: Omit<ParticipantRecord, 'email'>[];
}

class WebGLErrorBoundary extends Component<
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

function StaticFestiveBackdrop({ timeOfDay }: { timeOfDay: 'dusk' | 'day' }) {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 overflow-hidden"
      style={{
        background:
          timeOfDay === 'day'
            ? 'radial-gradient(circle at 30% 20%, #60a5fa 0%, #1e3a8a 55%, #0b132b 100%)'
            : 'radial-gradient(circle at 50% 15%, #1c2541 0%, #0b132b 65%, #060916 100%)',
      }}
    >
      <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-slate-200/15 to-transparent" />
      <div className="absolute left-12 top-16 h-2 w-2 rounded-full bg-amber-300/70 blur-[1px]" />
      <div className="absolute right-24 top-28 h-2.5 w-2.5 rounded-full bg-rose-400/60 blur-[1px]" />
      <div className="absolute left-1/3 top-24 h-1.5 w-1.5 rounded-full bg-emerald-300/70 blur-[1px]" />
    </div>
  );
}

export function SceneCanvas({ participants = [] }: SceneCanvasProps) {
  const liteMode = useAppStore((s) => s.liteMode);
  const timeOfDay = useAppStore((s) => s.timeOfDay);

  const fallback = <StaticFestiveBackdrop timeOfDay={timeOfDay} />;

  if (liteMode) {
    return fallback;
  }

  return (
    <div className="fixed inset-0 -z-10" aria-hidden="true">
      <WebGLErrorBoundary fallback={fallback}>
        <Suspense fallback={fallback}>
          <LazyScene participants={participants} />
        </Suspense>
      </WebGLErrorBoundary>
    </div>
  );
}
