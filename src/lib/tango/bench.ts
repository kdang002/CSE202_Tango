import { generatePuzzle } from "./generate";
import { solvePuzzle } from "./solver";
import type { Puzzle, SolveStats, SolverOptions } from "./types";

export type ConfigId = "full" | "naive" | "mrv" | "prune";

export type BenchConfig = {
  id: ConfigId;
  label: string;
  description: string;
  options: SolverOptions;
};

export const BENCH_CONFIGS: BenchConfig[] = [
  {
    id: "full",
    label: "Full stack",
    description: "Smart cell order + forced moves + remembered dead ends",
    options: { useMrv: true, usePropagation: true, useMemo: true },
  },
  {
    id: "prune",
    label: "Prune, no memo",
    description: "Smart cell order + forced moves",
    options: { useMrv: true, usePropagation: true, useMemo: false },
  },
  {
    id: "mrv",
    label: "MRV, no prune",
    description: "Smart cell order only",
    options: { useMrv: true, usePropagation: false, useMemo: false },
  },
  {
    id: "naive",
    label: "Backtrack only",
    description: "Fill cells left to right, undo on conflict",
    options: { useMrv: false, usePropagation: false, useMemo: false },
  },
];

export type Limits = { nodeLimit: number; timeLimitMs: number };

export type BenchRun = { configId: ConfigId; stats: SolveStats; repeats: number };

/**
 * Browsers coarsen performance.now() to ~0.1 ms, so fast solves are repeated
 * until enough wall time accumulates to report a meaningful average.
 */
export function timedSolve(
  puzzle: Puzzle,
  options: SolverOptions,
  limits: Limits,
): { stats: SolveStats; repeats: number } {
  const first = solvePuzzle(puzzle, { ...options, ...limits });
  if (first.stats.aborted || first.stats.elapsedMs >= 5) {
    return { stats: first.stats, repeats: 1 };
  }
  let total = first.stats.elapsedMs;
  let repeats = 1;
  const t0 = performance.now();
  while (repeats < 500 && performance.now() - t0 < 25) {
    solvePuzzle(puzzle, { ...options, ...limits });
    repeats++;
  }
  total = first.stats.elapsedMs + (performance.now() - t0);
  return { stats: { ...first.stats, elapsedMs: total / repeats }, repeats };
}

export function benchPuzzle(
  puzzle: Puzzle,
  limits: Limits,
  configIds: ConfigId[] = BENCH_CONFIGS.map((c) => c.id),
): BenchRun[] {
  return BENCH_CONFIGS.filter((c) => configIds.includes(c.id)).map((c) => {
    const { stats, repeats } = timedSolve(puzzle, c.options, limits);
    return { configId: c.id, stats, repeats };
  });
}

export type ScalingRequest = {
  sizes: number[];
  trials: number;
  seed: number;
  edgeDensity: number;
  limits: Limits;
};

export type ScalingSample = {
  size: number;
  trial: number;
  seed: number;
  givenCount: number;
  edgeCount: number;
  generationMs: number;
  runs: BenchRun[];
  /** Configs skipped because they already failed at a smaller size. */
  skipped: ConfigId[];
};

/**
 * Runs every config on the same generated puzzles for each size. A config that
 * hits its limit on every trial of one size is skipped at larger sizes.
 */
export function* runScaling(req: ScalingRequest): Generator<ScalingSample> {
  const retired = new Set<ConfigId>();
  for (const size of req.sizes) {
    const failures = new Map<ConfigId, number>();
    for (let trial = 0; trial < req.trials; trial++) {
      const seed = req.seed + size * 1009 + trial * 7919;
      const gen = generatePuzzle(size, { seed, edgeDensity: req.edgeDensity });
      const active = BENCH_CONFIGS.map((c) => c.id).filter((id) => !retired.has(id));
      const runs = benchPuzzle(gen.puzzle, req.limits, active);
      for (const run of runs) {
        if (run.stats.aborted) failures.set(run.configId, (failures.get(run.configId) ?? 0) + 1);
      }
      yield {
        size,
        trial,
        seed,
        givenCount: gen.givenCount,
        edgeCount: gen.edgeCount,
        generationMs: gen.generationMs,
        runs,
        skipped: [...retired],
      };
    }
    for (const [id, count] of failures) {
      if (count >= req.trials) retired.add(id);
    }
  }
}

export function median(values: number[]): number {
  if (values.length === 0) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}
