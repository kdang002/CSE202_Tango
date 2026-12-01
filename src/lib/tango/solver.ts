import type {
  CellValue,
  EdgeConstraint,
  Puzzle,
  SolveResult,
  SolveStats,
  SolveStep,
  SolverOptions,
  StepKind,
} from "./types";
import { mulberry32 } from "./rng";

export const EMPTY = 0 as const;
export const SUN = 1 as const;
export const MOON = 2 as const;

const KIND_GIVEN = 0;
const KIND_FORCED = 1;
const KIND_GUESS = 2;
const STEP_KINDS: StepKind[] = ["given", "forced", "guess"];

const MEMO_CAPACITY = 1_000_000;

export function isValidSize(size: number): boolean {
  return Number.isInteger(size) && size >= 2 && size % 2 === 0;
}

export function emptyBoard(size: number): CellValue[] {
  return Array.from({ length: size * size }, () => EMPTY as CellValue);
}

/**
 * Mutable search state. Every legality check is O(1) regardless of N:
 * row/column symbol counts are kept incrementally, the no-three rule only
 * looks two cells either way, and edge marks are indexed per cell.
 */
class Board {
  readonly size: number;
  readonly cells: number;
  readonly half: number;
  readonly values: Uint8Array;
  readonly rowCount: Int32Array;
  readonly colCount: Int32Array;
  readonly adjStart: Int32Array;
  readonly adjOther: Int32Array;
  readonly adjEq: Uint8Array;
  readonly trail: Int32Array;
  readonly trailKind: Uint8Array;
  trailLen = 0;

  readonly zLo: Uint32Array;
  readonly zHi: Uint32Array;
  hashLo = 0;
  hashHi = 0;

  constructor(size: number, edges: EdgeConstraint[]) {
    this.size = size;
    this.cells = size * size;
    this.half = size / 2;
    this.values = new Uint8Array(this.cells);
    this.rowCount = new Int32Array(size * 3);
    this.colCount = new Int32Array(size * 3);
    this.trail = new Int32Array(this.cells);
    this.trailKind = new Uint8Array(this.cells);

    const degree = new Int32Array(this.cells);
    for (const e of edges) {
      degree[e.a]!++;
      degree[e.b]!++;
    }
    this.adjStart = new Int32Array(this.cells + 1);
    for (let i = 0; i < this.cells; i++) {
      this.adjStart[i + 1] = this.adjStart[i]! + degree[i]!;
    }
    this.adjOther = new Int32Array(this.adjStart[this.cells]!);
    this.adjEq = new Uint8Array(this.adjStart[this.cells]!);
    const fill = this.adjStart.slice(0, this.cells);
    for (const e of edges) {
      const eq = e.kind === "eq" ? 1 : 0;
      let k = fill[e.a]!++;
      this.adjOther[k] = e.b;
      this.adjEq[k] = eq;
      k = fill[e.b]!++;
      this.adjOther[k] = e.a;
      this.adjEq[k] = eq;
    }

    // Fixed-seed Zobrist keys keep memo behaviour deterministic across runs.
    // The generator must be nonlinear: XOR-shift keys are linearly dependent,
    // so XOR-ing them collides far more often than random 53-bit keys would.
    const random = mulberry32(0x9e3779b9);
    const next = () => Math.floor(random() * 4294967296);
    this.zLo = new Uint32Array(this.cells * 3);
    this.zHi = new Uint32Array(this.cells * 3);
    for (let i = 0; i < this.zLo.length; i++) {
      this.zLo[i] = next();
      this.zHi[i] = next();
    }
  }

  degree(i: number): number {
    return this.adjStart[i + 1]! - this.adjStart[i]!;
  }

  /** 53-bit key; a collision would wrongly prune, but is vanishingly unlikely. */
  key(): number {
    return (this.hashHi & 0x1fffff) * 4294967296 + (this.hashLo >>> 0);
  }

  legal(i: number, v: number): boolean {
    const size = this.size;
    const r = (i / size) | 0;
    const c = i - r * size;
    if (this.rowCount[r * 3 + v]! >= this.half) return false;
    if (this.colCount[c * 3 + v]! >= this.half) return false;

    const vals = this.values;
    const l1 = c >= 1 && vals[i - 1] === v;
    const r1 = c + 1 < size && vals[i + 1] === v;
    if (l1 && r1) return false;
    if (l1 && c >= 2 && vals[i - 2] === v) return false;
    if (r1 && c + 2 < size && vals[i + 2] === v) return false;

    const u1 = r >= 1 && vals[i - size] === v;
    const d1 = r + 1 < size && vals[i + size] === v;
    if (u1 && d1) return false;
    if (u1 && r >= 2 && vals[i - 2 * size] === v) return false;
    if (d1 && r + 2 < size && vals[i + 2 * size] === v) return false;

    for (let k = this.adjStart[i]!; k < this.adjStart[i + 1]!; k++) {
      const ov = vals[this.adjOther[k]!]!;
      if (ov === EMPTY) continue;
      if (this.adjEq[k] ? ov !== v : ov === v) return false;
    }
    return true;
  }

