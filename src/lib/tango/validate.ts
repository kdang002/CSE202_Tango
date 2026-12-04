import { EMPTY, isBoardCompleteAndValid } from "./solver";
import type { CellValue, EdgeConstraint } from "./types";

export type BoardCheckResult = "incomplete" | "valid" | "invalid";

export const BOARD_CHECK_MESSAGES: Record<BoardCheckResult, string> = {
  incomplete: "Board is incomplete — fill every cell before checking.",
  valid: "Check passed — this board satisfies all Tango rules.",
  invalid: "Check failed — this board breaks a Tango rule.",
};

/** Classify a board for the Check button and post-solve verification. */
export function validateBoard(
  board: CellValue[],
  size: number,
  edges: EdgeConstraint[],
): BoardCheckResult {
  if (board.length !== size * size || board.some((c) => c === EMPTY)) {
    return "incomplete";
  }
  return isBoardCompleteAndValid(board, size, edges) ? "valid" : "invalid";
}
