import { mulberry32 } from "./rng";
import { EMPTY, MOON, SUN, emptyBoard, isValidSize, solvePuzzle } from "./solver";
import type { CellValue, EdgeConstraint, Puzzle } from "./types";

export const MIN_SIZE = 4;
export const MAX_SIZE = 20;
/** Interactive Puzzle-tab presets stay in the fast range; Scaling can go to MAX_SIZE. */
export const SIZE_OPTIONS = [4, 6, 8, 10, 12];

export type GenerateOptions = {
  seed: number;
  /** Probability that any adjacent pair gets an = / × mark. */
  edgeDensity?: number;
};

export type GeneratedPuzzle = {
  puzzle: Puzzle;
  solution: CellValue[];
  givenCount: number;
  edgeCount: number;
  generationMs: number;
};

function makesTriple(board: CellValue[], size: number, i: number): boolean {
  const v = board[i];
  const r = (i / size) | 0;
  const c = i - r * size;
  for (let start = Math.max(0, c - 2); start <= Math.min(c, size - 3); start++) {
    const j = r * size + start;
    if (board[j] === v && board[j + 1] === v && board[j + 2] === v) return true;
  }
  for (let start = Math.max(0, r - 2); start <= Math.min(r, size - 3); start++) {
    const j = start * size + c;
    if (board[j] === v && board[j + size] === v && board[j + 2 * size] === v) return true;
  }
  return false;
}

/**
 * Random walk over valid boards: start from a checkerboard and apply 2×2
 * switches (S M / M S ↔ M S / S M), which keep every row and column balanced.
 * Switches that would create three-in-a-row are rejected.
 */
function randomSolution(size: number, rng: () => number): CellValue[] {
  const board: CellValue[] = Array.from({ length: size * size }, (_, i) =>
    (((i / size) | 0) + (i % size)) % 2 === 0 ? SUN : MOON,
  );
  const steps = size * size * 30;
  for (let s = 0; s < steps; s++) {
    const r1 = Math.floor(rng() * size);
    const r2 = Math.floor(rng() * size);
    const c1 = Math.floor(rng() * size);
    const c2 = Math.floor(rng() * size);
    if (r1 === r2 || c1 === c2) continue;
    const a = r1 * size + c1;
    const b = r1 * size + c2;
    const c = r2 * size + c1;
    const d = r2 * size + c2;
    if (board[a] !== board[d] || board[b] !== board[c] || board[a] === board[b]) continue;
    const va = board[a]!;
    const vb = board[b]!;
    board[a] = vb;
    board[d] = vb;
    board[b] = va;
    board[c] = va;
    if (
      makesTriple(board, size, a) ||
      makesTriple(board, size, b) ||
      makesTriple(board, size, c) ||
      makesTriple(board, size, d)
    ) {
      board[a] = va;
      board[d] = va;
      board[b] = vb;
      board[c] = vb;
    }
  }
  return board;
}

function randomEdges(
  solution: CellValue[],
  size: number,
  density: number,
  rng: () => number,
): EdgeConstraint[] {
  const edges: EdgeConstraint[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const a = r * size + c;
      const neighbors = [c + 1 < size ? a + 1 : -1, r + 1 < size ? a + size : -1];
      for (const b of neighbors) {
        if (b < 0 || rng() >= density) continue;
        edges.push({ a, b, kind: solution[a] === solution[b] ? "eq" : "neq" });
      }
    }
  }
  return edges;
}

/**
 * Builds a random valid full board, sprinkles = / × marks, then adds givens
 * wherever a second solution disagrees with the intended one until only the
 * intended solution remains.
 */
export function generatePuzzle(
  size: number,
  { seed, edgeDensity = 0.25 }: GenerateOptions,
): GeneratedPuzzle {
  if (!isValidSize(size) || size < MIN_SIZE || size > MAX_SIZE) {
    throw new Error(`Board size must be an even number from ${MIN_SIZE} to ${MAX_SIZE}`);
  }
  const t0 = performance.now();
  const rng = mulberry32(seed);
  const solution = randomSolution(size, rng);
  const edges = randomEdges(solution, size, edgeDensity, rng);
  const givens = emptyBoard(size);
  const puzzle: Puzzle = {
    id: `gen-${size}-${seed}`,
    name: `${size}×${size} · seed ${seed}`,
    size,
    givens,
    edges,
    blurb: "",
  };

  for (let round = 0; round < size * size; round++) {
    const res = solvePuzzle(puzzle, { solutionLimit: 2 });
    if (res.stats.solutionsFound === 1) break;
    const rival = res.solutions.find((s) => s.some((v, i) => v !== solution[i]));
    if (!rival) break;
    const diff = rival.flatMap((v, i) => (v !== solution[i] ? [i] : []));
    const pick = diff[Math.floor(rng() * diff.length)]!;
    givens[pick] = solution[pick]!;
  }

  const givenCount = givens.filter((v) => v !== EMPTY).length;
  puzzle.blurb = `${givenCount} givens and ${edges.length} = / × marks, exactly one solution.`;

  return {
    puzzle,
    solution,
    givenCount,
    edgeCount: edges.length,
    generationMs: performance.now() - t0,
  };
}