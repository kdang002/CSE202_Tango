import type { BenchRun, Limits, ScalingRequest, ScalingSample } from "./bench";
import type { GeneratedPuzzle } from "./generate";
import type { Puzzle, SolveResult } from "./types";

export type WorkerRequest =
  | { id: number; type: "generate"; size: number; seed: number; edgeDensity: number }
  | { id: number; type: "solve"; puzzle: Puzzle; limits: Limits }
  | ({ id: number; type: "scale" } & ScalingRequest);

export type WorkerResponse =
  | { id: number; type: "generated"; result: GeneratedPuzzle }
  | { id: number; type: "solved"; primary: SolveResult; runs: BenchRun[] }
  | { id: number; type: "scale-sample"; sample: ScalingSample }
  | { id: number; type: "scale-done" }
  | { id: number; type: "error"; message: string };
