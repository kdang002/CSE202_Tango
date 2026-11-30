/** Empty, sun, or moon — LinkedIn Tango symbols. */
export type CellValue = 0 | 1 | 2;

export type EdgeKind = "eq" | "neq";

export type EdgeConstraint = {
  /** Flat index of the first cell (row-major). */
  a: number;
  /** Flat index of the second cell (must be orthogonally adjacent). */
  b: number;
  kind: EdgeKind;
};

export type Puzzle = {
  id: string;
  name: string;
  /** Board side length. Must be even so rows/columns can split evenly. */
  size: number;
  /** Row-major givens; 0 = empty. */
  givens: CellValue[];
  edges: EdgeConstraint[];
  blurb: string;
};

export type AbortReason = "nodes" | "time" | "invalid";

export type SolveStats = {
  /** Search nodes entered (one per recursive call). */
  nodes: number;
  /** Branch choices made at decision points. */
  guesses: number;
  memoHits: number;
  forcedPlacements: number;
  maxDepth: number;
  elapsedMs: number;
  solved: boolean;
  solutionsFound: number;
  aborted: AbortReason | null;
};

export type StepKind = "given" | "forced" | "guess";

export type SolveStep = { index: number; value: CellValue; kind: StepKind };

export type SolveResult = {
  board: CellValue[];
  /** Up to `solutionLimit` complete boards. */
  solutions: CellValue[][];
  stats: SolveStats;
  /** Placements along the winning path, for UI animation. */
  steps: SolveStep[];
};

export type SolverOptions = {
  /** Most-constrained-variable selection. Default true. */
  useMrv?: boolean;
  /** Unit propagation of forced cells. Default true. */
  usePropagation?: boolean;
  /** Remember failed states (Zobrist-hashed). Default true. */
  useMemo?: boolean;
  nodeLimit?: number;
  timeLimitMs?: number;
  recordSteps?: boolean;
  /** Stop after this many solutions. Use 2 to test uniqueness. Default 1. */
  solutionLimit?: number;
  /** Randomizes value order when provided. */
  rng?: () => number;
};
