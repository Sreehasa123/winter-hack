# Draw & Zero-Leak Dropout Repair Algorithms

## 1. Constrained Secret Santa Draw (`amplify/functions/shared/drawAlgorithm.ts`)

1. **Graph Model:** Each active participant is a vertex in a directed graph $G = (V, E)$ where edge $(u \to v) \in E$ iff $u \neq v$ and $(u, v)$ is not in `ForbiddenPair` (treated symmetrically).
2. **Feasibility Check (`checkFeasibility`):**
   - Requires $|V| \ge 3$.
   - Verifies every vertex has non-zero out-degree.
   - Runs augmenting-path bipartite matching to detect **Hall's Marriage Condition** violations before attempting the draw, returning human-readable diagnostics without exposing pairings.
   - In **Single Big Loop** mode (`singleCycleMode: true`), checks strong connectivity and Hamiltonian cycle feasibility.
3. **Cryptographic Randomization:** Uses `crypto.getRandomValues` with rejection sampling (`cryptoRandomInt`) and Fisher–Yates shuffling (`cryptoShuffle`)—never `Math.random()`.
4. **Solver:** Uses MRV (Minimum Remaining Values) randomized backtracking with forward checking (falling back to randomized Kuhn's augmenting paths if needed), or Warnsdorff-guided randomized DFS for single-cycle mode.

## 2. Late Dropout Repair Without Leaking Assignments (`amplify/functions/shared/repairAlgorithm.ts`)

When participant $X$ drops out after the draw:
- Let $G$ be the giver who drew $X$ ($G \to X$), and $R$ be who $X$ drew ($X \to R$).
- **Step 1 — Direct Repair (`DIRECT`, 1 change):** If $G \neq R$ and $(G \to R)$ is allowed, set $G \to R$. Only 1 person's assignment changes; all other participants keep their exact original matches.
- **Step 2 — Minimum Swap Chain (`SWAP_CHAIN`, BFS):** If $(G \to R)$ is forbidden (or $G = R$), run Breadth-First Search over existing givers $u_1, \dots, u_k$ to find the **shortest alternating swap chain** $G \to v_1, u_1 \to v_2, \dots, u_k \to R$, changing only $k + 1$ assignments.
- **Step 3 — Constrained Redraw Fallback (`FULL_REDRAW`):** If no swap chain exists in a highly constrained graph, compute a fresh valid draw over remaining active participants.
- **Privacy Invariant:** Everything executes inside `handle-dropout` Lambda. The organizer receives **only** `{ success: true, affectedCount, drawVersion }`, the dropped user's wishlist is deleted, and only affected givers receive a notification to re-open the app.
