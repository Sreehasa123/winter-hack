import type { DrawResult, FeasibilityResult, ForbiddenPairInput } from './types';

export class DrawInfeasibleError extends Error {
  public readonly blockingParticipantIds: string[];

  constructor(message: string, blockingParticipantIds: string[] = []) {
    super(message);
    this.name = 'DrawInfeasibleError';
    this.blockingParticipantIds = blockingParticipantIds;
  }
}

/**
 * Unbiased cryptographic integer in [0, maxExclusive).
 * Uses global Web Crypto (available in Node 20+ Lambdas and modern browsers).
 */
export function cryptoRandomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new Error(`Invalid maxExclusive: ${maxExclusive}`);
  }
  if (maxExclusive === 1) return 0;

  const range = 0x1_0000_0000;
  const limit = range - (range % maxExclusive);
  const buf = new Uint32Array(1);
  while (true) {
    globalThis.crypto.getRandomValues(buf);
    const val = buf[0] ?? 0;
    if (val < limit) {
      return val % maxExclusive;
    }
  }
}

export function cryptoShuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    const tmp = arr[i];
    arr[i] = arr[j]!;
    arr[j] = tmp!;
  }
  return arr;
}

export function buildForbiddenLookup(
  participantIds: readonly string[],
  forbiddenPairs: readonly ForbiddenPairInput[],
): Map<string, Set<string>> {
  const allowedSet = new Set(participantIds);
  const forbidden = new Map<string, Set<string>>();
  for (const id of participantIds) {
    forbidden.set(id, new Set([id])); // Always forbid self-assignment
  }
  for (const pair of forbiddenPairs) {
    if (!allowedSet.has(pair.userAId) || !allowedSet.has(pair.userBId)) continue;
    forbidden.get(pair.userAId)?.add(pair.userBId);
    forbidden.get(pair.userBId)?.add(pair.userAId);
  }
  return forbidden;
}

export function buildAllowedAdjacency(
  participantIds: readonly string[],
  forbiddenPairs: readonly ForbiddenPairInput[],
): Map<string, string[]> {
  const forbidden = buildForbiddenLookup(participantIds, forbiddenPairs);
  const adj = new Map<string, string[]>();
  for (const giver of participantIds) {
    const blocked = forbidden.get(giver) ?? new Set<string>();
    adj.set(
      giver,
      participantIds.filter((receiver) => !blocked.has(receiver)),
    );
  }
  return adj;
}

/**
 * Finds an exact maximum bipartite matching using randomized augmenting paths (Kuhn's algorithm).
 * Returns matched receivers map (giver -> receiver) and, if incomplete, a Hall-witness set.
 */
function findBipartiteMatching(
  givers: readonly string[],
  adj: Map<string, string[]>,
  randomize: boolean,
): { matched: Map<string, string>; blockedSet: string[] } {
  const receiverOwner = new Map<string, string>();
  const matched = new Map<string, string>();

  const orderedGivers = randomize ? cryptoShuffle(givers) : [...givers];
  const shuffledAdj = new Map<string, string[]>();
  for (const g of givers) {
    const list = adj.get(g) ?? [];
    shuffledAdj.set(g, randomize ? cryptoShuffle(list) : [...list]);
  }

  function tryAugment(
    giver: string,
    visitedReceivers: Set<string>,
    visitedGivers: Set<string>,
  ): boolean {
    visitedGivers.add(giver);
    const candidates = shuffledAdj.get(giver) ?? [];
    for (const receiver of candidates) {
      if (visitedReceivers.has(receiver)) continue;
      visitedReceivers.add(receiver);
      const currentOwner = receiverOwner.get(receiver);
      if (
        !currentOwner ||
        (!visitedGivers.has(currentOwner) &&
          tryAugment(currentOwner, visitedReceivers, visitedGivers))
      ) {
        receiverOwner.set(receiver, giver);
        matched.set(giver, receiver);
        return true;
      }
    }
    return false;
  }

  for (const giver of orderedGivers) {
    const visitedReceivers = new Set<string>();
    const visitedGivers = new Set<string>();
    if (!tryAugment(giver, visitedReceivers, visitedGivers)) {
      return { matched, blockedSet: [...visitedGivers] };
    }
  }

  return { matched, blockedSet: [] };
}

