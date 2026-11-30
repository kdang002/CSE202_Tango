# Algorithmic Solutions: Solving Tango via Backtracking Search

*Consistent with the team Formulation document (CSE 202).  
Paste into Google Docs. Equations use `$$ ... $$` for Auto-LaTeX. Pseudocode is plain text—set it in a monospace block.*

---

## 0. Scope relative to the Formulation

The Formulation defines Tango as a **constraint satisfaction problem (CSP)** on an even \(n\times n\) board: complete the given grid \(g\) without changing pre-filled cells, subject to balance, no-three-in-a-row, and border signs \(E\) (\(=\)) and \(X\) (\(\times\)). The input is promised to have **exactly one** solution. There is no true objective function; secondary quality measures include time, space, backtracks, cell assignments, and constraint checks.

This section gives an **exact** algorithm for that formulation, built in four layers:

1. chronological **backtracking** (baseline);
2. an **MRV heuristic** for variable order;
3. **pruning** via unit propagation (forced moves);
4. **memoization** of failed partial boards (insurance).

Each layer preserves correctness with respect to the Formulation’s output constraints. Later layers only reduce work under the secondary metrics (especially backtracks and assignments).

**Also useful for a complete writeup (beyond this algorithm):** a short NP-completeness / difficulty remark for related puzzles, space as well as time, and Solstice experiments that report the Formulation’s secondary metrics (nodes ≈ search calls; guesses ≈ backtracking branch points; forced placements ≈ constraint-driven assignments).

**Memoization note.** On Solstice instances with \(n \le 12\), pruning often finishes so thoroughly that the memo table rarely hits, and “full stack” matches “prune only” in node count. Memoization remains a correct insurance policy when different guess sequences reach the same failing partial board. Prefer that structural claim over unverified microsecond comparisons for \(n > 12\), unless you include a dedicated experiment.

---

## 1. Formulation restatement (aligned notation)

Let \(n \ge 2\) be even. Let the board cells be the set
$$
D = \{1,\ldots,n\}\times\{1,\ldots,n\}.
$$
Following the Formulation, value **1** is a sun and **2** is a moon; **0** means empty.

**Adjacency (possible borders).**
$$
A
=
\bigl\{\{(i,j),(i,j+1)\} : 1\le i\le n,\ 1\le j < n\bigr\}
\cup
\bigl\{\{(i,j),(i+1,j)\} : 1\le i < n,\ 1\le j\le n\bigr\}.
$$

**Input.**

- \(g \in \{0,1,2\}^{n\times n}\): pre-filled board (0 = empty).
- \(E \subseteq A\): pairs joined by an “=” sign.
- \(X \subseteq A\): pairs joined by an “\(\times\)” sign.
- \(E \cap X = \emptyset\).
- The Formulation guarantees that \((g,E,X)\) has **exactly one** completing solution.

**Output.** The same array \(g\), mutated in place so every entry lies in \(\{1,2\}\) and all output constraints below hold. Pre-filled (nonzero) entries of the input \(g\) are never changed.

**Output constraints** (from the Formulation).

1. **No three consecutive equal symbols** in any row or column. With sun \(=1\) and moon \(=2\), three equal cells sum to 3 or 6, while any mixed triple sums to 4 or 5, so for every row \(r\) and column start \(c\),
$$
\sum_{k=0}^{2} g[r][c+k] \in \{4,5\}
\quad (1\le c\le n-2),
$$
and likewise down each column.
2. **Balance** (equally many suns and moons). For every row \(r\) and column \(c\),
$$
\sum_{c'=1}^{n} \bigl(g[r][c']-1\bigr) = \frac{n}{2},
\qquad
\sum_{r'=1}^{n} \bigl(g[r'][c]-1\bigr) = \frac{n}{2}.
$$
(Equivalently: each line contains exactly \(n/2\) ones and \(n/2\) twos.)
3. **Border signs.**
$$
\forall \{(i,j),(i',j')\}\in E:\quad g[i][j] = g[i'][j'],
$$
$$
\forall \{(i,j),(i',j')\}\in X:\quad g[i][j] \neq g[i'][j'].
$$
4. **Givens immutable.** If the input had \(g[i][j]\neq 0\), the output keeps that value.

**Objective.** None beyond feasibility (CSP). Among correct algorithms, prefer those that minimize time/space, board scans, backtracks, cell assignments, and constraint checks.