  assign(i: number, v: number, kind: number) {
    const size = this.size;
    const r = (i / size) | 0;
    const c = i - r * size;
    this.values[i] = v;
    this.rowCount[r * 3 + v]!++;
    this.colCount[c * 3 + v]!++;
    this.trail[this.trailLen] = i;
    this.trailKind[this.trailLen] = kind;
    this.trailLen++;
    this.hashLo ^= this.zLo[i * 3 + v]!;
    this.hashHi ^= this.zHi[i * 3 + v]!;
  }

  undoTo(len: number) {
    const size = this.size;
    while (this.trailLen > len) {
      const i = this.trail[--this.trailLen]!;
      const v = this.values[i]!;
      const r = (i / size) | 0;
      const c = i - r * size;
      this.rowCount[r * 3 + v]!--;
      this.colCount[c * 3 + v]!--;
      this.hashLo ^= this.zLo[i * 3 + v]!;
      this.hashHi ^= this.zHi[i * 3 + v]!;
      this.values[i] = EMPTY;
    }
  }
}

function now(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function blankStats(): SolveStats {
  return {
    nodes: 0,
    guesses: 0,
    memoHits: 0,
    forcedPlacements: 0,
    maxDepth: 0,
    elapsedMs: 0,
    solved: false,
    solutionsFound: 0,
    aborted: null,
  };
}

/**
 * Depth-first backtracking search with optional MRV ordering, unit
 * propagation, and a transposition table of failed states.
 */
export function solvePuzzle(
  puzzle: Puzzle,
  options: SolverOptions = {},
): SolveResult {
  const {
    useMrv = true,
    usePropagation = true,
    useMemo = true,
    nodeLimit = 5_000_000,
    timeLimitMs = Number.POSITIVE_INFINITY,
    recordSteps = false,
    solutionLimit = 1,
    rng,
  } = options;

  const t0 = now();
  const stats = blankStats();
  const size = puzzle.size;
  const solutions: CellValue[][] = [];
  let steps: SolveStep[] = [];

  const finish = (): SolveResult => {
    stats.elapsedMs = now() - t0;
    stats.solutionsFound = solutions.length;
    stats.solved = solutions.length > 0;
    return {
      board: solutions[0]?.slice() ?? puzzle.givens.slice(),
      solutions,
      stats,
      steps,
    };
  };

  if (!isValidSize(size) || puzzle.givens.length !== size * size) {
    stats.aborted = "invalid";
    return finish();
  }

  const b = new Board(size, puzzle.edges);
  const cells = b.cells;

  for (let i = 0; i < cells; i++) {
    const v = puzzle.givens[i]!;
    if (v === EMPTY) continue;
    if (!b.legal(i, v)) {
      stats.aborted = "invalid";
      return finish();
    }
    b.assign(i, v, KIND_GIVEN);
  }

  const queue = new Int32Array(cells);
  const queued = new Uint8Array(cells);
  let queueLen = 0;

  const enqueue = (i: number) => {
    if (queued[i] || b.values[i] !== EMPTY) return;
    queued[i] = 1;
    queue[queueLen++] = i;
  };

  /** A placement can only change the domains of cells in its row and column. */
  const enqueueLines = (i: number) => {
    const r = (i / size) | 0;
    const c = i - r * size;
    const rowStart = r * size;
    for (let k = 0; k < size; k++) {
      enqueue(rowStart + k);
      enqueue(k * size + c);
    }
  };

  const clearQueue = () => {
    while (queueLen > 0) queued[queue[--queueLen]!] = 0;
  };

  const propagate = (): boolean => {
    while (queueLen > 0) {
      const i = queue[--queueLen]!;
      queued[i] = 0;
      if (b.values[i] !== EMPTY) continue;
      const sun = b.legal(i, SUN);
      const moon = b.legal(i, MOON);
      if (!sun && !moon) {
        clearQueue();
        return false;
      }
      if (sun !== moon) {
        b.assign(i, sun ? SUN : MOON, KIND_FORCED);
        stats.forcedPlacements++;
        enqueueLines(i);
      }
    }
    return true;
  };

  const failed = useMemo ? new Set<number>() : null;
  const valueOrder = [SUN, MOON];

  const snapshotSteps = (): SolveStep[] => {
    const out: SolveStep[] = new Array(b.trailLen);
    for (let k = 0; k < b.trailLen; k++) {
      const i = b.trail[k]!;
      out[k] = {
        index: i,
        value: b.values[i] as CellValue,
        kind: STEP_KINDS[b.trailKind[k]!]!,
      };
    }
    return out;
  };

  let aborted = false;

  /** Returns true when the search should stop (enough solutions or a limit). */
  const search = (depth: number, scanFrom: number): boolean => {
    stats.nodes++;
    if (depth > stats.maxDepth) stats.maxDepth = depth;
    if (stats.nodes > nodeLimit) {
      stats.aborted = "nodes";
      aborted = true;
      return true;
    }
    if ((stats.nodes & 1023) === 0 && now() - t0 > timeLimitMs) {
      stats.aborted = "time";
      aborted = true;
      return true;
    }

    const entry = b.trailLen;
    const key = failed ? b.key() : 0;
    if (failed?.has(key)) {
      stats.memoHits++;
      clearQueue();
      return false;
    }

    const solutionsBefore = solutions.length;
    const fail = () => {
      b.undoTo(entry);
      if (failed && solutions.length === solutionsBefore && failed.size < MEMO_CAPACITY) {
        failed.add(key);
      }
      return false;
    };

    if (usePropagation && !propagate()) return fail();

    let cell = -1;
    let canSun = false;
    let canMoon = false;

    if (useMrv) {
      let bestCount = 3;
      let bestDegree = -1;
      for (let i = scanFrom; i < cells; i++) {
        if (b.values[i] !== EMPTY) continue;
        const s = b.legal(i, SUN);
        const m = b.legal(i, MOON);
        const count = (s ? 1 : 0) + (m ? 1 : 0);
        if (count === 0) return fail();
        const deg = b.degree(i);
        if (count < bestCount || (count === bestCount && deg > bestDegree)) {
          cell = i;
          canSun = s;
          canMoon = m;
          bestCount = count;
          bestDegree = deg;
        }
      }
    } else {
      for (let i = scanFrom; i < cells; i++) {
        if (b.values[i] === EMPTY) {
          cell = i;
          canSun = b.legal(i, SUN);
          canMoon = b.legal(i, MOON);
          break;
        }
      }
    }

    if (cell === -1) {
      solutions.push(Array.from(b.values) as CellValue[]);
      if (recordSteps && solutions.length === 1) steps = snapshotSteps();
      if (solutions.length >= solutionLimit) return true;
      b.undoTo(entry);
      return false;
    }

    if (!canSun && !canMoon) return fail();

    // MRV scans every empty cell, so cells before scanFrom are always filled.
    const nextScan = useMrv ? scanFrom : cell + 1;
    const order = rng && rng() < 0.5 ? [MOON, SUN] : valueOrder;
    const branching = canSun && canMoon;

    for (const v of order) {
      if (v === SUN ? !canSun : !canMoon) continue;
      const mark = b.trailLen;
      if (branching) stats.guesses++;
      b.assign(cell, v, KIND_GUESS);
      if (usePropagation) enqueueLines(cell);
      if (search(depth + 1, nextScan)) return true;
      b.undoTo(mark);
    }

    return fail();
  };

  if (usePropagation) {
    for (let i = 0; i < cells; i++) enqueue(i);
  }
  search(0, 0);
  if (!aborted) stats.aborted = null;
  return finish();
}

/** Standalone legality check against a plain board array (for UI and tests). */
export function isPlacementLegal(
  board: CellValue[],
  size: number,
  index: number,
  value: CellValue,
  edges: EdgeConstraint[],
): boolean {
  if (value === EMPTY) return true;
  const b = new Board(size, edges);
  for (let i = 0; i < board.length; i++) {
    if (i !== index && board[i] !== EMPTY) b.assign(i, board[i]!, KIND_GIVEN);
  }
  return b.legal(index, value);
}

export function isBoardCompleteAndValid(
  board: CellValue[],
  size: number,
  edges: EdgeConstraint[],
): boolean {
  if (!isValidSize(size) || board.length !== size * size) return false;
  if (board.some((c) => c === EMPTY)) return false;
  const half = size / 2;

  for (let line = 0; line < size; line++) {
    let rowSuns = 0;
    let colSuns = 0;
    for (let k = 0; k < size; k++) {
      const rv = board[line * size + k]!;
      const cv = board[k * size + line]!;
      if (rv === SUN) rowSuns++;
      if (cv === SUN) colSuns++;
      if (k >= 2) {
        if (rv === board[line * size + k - 1] && rv === board[line * size + k - 2]) {
          return false;
        }
        if (cv === board[(k - 1) * size + line] && cv === board[(k - 2) * size + line]) {
          return false;
        }
      }
    }
    if (rowSuns !== half || colSuns !== half) return false;
  }

  for (const e of edges) {
    const same = board[e.a] === board[e.b];
    if (e.kind === "eq" ? !same : same) return false;
  }
  return true;
}
