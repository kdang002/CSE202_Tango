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
4. **memoization** of failed partial boards (which §5 proves never fires for this search).

Each layer preserves correctness with respect to the Formulation’s output constraints. Later layers only reduce work under the secondary metrics (especially backtracks and assignments).

**Also useful for a complete writeup (beyond this algorithm):** a short NP-completeness / difficulty remark for related puzzles, space as well as time, and Solstice experiments that report the Formulation’s secondary metrics (nodes ≈ search calls; guesses ≈ backtracking branch points; forced placements ≈ constraint-driven assignments).

**Memoization note.** Lemma 5.4 shows that this search never starts two calls from the same board, so a table of failed boards can never produce a genuine hit, at any board size. This explains the measured result: zero memo hits in every run, and identical node counts for “full stack” and “prune only.” We keep the layer to report that finding; it costs \(O(1)\) per search call and never changes the answer.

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

Forced writes are only valid *under the guesses that caused them*. So every write (guessed or forced) is recorded on a list \(T\) (the **trail**), and when a branch fails, the search erases every cell written since that branch began, not only the guessed cell. This returns the board exactly to its state before the guess.

### 2.4 Memoization: failed partial boards

When a partial board is proved unsatisfiable, store a fingerprint (Zobrist hash) of it in a set \(F\). If search later starts from a board with the same fingerprint, fail immediately.

The idea is to avoid re-exploring a failing board reached by a different route. However, Lemma 5.4 shows that in this search **no board is ever reached twice**: two search calls either differ in how many cells are filled, or descend from opposite values of the same guessed cell. A table of failed boards therefore cannot fire here. Memoization would only help in a search that can reach one board by several routes (for example, one that branches on *which cell* to fill rather than *which value* to write). We report it as a measured, explained zero.

---

## 3. Notation bridge (Formulation ↔ algorithm)

| Formulation | Algorithm view |
| --- | --- |
| \(g[i][j]\in\{0,1,2\}\) | Cell value; \(0=\bot\) empty, \(1\) sun, \(2\) moon |
| \(E,X\subseteq A\), \(E\cap X=\emptyset\) | Edge constraints on adjacent cells |
| Unique solvable input | Exact search returns that sole completion |
| Mutate \(g\) | In-place writes to empty cells, recorded on the trail \(T\) so they can be undone |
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
  T ← empty list        // trail: every cell the search writes, in order
  F ← ∅                 // fingerprints of boards proved unsolvable
  return Search()

procedure Write(u, v):  // the only way the search changes g
  g[u] ← v
  append u to T

procedure Undo(m):      // erase every write made after the trail had length m
  while |T| > m do
      u ← remove last element of T
      g[u] ← 0

