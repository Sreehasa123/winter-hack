import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  checkFeasibility,
  DrawInfeasibleError,
  generateDraw,
  isValidDraw,
} from '../amplify/functions/shared/drawAlgorithm';
import { repairDrawOnDropout } from '../amplify/functions/shared/repairAlgorithm';
import type { ForbiddenPairInput } from '../amplify/functions/shared/types';

describe('repairAlgorithm', () => {
  it('performs minimal 1-change direct repair when G -> R is allowed', () => {
    const ids = ['a', 'b', 'c', 'd'];
    const current = { a: 'b', b: 'c', c: 'd', d: 'a' };
    const repaired = repairDrawOnDropout({
      currentAssignments: current,
      droppedUserId: 'b',
      activeParticipantIds: ids,
      forbiddenPairs: [],
    });

    expect(repaired.strategy).toBe('DIRECT');
    expect(repaired.affectedCount).toBe(1);
    expect(repaired.affectedGiverIds).toEqual(['a']);
    expect(repaired.assignments).toEqual({ a: 'c', c: 'd', d: 'a' });
  });

  it('uses BFS swap chain when direct G -> R is forbidden', () => {
    const ids = ['a', 'b', 'c', 'd', 'e'];
    const current = { a: 'b', b: 'c', c: 'd', d: 'e', e: 'a' };
    // b drops out; a -> c is forbidden! Must swap with fewest changes (2 changes)
    const pairs: ForbiddenPairInput[] = [{ userAId: 'a', userBId: 'c' }];

    const repaired = repairDrawOnDropout({
      currentAssignments: current,
      droppedUserId: 'b',
      activeParticipantIds: ids,
      forbiddenPairs: pairs,
    });

    expect(repaired.strategy).toBe('SWAP_CHAIN');
    expect(repaired.affectedCount).toBe(2);
    expect(isValidDraw(['a', 'c', 'd', 'e'], repaired.assignments, pairs)).toBe(true);
  });

  it('transfers organizer role if the organizer drops out', () => {
    const ids = ['org', 'u2', 'u3', 'u4'];
    const current = { org: 'u2', u2: 'u3', u3: 'u4', u4: 'org' };
    const repaired = repairDrawOnDropout({
      currentAssignments: current,
      droppedUserId: 'org',
      activeParticipantIds: ids,
      forbiddenPairs: [],
      currentOrganizerId: 'org',
    });

    expect(repaired.newOrganizerId).toBe('u2');
    expect(isValidDraw(['u2', 'u3', 'u4'], repaired.assignments, [])).toBe(true);
  });

  it('rejects dropout if fewer than 3 participants remain', () => {
    expect(() =>
      repairDrawOnDropout({
        currentAssignments: { a: 'b', b: 'c', c: 'a' },
        droppedUserId: 'b',
        activeParticipantIds: ['a', 'b', 'c'],
        forbiddenPairs: [],
      }),
    ).toThrow(DrawInfeasibleError);
  });

  it('property: repaired draw stays valid and uses 1 change whenever direct G->R is allowed', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 4, max: 12 }),
        fc.array(fc.tuple(fc.nat(11), fc.nat(11)), { maxLength: 10 }),
        fc.nat(11),
        (n, rawPairs, dropIdx) => {
          const ids = Array.from({ length: n }, (_, i) => `u${i}`);
          const pairs: ForbiddenPairInput[] = rawPairs
            .map(([a, b]) => ({ userAId: ids[a % n]!, userBId: ids[b % n]! }))
            .filter((p) => p.userAId !== p.userBId);

          const dropped = ids[dropIdx % n]!;
          const remaining = ids.filter((id) => id !== dropped);

          if (
            !checkFeasibility(ids, pairs).feasible ||
            !checkFeasibility(remaining, pairs).feasible
          ) {
            return true;
          }

          const initial = generateDraw(ids, pairs);
          const repaired = repairDrawOnDropout({
            currentAssignments: initial.assignments,
            droppedUserId: dropped,
            activeParticipantIds: ids,
            forbiddenPairs: pairs,
          });

          expect(isValidDraw(remaining, repaired.assignments, pairs)).toBe(true);
          expect(repaired.assignments[dropped]).toBeUndefined();
          expect(Object.values(repaired.assignments)).not.toContain(dropped);

          // Check minimal-change guarantee for direct G -> R
          const droppedReceiver = initial.assignments[dropped]!;
          const giverEntry = Object.entries(initial.assignments).find(([, r]) => r === dropped);
          expect(giverEntry).toBeDefined();
          const droppedGiver = giverEntry![0];
          const isDirectBlocked =
            droppedGiver === droppedReceiver ||
            pairs.some(
              (p) =>
                (p.userAId === droppedGiver && p.userBId === droppedReceiver) ||
                (p.userBId === droppedGiver && p.userAId === droppedReceiver),
            );
          if (!isDirectBlocked) {
            expect(repaired.affectedCount).toBe(1);
          }

          return true;
        },
      ),
      { numRuns: 50 },
    );
  });
});