---

## 2. High-level description of the algorithm

### 2.1 Baseline: chronological backtracking

Traverse empty cells of \(g\) in a fixed order (e.g. row-major). For each empty cell try value \(1\), then \(2\). After a write, test the Formulation constraints that involve that cell (local forms of balance, three-in-a-row, and incident pairs in \(E\cup X\)). If any check fails, undo the write and try the other value; if both fail, backtrack. When no empty cell remains and all constraints hold, return the mutated \(g\).

This is the baseline exact method implied by the Formulation’s offline CSP view: every completing assignment is considered, subject to early rejection of illegal partial boards.

### 2.2 Heuristic: Most Constrained Variable (MRV)

Instead of fixed order, always next fill an empty cell whose **current legal domain** is smallest (size 1 or 2). Break ties by preferring cells that appear in more pairs from \(E\cup X\) (degree).

MRV does not change the unique solution guaranteed by the Formulation; it only changes exploration order, which tends to reduce backtracks and assignments (secondary metrics).

### 2.3 Pruning: unit propagation (forced moves)

After every assignment, recompute domains of empty cells that can be affected (same row and column). For each such cell \(u\):

- domain empty \(\Rightarrow\) current partial \(g\) is impossible \(\Rightarrow\) fail and backtrack (prune);
- domain a singleton \(\{v\}\) \(\Rightarrow\) write \(g[u]\leftarrow v\) (**forced move**) and continue;
- domain size 2 \(\Rightarrow\) leave for a later guess.

Forced writes are consequences of the Formulation constraints, so they cannot exclude the unique solution. Early failure on an empty domain cuts a dead branch without further guesses, reducing backtracks and constraint checks.

### 2.4 Memoization: failed partial boards

When a partial board is proved unsatisfiable, store a fingerprint of the current filled pattern in a set \(F\). If search later reaches a board with the same fingerprint, fail immediately.

This is insurance against re-entering the same failing partial assignment via a different guess order. It targets the Formulation’s secondary costs (backtracks / repeated constraint checking). On many small/medium unique instances, propagation already leaves few free guesses, so \(F\) may stay cold; the mechanism remains correct when collisions of failing states appear.

---

## 3. Notation bridge (Formulation ↔ algorithm)

| Formulation | Algorithm view |
| --- | --- |
| \(g[i][j]\in\{0,1,2\}\) | Cell value; \(0=\bot\) empty, \(1\) sun, \(2\) moon |
| \(E,X\subseteq A\), \(E\cap X=\emptyset\) | Edge constraints on adjacent cells |
| Unique solvable input | Exact search returns that sole completion |
| Mutate \(g\) | In-place assign / undo on empty cells only |
| Secondary metrics | Nodes, guesses (backtracks), forced assignments, constraint checks |

Write \(N = n^2\). For an empty cell \(u\), let \(D(u)\subseteq\{1,2\}\) be the set of values still **locally legal** under the Formulation constraints given the current partial \(g\).

---

## 4. Algorithm (pseudocode)

*Auto-LaTeX will not render full `algorithmic` environments; keep this block monospace.*

```
algorithm SolveTango(g, E, X; flags MRV, PROP, MEMO):
  // Input as in the Formulation; E ∩ X = ∅; unique solution promised
  for each cell u with g[u] ≠ 0 do
      if g[u] is not locally legal then return UNSAT   // broken givens
  F ← ∅
  return Search()

procedure Search():
  if MEMO and hash(g) ∈ F then return FAIL
  if PROP and not Propagate() then
      if MEMO then F ← F ∪ {hash(g)}
      return FAIL

  if no cell of g is 0 then
      return SUCCESS          // complete board; constraints already enforced

  if MRV then
      u ← empty cell minimizing |D(u)|   // tie-break: max degree in E ∪ X
  else
      u ← first empty cell in row-major order

  if D(u) = ∅ then
      if MEMO then F ← F ∪ {hash(g)}
      return FAIL

  for each v ∈ D(u) do                    // try 1 then 2
      g[u] ← v                            // mutate empty cell only
      if Search() = SUCCESS then return SUCCESS
      g[u] ← 0                            // undo

  if MEMO then F ← F ∪ {hash(g)}
  return FAIL

procedure Propagate():
  Q ← empty cells in rows/cols touched by recent writes
  while Q ≠ ∅ do
      u ← pop(Q)
      if g[u] ≠ 0 then continue
      compute D(u) from local Formulation constraints
      if D(u) = ∅ then return false
      if D(u) = {v} then
          g[u] ← v                        // forced assignment
          enqueue empty cells of u's row and column into Q
  return true
```

