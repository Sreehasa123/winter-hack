import {
  buildAllowedAdjacency,
  buildForbiddenLookup,
  cryptoShuffle,
  DrawInfeasibleError,
  generateDraw,
  isValidDraw,
} from './drawAlgorithm';
import type { ForbiddenPairInput, RepairResult } from './types';

interface RepairInput {
  currentAssignments: Record<string, string>;
  droppedUserId: string;
  activeParticipantIds: readonly string[];
  forbiddenPairs: readonly ForbiddenPairInput[];
  singleCycleMode?: boolean;
  currentOrganizerId?: string;
}

/**
 * Repairs a Secret Santa draw after a late dropout with minimal assignment changes,
 * never exposing assignments to callers.
 */
export function repairDrawOnDropout(input: RepairInput): RepairResult {
  const remainingIds = [
    ...new Set(input.activeParticipantIds.filter((id) => id !== input.droppedUserId)),
  ];

  if (remainingIds.length < 3) {
    throw new DrawInfeasibleError(
      'Cannot repair draw: at least 3 active participants are required after a dropout.',
      remainingIds,
    );
  }

  let newOrganizerId: string | undefined;
  if (input.currentOrganizerId && input.currentOrganizerId === input.droppedUserId) {
    newOrganizerId = remainingIds[0];
  }

  const droppedReceiver = input.currentAssignments[input.droppedUserId];
  let droppedGiver: string | undefined;
  for (const [giver, receiver] of Object.entries(input.currentAssignments)) {
    if (receiver === input.droppedUserId) {
      droppedGiver = giver;
      break;
    }
  }

  if (
    !droppedGiver ||
    !droppedReceiver ||
    !remainingIds.includes(droppedGiver) ||
    !remainingIds.includes(droppedReceiver)
  ) {
    throw new DrawInfeasibleError(
      'Existing draw state is inconsistent with the dropped participant.',
    );
  }

  // Base assignments without the dropped participant and without droppedGiver's old edge
  const base: Record<string, string> = {};
  for (const id of remainingIds) {
    if (id !== droppedGiver) {
      const target = input.currentAssignments[id];
      if (target) base[id] = target;
    }
  }

  const forbidden = buildForbiddenLookup(remainingIds, input.forbiddenPairs);
  const adj = buildAllowedAdjacency(remainingIds, input.forbiddenPairs);

  // 1. Minimal repair (1 change): assign droppedGiver -> droppedReceiver directly
  if (
    !input.singleCycleMode &&
    droppedGiver !== droppedReceiver &&
    !forbidden.get(droppedGiver)?.has(droppedReceiver)
  ) {
    const candidate = { ...base, [droppedGiver]: droppedReceiver };
    if (isValidDraw(remainingIds, candidate, input.forbiddenPairs)) {
      return {
        assignments: candidate,
        affectedGiverIds: [droppedGiver],
        affectedCount: 1,
        strategy: 'DIRECT',
        newOrganizerId,
      };
    }
  }

  // 2. BFS shortest swap chain (changes k + 1 assignments, minimum possible without full redraw)
  if (!input.singleCycleMode) {
    const parent = new Map<string, string | null>();
    const queue: string[] = [droppedGiver];
    parent.set(droppedGiver, null);

    let closingGiver: string | null = null;
    const assignedGivers = cryptoShuffle(remainingIds.filter((id) => id !== droppedGiver));

    while (queue.length > 0 && !closingGiver) {
      const currGiver = queue.shift()!;
      for (const nextGiver of assignedGivers) {
        if (parent.has(nextGiver)) continue;
        const freedReceiver = base[nextGiver];
        if (!freedReceiver) continue;
        if (forbidden.get(currGiver)?.has(freedReceiver)) continue;

        parent.set(nextGiver, currGiver);

        if (!forbidden.get(nextGiver)?.has(droppedReceiver)) {
          closingGiver = nextGiver;
          break;
        }
        queue.push(nextGiver);
      }
    }

    if (closingGiver) {
      const chain: string[] = [];
      let ptr: string | null = closingGiver;
      while (ptr !== null) {
        chain.push(ptr);
        ptr = parent.get(ptr) ?? null;
      }
      chain.reverse(); // [droppedGiver, u1, u2, ..., closingGiver]

      const repaired = { ...base };
      for (let i = 0; i < chain.length - 1; i++) {
        const fromGiver = chain[i]!;
        const stealFrom = chain[i + 1]!;
        repaired[fromGiver] = base[stealFrom]!;
      }
      repaired[closingGiver] = droppedReceiver;

      if (isValidDraw(remainingIds, repaired, input.forbiddenPairs)) {
        return {
          assignments: repaired,
          affectedGiverIds: chain,
          affectedCount: chain.length,
          strategy: 'SWAP_CHAIN',
          newOrganizerId,
        };
      }
    }
  }

  // 3. Fallback: try single-cycle or full re-draw on remaining active participants
  // Also verifies feasibility via adj
  void adj;
  const redrawn = generateDraw(remainingIds, input.forbiddenPairs, {
    singleCycleMode: Boolean(input.singleCycleMode),
  });

  const affectedGiverIds = remainingIds.filter(
    (giver) => redrawn.assignments[giver] !== input.currentAssignments[giver],
  );

  return {
    assignments: redrawn.assignments,
    affectedGiverIds,
    affectedCount: affectedGiverIds.length,
    strategy: 'FULL_REDRAW',
    newOrganizerId,
  };
}
