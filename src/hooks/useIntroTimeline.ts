import { useCallback, useEffect, useRef, useState } from 'react';

export type IntroPhase = 'ARRIVE' | 'LAND' | 'STEP_DOWN' | 'POUR' | 'TITLE' | 'IDLE';

export const INTRO_SESSION_KEY = 'secret_santa_intro_played_v1';

export const PHASE_TIMINGS = {
  ARRIVE_END: 3.5,
  LAND_END: 5.0,
  STEP_DOWN_END: 6.5,
  POUR_END: 9.5,
  TITLE_END: 11.0,
} as const;

export function phaseForElapsed(elapsedSec: number): IntroPhase {
  if (elapsedSec < PHASE_TIMINGS.ARRIVE_END) return 'ARRIVE';
  if (elapsedSec < PHASE_TIMINGS.LAND_END) return 'LAND';
  if (elapsedSec < PHASE_TIMINGS.STEP_DOWN_END) return 'STEP_DOWN';
  if (elapsedSec < PHASE_TIMINGS.POUR_END) return 'POUR';
  if (elapsedSec < PHASE_TIMINGS.TITLE_END) return 'TITLE';
  return 'IDLE';
}

function hasPlayedInSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(INTRO_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function markPlayedInSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
  } catch {
    // Ignore storage restriction
  }
}

export interface UseIntroTimelineOptions {
  disabled?: boolean;
}

export interface IntroTimelineState {
  phase: IntroPhase;
  elapsed: number;
  isPlaying: boolean;
  hasPlayed: boolean;
  skip: () => void;
  replay: () => void;
  advanceBy: (deltaSec: number) => void;
}

export function useIntroTimeline(options: UseIntroTimelineOptions = {}): IntroTimelineState {
  const { disabled = false } = options;

  const [alreadyPlayed, setAlreadyPlayed] = useState<boolean>(() =>
    disabled ? true : hasPlayedInSession(),
  );
  const [elapsed, setElapsed] = useState<number>(() =>
    disabled || hasPlayedInSession() ? PHASE_TIMINGS.TITLE_END : 0,
  );
  const [phase, setPhase] = useState<IntroPhase>(() =>
    disabled || hasPlayedInSession() ? 'IDLE' : 'ARRIVE',
  );
  const elapsedRef = useRef(elapsed);
  elapsedRef.current = elapsed;

  const skip = useCallback(() => {
    markPlayedInSession();
    setAlreadyPlayed(true);
    elapsedRef.current = PHASE_TIMINGS.TITLE_END;
    setElapsed(PHASE_TIMINGS.TITLE_END);
    setPhase('IDLE');
  }, []);

  const replay = useCallback(() => {
    if (disabled) return;
    elapsedRef.current = 0;
    setElapsed(0);
    setPhase('ARRIVE');
    setAlreadyPlayed(false);
  }, [disabled]);

  const advanceBy = useCallback(
    (deltaSec: number) => {
      if (disabled || phase === 'IDLE') return;
      const next = Math.min(PHASE_TIMINGS.TITLE_END, elapsedRef.current + Math.max(0, deltaSec));
      elapsedRef.current = next;
      const nextPhase = phaseForElapsed(next);
      setElapsed(next);
      setPhase(nextPhase);
      if (nextPhase === 'IDLE') {
        markPlayedInSession();
        setAlreadyPlayed(true);
      }
    },
    [disabled, phase],
  );

  useEffect(() => {
    if (disabled) {
      skip();
    }
  }, [disabled, skip]);

  useEffect(() => {
    if (disabled || phase === 'IDLE') return;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      const next = Math.min(PHASE_TIMINGS.TITLE_END, elapsedRef.current + dt);
      elapsedRef.current = next;
      const nextPhase = phaseForElapsed(next);
      setElapsed(next);
      setPhase(nextPhase);

      if (nextPhase === 'IDLE') {
        markPlayedInSession();
        setAlreadyPlayed(true);
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [disabled, phase]);

  return {
    phase,
    elapsed,
    isPlaying: phase !== 'IDLE',
    hasPlayed: alreadyPlayed,
    skip,
    replay,
    advanceBy,
  };
}
