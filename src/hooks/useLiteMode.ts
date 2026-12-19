import { useEffect, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { useReducedMotion } from './useReducedMotion';

export function isLowEndDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const cores = navigator.hardwareConcurrency ?? 8;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  return cores <= 4 || memory <= 4;
}

export function isCompactViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768;
}

export function useLiteMode() {
  const reducedMotion = useReducedMotion();
  const liteMode = useAppStore((s) => s.liteMode);
  const setLiteMode = useAppStore((s) => s.setLiteMode);
  const [compact, setCompact] = useState<boolean>(isCompactViewport);

  useEffect(() => {
    if (reducedMotion || isLowEndDevice()) {
      setLiteMode(true);
    }
  }, [reducedMotion, setLiteMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setCompact(isCompactViewport());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return {
    liteMode: liteMode || reducedMotion,
    reducedMotion,
    isCompact: compact,
    toggleLiteMode: () => setLiteMode(!liteMode),
    setLiteMode,
  };
}