procedure Search():
  m ← |T|                                 // remember the board on entry
  h ← hash(g)
  if MEMO and h ∈ F then return FAIL
  if PROP and not Propagate() then return Fail(m, h)

  if no cell of g is 0 then
      return SUCCESS          // complete board; constraints already enforced

  if MRV then
      u ← empty cell minimizing |D(u)|   // tie-break: max degree in E ∪ X
  else
      u ← first empty cell in row-major order

  if D(u) = ∅ then return Fail(m, h)

  for each v ∈ D(u) do                    // try 1 then 2
      m' ← |T|
      Write(u, v)                         // guess
      if Search() = SUCCESS then return SUCCESS
      Undo(m')                            // erase the guess AND every forced
                                          // write made under it
  return Fail(m, h)

procedure Fail(m, h):
  Undo(m)                                 // also erase this call's own forced writes
  if MEMO then F ← F ∪ {h}
  return FAIL

procedure Propagate():
  Q ← empty cells in rows/cols touched by recent writes
  while Q ≠ ∅ do
      u ← pop(Q)
      if g[u] ≠ 0 then continue
      compute D(u) from local Formulation constraints
      if D(u) = ∅ then return false
      if D(u) = {v} then
          Write(u, v)                     // forced assignment, recorded on T
          enqueue empty cells of u's row and column into Q
  return true
```

**Why the trail matters.** Suppose the search guesses \(1\) at cell \(u\), propagation then forces \(2\) at cell \(w\), and the branch fails. If only \(u\) were reset, the search would try \(2\) at \(u\) while \(w\) still held the \(2\) forced by the abandoned guess. If the true solution has \(1\) at \(w\), the search could never find it. `Undo(m')` prevents this by erasing \(w\) along with \(u\).

**Fingerprint.** \(\mathrm{hash}(g)\) is a Zobrist hash: the XOR of one fixed random 53-bit key per (cell, value) pair. `Write` and `Undo` update it with one XOR each, so it costs \(O(1)\). The keys must come from a nonlinear random generator; XOR-shift keys are linearly dependent, and XOR-ing them collides far more often than independent random keys would.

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

**I3 (failed-set soundness).** A fingerprint enters \(F\) only through `Fail`, i.e. only after the board it describes has been shown to have no completion satisfying the Formulation.

**I4 (restoration).** Whenever a call to Search returns FAIL, \(g\) is exactly the board it had when that call began.

*Proof of I4.* Every change to \(g\) goes through `Write`, which appends the cell to \(T\). Cells written before the call sit at trail positions below \(m\); cells written during the call, including by recursive calls and by Propagate, sit at positions \(\ge m\). `Fail` runs `Undo(m)`, which resets exactly those later cells to \(0\). Since `Write` only targets empty cells, resetting them to \(0\) restores their values on entry. Givens are never on the trail, so they are untouched. \(\square\)

### 5.2 Lemma (local checks enforce the Formulation constraints)

If a complete board in \(\{1,2\}^{n\times n}\) was produced only by locally legal writes (I2), then it satisfies no-three-in-a-row (triple sums in \(\{4,5\}\)), balance (\(\sum(g[\cdot]-1)=n/2\) on every line), and all pairs in \(E\) and \(X\).

*Proof sketch.* Balance and \(E\)/\(X\) are checked against current counts and filled neighbors at every write. A violating consecutive triple sums to 3 or 6; the \(O(1)\) window test through the written cell rejects that write. Hence a full board that survived every write satisfies the Formulation’s output constraints. \(\square\)

### 5.3 Lemma (propagation is sound for the Formulation)

If Propagate writes a forced \(v\) at \(u\), every valid Formulation completion of the board before that write also has that cell equal to \(v\). If Propagate returns false, no valid completion exists.

*Proof.* A forced write occurs only when \(D(u)=\{v\}\), so the other symbol in \(\{1,2\}\) is already locally illegal. Any completion must assign a locally legal value at \(u\), hence \(v\). An empty domain means no legal value remains, so the partial board is unsatisfiable under the Formulation. \(\square\)

### 5.4 Lemma (no board is visited twice, so the memo never fires)

Any two distinct calls to Search begin from distinct boards. Hence, apart from hash collisions, the test \(h\in F\) is never true.

*Proof.* Take two distinct calls \(P\) and \(Q\).

- If \(P\) is an ancestor of \(Q\) in the recursion, \(Q\) starts after at least one more `Write` (the guess leading toward \(Q\)) that has not been undone, so \(Q\)’s board has strictly more filled cells.
- Otherwise, let \(R\) be their deepest common ancestor. \(P\) and \(Q\) descend from different guesses made by \(R\) at the same cell \(u\): one with \(g[u]=1\), the other with \(g[u]=2\). Inside each branch \(u\) stays filled (it is erased only when that branch has failed and returned), so the two boards differ at \(u\).

So every call starts from a board no earlier call started from. A fingerprint enters \(F\) only for a board some earlier call started from, so a later call can match it only through a hash collision. \(\square\)

*Measured.* Across 600 Solstice solves (\(n=4\) to \(12\), 40 puzzles per size, three configurations with memo on, about \(2.6\times 10^6\) search calls), the memo hit count was exactly \(0\).

### 5.5 Theorem (soundness)

If Search returns SUCCESS, the mutated \(g\) is a feasible Formulation output: complete, consistent with givens (I1), and satisfying all listed output constraints (Lemma 5.2).

### 5.6 Theorem (completeness on uniquely solvable inputs)

If the Formulation’s promise holds (exactly one solution \(\sigma\)), SolveTango returns \(\sigma\), with any combination of MRV, PROP and MEMO (ignoring hash collisions).

*Proof.* Call a board **\(\sigma\)-consistent** if every filled cell agrees with \(\sigma\). We show by induction on the number of empty cells that **a call to Search on a \(\sigma\)-consistent board returns SUCCESS with \(g=\sigma\).**

1. *Memo check.* By Lemma 5.4, \(h\notin F\), so the call continues.
2. *Propagation.* The board extends to \(\sigma\), so it is satisfiable, and by Lemma 5.3 Propagate cannot return false; every forced write agrees with \(\sigma\). The board stays \(\sigma\)-consistent.
3. *Full board.* If no cell is empty, the board equals \(\sigma\) and the call returns SUCCESS.
4. *Branching.* Otherwise the call picks an empty cell \(u\) (MRV only changes *which* cell). Writing \(\sigma(u)\) gives a sub-board of \(\sigma\), which breaks no rule because \(\sigma\) breaks none, so \(\sigma(u)\in D(u)\).
5. *A value tried before \(\sigma(u)\).* If its recursive call returns SUCCESS, the board is valid by Theorem 5.5, so by uniqueness it is \(\sigma\). If it returns FAIL, I4 says the recursive call restored its starting board, and `Undo(m')` then erases the guess itself. So \(g\) is again exactly the \(\sigma\)-consistent board from before the guess, **with no leftover forced writes**.
6. *The value \(\sigma(u)\).* `Write(u, σ(u))` produces a \(\sigma\)-consistent board with one fewer empty cell, so by induction the recursive call returns SUCCESS with \(g=\sigma\).

The initial board contains only givens, which agree with \(\sigma\), so it is \(\sigma\)-consistent and the top-level call returns \(\sigma\). \(\square\)

Step 5 is where the trail is essential: without erasing forced writes, the board after a failed guess could disagree with \(\sigma\), and the induction would break.

### 5.7 Corollary

MRV and pruning are **correctness-neutral accelerators**: they reduce secondary costs (backtracks, assignments, checks) but do not change the board returned on a uniquely solvable input. Memoization is also correctness-neutral, and by Lemma 5.4 it never removes a search call, so it adds only \(O(1)\) overhead per call.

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

Propagation can assign many cells without branching, so the number of **guesses** \(k\) (backtracking branch points) often satisfies \(k \ll N\), and explored decision nodes scale closer to \(O(2^{k})\) than \(O(2^{N})\). MRV tends to reduce explored dead ends. The trail adds \(O(1)\) per write and \(O(N)\) memory, and undoing a branch costs time proportional to the writes it made, which were already paid for. Memoization adds \(O(1)\) per write, undo and lookup, plus one stored fingerprint per failed call (\(O(\text{failed calls})\) memory). By Lemma 5.4 it never removes a call, so the node count with and without memo is identical.

### 6.6 Empirical secondary metrics (Solstice)

On randomly generated uniquely solvable boards (matching the Formulation’s uniqueness promise) with moderate \(|E\cup X|\), median search nodes behaved roughly as follows (replace with your final table):

| \(n\) | Full / Prune | MRV only | Backtrack only |
| ---: | ---: | ---: | ---: |
| \(4\) | \(1\) | \(\sim 15\) | \(\sim 28\) |
| \(8\) | \(\sim 8\) | \(\sim 68\) | \(\sim 3\cdot 10^3\) |
| \(12\) | \(\sim 26\) | \(\sim 3\cdot 10^2\) | \(\sim 1.3\cdot 10^4\) |

**Reading against the Formulation:** pruning dominates reductions in backtracks/assignments; MRV helps when pruning is off. The Full and Prune columns are identical because the memo hit count is exactly \(0\) in every run, as Lemma 5.4 predicts. Prefer **node / guess counts** over raw microseconds as the fair secondary cost signal.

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
