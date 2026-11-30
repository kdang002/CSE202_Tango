import { emptyBoard } from "./solver";
import type { EdgeConstraint, Puzzle } from "./types";

function edge(
  a: number,
  b: number,
  kind: EdgeConstraint["kind"],
): EdgeConstraint {
  return { a, b, kind };
}

/** Hand-checked 6×6 boards, each generated from a complete valid solution. */
export const SAMPLE_PUZZLES: Puzzle[] = [
  {
    id: "dawn-parade",
    name: "Dawn Parade",
    size: 6,
    blurb: "Propagation finishes most of the board; naive search still wanders.",
    givens: [
      2, 1, 0, 0, 1, 2, 1, 2, 0, 1, 1, 2, 0, 0, 0, 0, 2, 0, 2, 2, 0, 0, 2, 0, 0,
      0, 0, 2, 0, 2, 1, 0, 0, 2, 0, 1,
    ],
    edges: [
      edge(1, 2, "neq"),
      edge(7, 13, "neq"),
      edge(8, 9, "neq"),
      edge(10, 16, "neq"),
      edge(12, 18, "eq"),
      edge(15, 21, "neq"),
      edge(19, 20, "neq"),
      edge(22, 23, "neq"),
      edge(29, 35, "neq"),
    ],
  },
  {
    id: "soft-eclipse",
    name: "Soft Eclipse",
    size: 6,
    blurb: "Sparse edges — the row and column quotas carry more of the load.",
    givens: [
      0, 0, 2, 2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, 1, 2, 2,
      0, 0, 0, 0, 0, 1, 2, 0, 1, 1, 2,
    ],
    edges: [
      edge(4, 10, "neq"),
      edge(7, 8, "neq"),
      edge(7, 13, "neq"),
      edge(9, 15, "neq"),
      edge(10, 11, "neq"),
      edge(11, 17, "eq"),
      edge(19, 25, "neq"),
      edge(25, 26, "neq"),
      edge(27, 28, "neq"),
      edge(27, 33, "eq"),
      edge(30, 31, "neq"),
    ],
  },
  {
    id: "midnight-knot",
    name: "Midnight Knot",
    size: 6,
    blurb: "More empty cells — compare naive backtracking with MRV and pruning.",
    givens: [
      0, 0, 0, 0, 2, 1, 0, 0, 1, 0, 0, 1, 2, 0, 0, 0, 1, 0, 0, 2, 0, 0, 1, 0, 0,
      0, 0, 1, 0, 0, 1, 1, 2, 0, 0, 0,
    ],
    edges: [
      edge(1, 2, "neq"),
      edge(2, 8, "eq"),
      edge(4, 5, "neq"),
      edge(5, 11, "eq"),
      edge(6, 7, "neq"),
      edge(8, 9, "neq"),
      edge(13, 19, "neq"),
      edge(15, 16, "eq"),
      edge(18, 24, "neq"),
      edge(20, 26, "neq"),
      edge(28, 29, "eq"),
      edge(30, 31, "eq"),
      edge(32, 33, "eq"),
      edge(33, 34, "neq"),
    ],
  },
];

export function blankPuzzle(size = 6): Puzzle {
  return {
    id: `blank-${size}`,
    name: `Blank ${size}×${size}`,
    size,
    blurb: "Click cells for givens. Use edge mode to place = / × between neighbors.",
    givens: emptyBoard(size),
    edges: [],
  };
}
