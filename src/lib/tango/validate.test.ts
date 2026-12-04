import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SAMPLE_PUZZLES } from "./puzzles";
import { EMPTY, solvePuzzle } from "./solver";
import { validateBoard } from "./validate";

describe("validateBoard", () => {
  it("reports incomplete when any cell is empty", () => {
    const p = SAMPLE_PUZZLES[0]!;
    assert.equal(validateBoard(p.givens, p.size, p.edges), "incomplete");
  });

  it("reports valid for a real solution", () => {
    const p = SAMPLE_PUZZLES[0]!;
    const res = solvePuzzle(p);
    assert.ok(res.stats.solved);
    assert.equal(validateBoard(res.board, p.size, p.edges), "valid");
  });

  it("reports invalid for a full board that breaks a rule", () => {
    const p = SAMPLE_PUZZLES[0]!;
    const res = solvePuzzle(p);
    const bad = res.board.slice();
    // Force three identical symbols in the first row when possible.
    bad[0] = 1;
    bad[1] = 1;
    bad[2] = 1;
    assert.ok(bad.every((c) => c !== EMPTY));
    assert.equal(validateBoard(bad, p.size, p.edges), "invalid");
  });
});
