import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BENCH_CONFIGS } from "./bench";
import { SIZE_OPTIONS, generatePuzzle } from "./generate";
import { SAMPLE_PUZZLES } from "./puzzles";
import { isBoardCompleteAndValid, solvePuzzle } from "./solver";
import type { Puzzle } from "./types";

describe("solvePuzzle", () => {
  it("solves every sample with a valid, unique answer", () => {
    for (const p of SAMPLE_PUZZLES) {
      const res = solvePuzzle(p);
      assert.ok(res.stats.solved, p.id);
      assert.ok(isBoardCompleteAndValid(res.board, p.size, p.edges), p.id);
      assert.equal(solvePuzzle(p, { solutionLimit: 2 }).stats.solutionsFound, 1, p.id);
    }
  });

  it("finds the same solution with every benchmark setup", () => {
    const { puzzle, solution } = generatePuzzle(8, { seed: 11 });
    for (const config of BENCH_CONFIGS) {
      const res = solvePuzzle(puzzle, config.options);
      assert.deepEqual(res.board, solution, config.id);
    }
  });

  it("rejects givens that already break a rule", () => {
    const bad: Puzzle = { ...SAMPLE_PUZZLES[0]!, givens: SAMPLE_PUZZLES[0]!.givens.slice() };
    bad.givens[0] = 1;
    bad.givens[1] = 1;
    bad.givens[2] = 1;
    assert.equal(solvePuzzle(bad).stats.aborted, "invalid");
  });

  it("reports unsolvable puzzles without hitting a limit", () => {
    const p: Puzzle = {
      id: "x",
      name: "x",
      size: 4,
      givens: Array(16).fill(0),
      edges: [
        { a: 0, b: 1, kind: "eq" },
        { a: 1, b: 2, kind: "eq" },
      ],
      blurb: "",
    };
    const res = solvePuzzle(p);
    assert.equal(res.stats.solved, false);
    assert.equal(res.stats.aborted, null);
  });

  it("stops at the node limit", () => {
    const { puzzle } = generatePuzzle(12, { seed: 3 });
    const res = solvePuzzle(puzzle, { useMrv: false, usePropagation: false, useMemo: false, nodeLimit: 50 });
    assert.equal(res.stats.aborted, "nodes");
  });
});

describe("generatePuzzle", () => {
  it("builds uniquely solvable puzzles at every supported size", () => {
    for (const size of SIZE_OPTIONS) {
      for (const seed of [1, 2, 3]) {
        const g = generatePuzzle(size, { seed });
        assert.ok(isBoardCompleteAndValid(g.solution, size, g.puzzle.edges), `${size}/${seed}`);
        const res = solvePuzzle(g.puzzle, { solutionLimit: 2 });
        assert.equal(res.stats.solutionsFound, 1, `${size}/${seed}`);
        assert.deepEqual(res.board, g.solution);
      }
    }
  });

  it("is reproducible for a given seed", () => {
    const a = generatePuzzle(10, { seed: 99 });
    const b = generatePuzzle(10, { seed: 99 });
    assert.deepEqual(a.puzzle.givens, b.puzzle.givens);
    assert.deepEqual(a.puzzle.edges, b.puzzle.edges);
  });

  it("rejects odd or out-of-range sizes", () => {
    assert.throws(() => generatePuzzle(7, { seed: 1 }));
    assert.throws(() => generatePuzzle(22, { seed: 1 }));
  });
});