**Local legality** of writing value \(v\in\{1,2\}\) at cell \(u\) (used to build \(D(u)\)) fails when any Formulation constraint is already broken by that write:

- the row or column of \(u\) would contain more than \(n/2\) copies of \(v\);
- some three-cell window through \(u\) would sum to \(3\) or \(6\) (three equal symbols);
- some pair in \(E\) (resp. \(X\)) joining \(u\) to a filled neighbor would violate equality (resp. inequality).

Each such check is \(O(1)\) with incremental row/column counts and adjacency lists for \(E\cup X\).

---

## 5. Proof of correctness

Relative to the Formulation: soundness means a SUCCESS board meets every output constraint and leaves givens unchanged; completeness means that for a uniquely solvable input, Search finds that solution (absent artificial node/time cutoffs).

### 5.1 Invariants

**I1 (immutable givens).** Nonzero input entries of \(g\) are never written by Search or Propagate.

**I2 (local necessity).** Every write of a value \(v\) at an empty cell occurs only when \(v\) is locally legal under the Formulation constraints on the current partial board.

**I3 (failed-set soundness).** If \(\mathrm{hash}(g)\in F\), the current partial board has no completion satisfying the Formulation (idealizing hash identity of boards; see §5.5).

### 5.2 Lemma (local checks enforce the Formulation constraints)

If a complete board in \(\{1,2\}^{n\times n}\) was produced only by locally legal writes (I2), then it satisfies no-three-in-a-row (triple sums in \(\{4,5\}\)), balance (\(\sum(g[\cdot]-1)=n/2\) on every line), and all pairs in \(E\) and \(X\).

*Proof sketch.* Balance and \(E\)/\(X\) are checked against current counts and filled neighbors at every write. A violating consecutive triple sums to 3 or 6; the \(O(1)\) window test through the written cell rejects that write. Hence a full board that survived every write satisfies the Formulation’s output constraints. \(\square\)

### 5.3 Lemma (propagation is sound for the Formulation)

If Propagate writes a forced \(v\) at \(u\), every valid Formulation completion of the board before that write also has that cell equal to \(v\). If Propagate returns false, no valid completion exists.

*Proof.* A forced write occurs only when \(D(u)=\{v\}\), so the other symbol in \(\{1,2\}\) is already locally illegal. Any completion must assign a locally legal value at \(u\), hence \(v\). An empty domain means no legal value remains, so the partial board is unsatisfiable under the Formulation. \(\square\)

### 5.4 Theorem (soundness)

If Search returns SUCCESS, the mutated \(g\) is a feasible Formulation output: complete, consistent with givens (I1), and satisfying all listed output constraints (Lemma 5.2).

### 5.5 Theorem (completeness on uniquely solvable inputs)

With \(\mathrm{MEMO}=\mathsf{false}\), if the Formulation’s promise holds (exactly one solution), Search returns that solution.

*Proof sketch.* Binary-domain backtracking explores all partial assignments consistent with local legality. Propagation only adds assignments present in every solution (Lemma 5.3) or fails only on unsatisfiable nodes. MRV only reorders empty cells. Along the unique solution \(\sigma\), whenever a free cell is chosen, trying \(\sigma\)’s value extends a solution-consistent partial board; forced cells already match \(\sigma\). Thus \(\sigma\) is found. \(\square\)

With \(\mathrm{MEMO}=\mathsf{true}\), completeness is preserved if boards enter \(F\) only after all extensions fail (so they are truly unsatisfiable) and distinct boards do not collide in the hash. Zobrist hashing makes collisions negligible at the board sizes we use.

### 5.6 Corollary

MRV, pruning, and memoization are **correctness-neutral accelerators** for the Formulation’s CSP: they may reduce secondary costs (backtracks, assignments, repeated checks) but do not change the completed board returned on a uniquely solvable input.

---

## 6. Runtime analysis

