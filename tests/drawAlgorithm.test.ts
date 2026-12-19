import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  checkFeasibility,
  DrawInfeasibleError,
  generateDraw,
  isValidDraw,
} from '../amplify/functions/shared/drawAlgorithm';
import type { ForbiddenPairInput } from '../amplify/functions/shared/types';

function isSingleCycle(assignments: Record<string, string>): boolean {
  const keys = Object.keys(assignments);
  if (keys.length === 0) return false;
  const visited = new Set<string>();
  let curr = keys[0]!;
  for (let i = 0; i < keys.length; i++) {
    if (visited.has(curr)) return false;
    visited.add(curr);
    curr = assignments[curr]!;
  }
  return visited.size === keys.length && curr === keys[0];
}

describe('drawAlgorithm', () => {
  it('rejects fewer than 3 participants', () => {
    const res = checkFeasibility(['a', 'b'], []);
    expect(res.feasible).toBe(false);
    expect(() => generateDraw(['a', 'b'], [])).toThrow(DrawInfeasibleError);
  });

  it('detects Hall condition infeasibility cleanly', () => {
    // 4 participants where a, b, c can only give to d (3 givers competing for 1 receiver)
    const ids = ['a', 'b', 'c', 'd'];
    const pairs: ForbiddenPairInput[] = [
      { userAId: 'a', userBId: 'b' },
      { userAId: 'a', userBId: 'c' },
      { userAId: 'b', userBId: 'c' },
    ];
    const check = checkFeasibility(ids, pairs);
    expect(check.feasible).toBe(false);
    expect(() => generateDraw(ids, pairs)).toThrow(DrawInfeasibleError);
  });

  it('produces a single Hamiltonian cycle when singleCycleMode is true', () => {
    const ids = ['u1', 'u2', 'u3', 'u4', 'u5'];
    const pairs: ForbiddenPairInput[] = [{ userAId: 'u1', userBId: 'u2' }];
    const draw = generateDraw(ids, pairs, { singleCycleMode: true });
    expect(isValidDraw(ids, draw.assignments, pairs)).toBe(true);
    expect(isSingleCycle(draw.assignments)).toBe(true);
  });

  it('property: every feasible random graph yields a valid permutation respecting constraints', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 3, max: 14 }),
        fc.array(fc.tuple(fc.nat(13), fc.nat(13)), { maxLength: 18 }),
        fc.boolean(),
        (n, rawPairs, singleCycleMode) => {
          const ids = Array.from({ length: n }, (_, i) => `p${i}`);
          const pairs: ForbiddenPairInput[] = rawPairs
            .map(([a, b]) => ({ userAId: ids[a % n]!, userBId: ids[b % n]! }))
            .filter((p) => p.userAId !== p.userBId);

          const check = checkFeasibility(ids, pairs, singleCycleMode);
          if (!check.feasible) return true;

          const draw = generateDraw(ids, pairs, { singleCycleMode });
          expect(isValidDraw(ids, draw.assignments, pairs)).toBe(true);
          if (singleCycleMode) {
            expect(isSingleCycle(draw.assignments)).toBe(true);
          }
          return true;
        },
      ),
      { numRuns: 60 },
    );
  });
});