function isStronglyConnected(
  participantIds: readonly string[],
  adj: Map<string, string[]>,
): boolean {
  if (participantIds.length === 0) return false;
  const start = participantIds[0]!;

  const bfs = (graph: Map<string, string[]>): number => {
    const seen = new Set<string>([start]);
    const queue: string[] = [start];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const next of graph.get(curr) ?? []) {
        if (!seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    return seen.size;
  };

  if (bfs(adj) !== participantIds.length) return false;

  const reverseAdj = new Map<string, string[]>();
  for (const id of participantIds) reverseAdj.set(id, []);
  for (const [u, neighbors] of adj) {
    for (const v of neighbors) {
      reverseAdj.get(v)?.push(u);
    }
  }
  return bfs(reverseAdj) === participantIds.length;
}

function findSingleCycle(
  participantIds: readonly string[],
  adj: Map<string, string[]>,
  maxSteps = 200_000,
): Record<string, string> | null {
  const n = participantIds.length;
  const start = participantIds[cryptoRandomInt(n)]!;
  const visited = new Set<string>([start]);
  const path: string[] = [start];
  const shuffledNeighbors = new Map<string, string[]>();

  for (const id of participantIds) {
    shuffledNeighbors.set(id, cryptoShuffle(adj.get(id) ?? []));
  }

  let steps = 0;

  function dfs(current: string): boolean {
    if (++steps > maxSteps) return false;
    if (path.length === n) {
      const canClose = (adj.get(current) ?? []).includes(start);
      return canClose;
    }

    // Order candidates by fewest unvisited onward options (Warnsdorff heuristic) with random tie-break
    const candidates = (shuffledNeighbors.get(current) ?? []).filter((next) => !visited.has(next));
    candidates.sort((a, b) => {
      const degA = (adj.get(a) ?? []).filter((x) => !visited.has(x)).length;
      const degB = (adj.get(b) ?? []).filter((x) => !visited.has(x)).length;
      return degA - degB;
    });

    for (const next of candidates) {
      visited.add(next);
      path.push(next);
      if (dfs(next)) return true;
      path.pop();
      visited.delete(next);
    }
    return false;
  }

  if (!dfs(start)) return null;

  const assignments: Record<string, string> = {};
  for (let i = 0; i < n; i++) {
    assignments[path[i]!] = path[(i + 1) % n]!;
  }
  return assignments;
}

/**
 * Checks whether a valid Secret Santa draw is possible without leaking pairings.
 */
export function checkFeasibility(
  participantIds: readonly string[],
  forbiddenPairs: readonly ForbiddenPairInput[],
  singleCycleMode = false,
): FeasibilityResult {
  const uniqueIds = [...new Set(participantIds)];
  if (uniqueIds.length < 3) {
    return {
      feasible: false,
      reason:
        'At least 3 active participants are required so nobody ends up in a two-person swap or draws themselves.',
      blockingParticipantIds: uniqueIds,
    };
  }

  const adj = buildAllowedAdjacency(uniqueIds, forbiddenPairs);

  for (const id of uniqueIds) {
    const out = adj.get(id) ?? [];
    if (out.length === 0) {
      return {
        feasible: false,
        reason:
          'At least one participant has zero eligible recipients because of the off-limits rules.',
        blockingParticipantIds: [id],
      };
    }
  }

  const { blockedSet } = findBipartiteMatching(uniqueIds, adj, false);
  if (blockedSet.length > 0) {
    return {
      feasible: false,
      reason:
        blockedSet.length === 1
          ? 'One participant cannot be matched under the current off-limits rules.'
          : `A group of ${blockedSet.length} participants shares too few eligible recipients due to off-limits pairs.`,
      blockingParticipantIds: blockedSet,
    };
  }

  if (singleCycleMode) {
    if (!isStronglyConnected(uniqueIds, adj)) {
      return {
        feasible: false,
        reason:
          'Single-big-loop mode requires everyone to be reachable in one cycle, which is blocked by the current off-limits pairs.',
        blockingParticipantIds: [],
      };
    }
    const cycle = findSingleCycle(uniqueIds, adj);
    if (!cycle) {
      return {
        feasible: false,
        reason:
          'No single-loop assignment exists with the current off-limits pairs. Disable single-loop mode or relax a pair.',
        blockingParticipantIds: [],
      };
    }
  }

  return { feasible: true };
}

/**
 * Generates a cryptographically randomized valid Secret Santa draw.
 */
export function generateDraw(
  participantIds: readonly string[],
  forbiddenPairs: readonly ForbiddenPairInput[],
  options: { singleCycleMode?: boolean } = {},
): DrawResult {
  const uniqueIds = [...new Set(participantIds)];
  const singleCycleMode = Boolean(options.singleCycleMode);

  const feasibility = checkFeasibility(uniqueIds, forbiddenPairs, singleCycleMode);
  if (!feasibility.feasible) {
    throw new DrawInfeasibleError(
      feasibility.reason ?? 'No valid draw is possible under the current constraints.',
      feasibility.blockingParticipantIds ?? [],
    );
  }

  const adj = buildAllowedAdjacency(uniqueIds, forbiddenPairs);

  if (singleCycleMode) {
    const cycle = findSingleCycle(uniqueIds, adj);
    if (!cycle) {
      throw new DrawInfeasibleError(
        'Could not form a single big loop with the current off-limits pairs.',
        [],
      );
    }
    return { assignments: cycle, singleCycle: true };
  }

  // Randomized backtracking with MRV ordering for high entropy over valid matchings
  const shuffledAdj = new Map<string, string[]>();
  for (const id of uniqueIds) {
    shuffledAdj.set(id, cryptoShuffle(adj.get(id) ?? []));
  }

  const orderedGivers = cryptoShuffle(uniqueIds).sort(
    (a, b) => (shuffledAdj.get(a)?.length ?? 0) - (shuffledAdj.get(b)?.length ?? 0),
  );

  const assigned = new Map<string, string>();
  const usedReceivers = new Set<string>();
  let steps = 0;
  const maxBacktrackSteps = 100_000;

  function backtrack(idx: number): boolean {
    if (++steps > maxBacktrackSteps) return false;
    if (idx === orderedGivers.length) return true;

    const giver = orderedGivers[idx]!;
    const candidates = shuffledAdj.get(giver) ?? [];
    for (const receiver of candidates) {
      if (usedReceivers.has(receiver)) continue;

      // Forward check: ensure no remaining unassigned giver loses all candidates
      assigned.set(giver, receiver);
      usedReceivers.add(receiver);

      let deadEnd = false;
      for (let j = idx + 1; j < orderedGivers.length; j++) {
        const futureGiver = orderedGivers[j]!;
        const hasOption = (shuffledAdj.get(futureGiver) ?? []).some((c) => !usedReceivers.has(c));
        if (!hasOption) {
          deadEnd = true;
          break;
        }
      }

      if (!deadEnd && backtrack(idx + 1)) {
        return true;
      }

      usedReceivers.delete(receiver);
      assigned.delete(giver);
    }
    return false;
  }

  if (backtrack(0) && assigned.size === uniqueIds.length) {
    const result: Record<string, string> = {};
    for (const [g, r] of assigned) result[g] = r;
    return { assignments: result, singleCycle: false };
  }

  // Guaranteed fallback via randomized Kuhn's augmenting paths
  const { matched, blockedSet } = findBipartiteMatching(uniqueIds, adj, true);
  if (matched.size !== uniqueIds.length || blockedSet.length > 0) {
    throw new DrawInfeasibleError('No valid draw exists for the current constraints.', blockedSet);
  }
  const result: Record<string, string> = {};
  for (const [g, r] of matched) result[g] = r;
  return { assignments: result, singleCycle: false };
}

export function isValidDraw(
  participantIds: readonly string[],
  assignments: Record<string, string>,
  forbiddenPairs: readonly ForbiddenPairInput[],
): boolean {
  const uniqueIds = [...new Set(participantIds)];
  if (Object.keys(assignments).length !== uniqueIds.length) return false;
  const forbidden = buildForbiddenLookup(uniqueIds, forbiddenPairs);
  const seenReceivers = new Set<string>();

  for (const giver of uniqueIds) {
    const receiver = assignments[giver];
    if (!receiver || !uniqueIds.includes(receiver)) return false;
    if (seenReceivers.has(receiver)) return false;
    if (forbidden.get(giver)?.has(receiver)) return false;
    seenReceivers.add(receiver);
  }
  return seenReceivers.size === uniqueIds.length;
}