Let \(N = n^2\). Domains have size at most \(2\). The Formulation notes the input has \(O(n^2)\) cells and at most \(2n(n-1)\) borders, with \(E,X\) of size \(O(n^2)\).

### 6.1 One constraint / legality check

With incremental line counts and adjacency for \(E\cup X\),
$$
T_{\mathrm{legal}} = O\bigl(1 + \deg(u)\bigr),
$$
where \(\deg(u)\) is the number of pairs in \(E\cup X\) containing cell \(u\). Under \(|E\cup X| = O(N)\), typical checks are \(O(1)\).

### 6.2 Propagation between decisions

At most \(N\) forced writes occur between guesses; each enqueues \(O(n)\) empty cells in its row and column. A coarse bound is
$$
T_{\mathrm{prop}} = O(N\cdot n) = O(n^3).
$$

### 6.3 MRV selection

Scanning empty cells to minimize \(|D(u)|\) costs
$$
T_{\mathrm{MRV}} = O(N)
$$
per decision node.

### 6.4 Worst-case search tree

Without useful pruning, the decision tree has \(O(2^{N})\) nodes. With MRV and propagation enabled, a coarse worst-case time bound remains exponential:
$$
T_{\mathrm{worst}}(n) = O\bigl(2^{N}\cdot(N + n^3)\bigr) = O\bigl(n^3\, 2^{n^2}\bigr).
$$
This matches the expectation for exact CSP solving on an \(n\times n\) grid.

### 6.5 Pruning, MRV, and memo (effect on secondary metrics)

Propagation can assign many cells without branching, so the number of **guesses** \(k\) (backtracking branch points) often satisfies \(k \ll N\), and explored decision nodes scale closer to \(O(2^{k})\) than \(O(2^{N})\). MRV tends to reduce explored dead ends. Memoization adds \(O(1)\) hash update/lookup per assign/undo and up to \(O(|F|)\) memory; it never increases the set of solutions and can only cut repeated failed subtrees—directly targeting the Formulation’s secondary measures (backtracks and repeated constraint checks).

### 6.6 Empirical secondary metrics (Solstice)

On randomly generated uniquely solvable boards (matching the Formulation’s uniqueness promise) with moderate \(|E\cup X|\), median search nodes behaved roughly as follows (replace with your final table):

| \(n\) | Full / Prune | MRV only | Backtrack only |
| ---: | ---: | ---: | ---: |
| \(4\) | \(1\) | \(\sim 15\) | \(\sim 28\) |
| \(8\) | \(\sim 8\) | \(\sim 68\) | \(\sim 3\cdot 10^3\) |
| \(12\) | \(\sim 26\) | \(\sim 3\cdot 10^2\) | \(\sim 1.3\cdot 10^4\) |

**Reading against the Formulation:** pruning dominates reductions in backtracks/assignments; MRV helps when pruning is off; memo seldom fires in this regime. Prefer **node / guess counts** over raw microseconds as the fair secondary cost signal.

---

## 7. Difficulty remark (optional)

Exact completion of related binary grids with balance and run constraints (Takuzu / Binairo) is NP-complete in general as \(n\) grows. The Formulation’s \(E\) and \(X\) only add constraints. An exact exponential algorithm is therefore appropriate; the layers above are practical accelerations with proofs that they preserve the Formulation’s unique solution.

---

## 8. Suggested placement in the Google Doc

1. Pointer back to Formulation (input \(g,E,X\); unique solution; CSP objective).  
2. High-level layers — §2.  
3. Pseudocode — §4.  
4. Correctness — §5 (Auto-LaTeX for sums and \(D(u)\)).  
5. Runtime + secondary metrics — §6.  
6. Optional Solstice chart (nodes vs \(n\)).

---

## Auto-LaTeX snippets

Balance (as in the Formulation):
$$
\sum_{c=1}^{n}(g[r][c]-1)=\frac{n}{2}\quad\forall r,
\qquad
\sum_{r=1}^{n}(g[r][c]-1)=\frac{n}{2}\quad\forall c
$$

Triple window (no three equal):
$$
\sum_{k=0}^{2} g[r][c+k]\in\{4,5\}
$$

Worst-case time:
$$
T_{\mathrm{worst}}(n)=O\bigl(n^{3}\,2^{n^{2}}\bigr)
$$

Cells:
$$
N=n^{2},\qquad n\equiv 0\pmod{2}
$$
