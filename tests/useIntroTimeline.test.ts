import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  INTRO_SESSION_KEY,
  phaseForElapsed,
  useIntroTimeline,
} from '../src/hooks/useIntroTimeline';

describe('useIntroTimeline', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('progresses through phases in exact beat order', () => {
    expect(phaseForElapsed(0.0)).toBe('ARRIVE');
    expect(phaseForElapsed(3.4)).toBe('ARRIVE');
    expect(phaseForElapsed(3.6)).toBe('LAND');
    expect(phaseForElapsed(5.1)).toBe('STEP_DOWN');
    expect(phaseForElapsed(7.0)).toBe('POUR');
    expect(phaseForElapsed(9.8)).toBe('TITLE');
    expect(phaseForElapsed(11.0)).toBe('IDLE');

    const { result } = renderHook(() => useIntroTimeline());
    expect(result.current.phase).toBe('ARRIVE');
    expect(result.current.isPlaying).toBe(true);

    act(() => result.current.advanceBy(3.6));
    expect(result.current.phase).toBe('LAND');

    act(() => result.current.advanceBy(1.6));
    expect(result.current.phase).toBe('STEP_DOWN');

    act(() => result.current.advanceBy(2.0));
    expect(result.current.phase).toBe('POUR');

    act(() => result.current.advanceBy(2.6));
    expect(result.current.phase).toBe('TITLE');

    act(() => result.current.advanceBy(1.5));
    expect(result.current.phase).toBe('IDLE');
    expect(result.current.isPlaying).toBe(false);
    expect(window.sessionStorage.getItem(INTRO_SESSION_KEY)).toBe('1');
  });

  it('skips immediately to IDLE and persists sessionStorage flag', () => {
    const { result } = renderHook(() => useIntroTimeline());
    expect(result.current.phase).toBe('ARRIVE');

    act(() => result.current.skip());

    expect(result.current.phase).toBe('IDLE');
    expect(result.current.isPlaying).toBe(false);
    expect(window.sessionStorage.getItem(INTRO_SESSION_KEY)).toBe('1');
  });

  it('does not auto-replay in the same session, and supports manual replay()', () => {
    window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');

    const { result } = renderHook(() => useIntroTimeline());
    expect(result.current.phase).toBe('IDLE');
    expect(result.current.hasPlayed).toBe(true);

    act(() => result.current.replay());
    expect(result.current.phase).toBe('ARRIVE');
    expect(result.current.isPlaying).toBe(true);
  });
});
