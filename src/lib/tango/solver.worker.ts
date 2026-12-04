import { benchPuzzle, runScaling } from "./bench";
import { generatePuzzle } from "./generate";
import { isBoardCompleteAndValid, solvePuzzle } from "./solver";
import type { WorkerRequest, WorkerResponse } from "./worker-protocol";

const post = (msg: WorkerResponse) => self.postMessage(msg);

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  try {
    switch (req.type) {
      case "generate": {
        const result = generatePuzzle(req.size, {
          seed: req.seed,
          edgeDensity: req.edgeDensity,
        });
        post({ id: req.id, type: "generated", result });
        break;
      }
      case "solve": {
        const primary = solvePuzzle(req.puzzle, { recordSteps: true, ...req.limits });
        if (
          primary.stats.solved &&
          !isBoardCompleteAndValid(primary.board, req.puzzle.size, req.puzzle.edges)
        ) {
          post({
            id: req.id,
            type: "error",
            message: "Solver returned an invalid board — the result was rejected.",
          });
          break;
        }
        const runs = benchPuzzle(req.puzzle, req.limits);
        post({ id: req.id, type: "solved", primary, runs });
        break;
      }
      case "scale": {
        for (const sample of runScaling(req)) {
          post({ id: req.id, type: "scale-sample", sample });
        }
        post({ id: req.id, type: "scale-done" });
        break;
      }
    }
  } catch (err) {
    post({
      id: req.id,
      type: "error",
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
