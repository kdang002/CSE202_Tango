"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Dices, Loader2, Play, RotateCcw, ShieldCheck, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { TangoBoard, EMPTY, MOON, SUN } from "@/components/tango-board";
import { ApproachCard, Panel, RulesCard } from "@/components/info-cards";
import { useSolverWorker } from "@/hooks/use-solver-worker";
import { BENCH_CONFIGS, type BenchRun } from "@/lib/tango/bench";
import { SIZE_OPTIONS } from "@/lib/tango/generate";
import { SAMPLE_PUZZLES, blankPuzzle } from "@/lib/tango/puzzles";
import { randomSeed } from "@/lib/tango/rng";
import {
  BOARD_CHECK_MESSAGES,
  validateBoard,
  type BoardCheckResult,
} from "@/lib/tango/validate";
import type { CellValue, EdgeConstraint, Puzzle } from "@/lib/tango/types";
import { formatCount, formatMs, plural } from "@/lib/format";
import { cn } from "cn";

const SOLVE_LIMITS = { nodeLimit: 5_000_000, timeLimitMs: 3_000 };
const FEEDBACK_MS = 1100;

type Mode = "cells" | "edges";
type Busy = "generate" | "solve" | null;

function cycleCell(v: CellValue): CellValue {
  if (v === EMPTY) return SUN;
  if (v === SUN) return MOON;
  return EMPTY;
}

function cycleEdge(edges: EdgeConstraint[], a: number, b: number): EdgeConstraint[] {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const idx = edges.findIndex((e) => Math.min(e.a, e.b) === lo && Math.max(e.a, e.b) === hi);
  if (idx === -1) return [...edges, { a: lo, b: hi, kind: "eq" }];
  if (edges[idx]!.kind === "eq") {
    const next = edges.slice();
    next[idx] = { a: lo, b: hi, kind: "neq" };
    return next;
  }
  return edges.filter((_, i) => i !== idx);
}

export function PuzzleLab() {
  const worker = useSolverWorker();
  const [puzzle, setPuzzle] = useState<Puzzle>(SAMPLE_PUZZLES[0]!);
  const [board, setBoard] = useState<CellValue[]>(SAMPLE_PUZZLES[0]!.givens);
  const [edges, setEdges] = useState<EdgeConstraint[]>(SAMPLE_PUZZLES[0]!.edges);
  const [edgeDensity, setEdgeDensity] = useState(0.25);
  const [seed, setSeed] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>("cells");
  const [highlight, setHighlight] = useState<number | null>(null);
  const [status, setStatus] = useState(SAMPLE_PUZZLES[0]!.blurb);
  const [error, setError] = useState<string | null>(null);
  const [runs, setRuns] = useState<BenchRun[]>([]);
  const [busy, setBusy] = useState<Busy>(null);
  const [animating, setAnimating] = useState(false);
  const [feedback, setFeedback] = useState<BoardCheckResult | null>(null);
  const animRef = useRef<number | null>(null);
  const feedbackRef = useRef<number | null>(null);

  const locked = useMemo(() => puzzle.givens.map((v) => v !== EMPTY), [puzzle]);

  useEffect(
    () => () => {
      stopAnimation();
      clearFeedbackTimer();
    },
    [],
  );

  function clearFeedbackTimer() {
    if (feedbackRef.current) window.clearTimeout(feedbackRef.current);
    feedbackRef.current = null;
  }

  function showFeedback(result: BoardCheckResult) {
    clearFeedbackTimer();
    setFeedback(result);
    feedbackRef.current = window.setTimeout(() => {
      setFeedback(null);
      feedbackRef.current = null;
    }, FEEDBACK_MS);
  }

  function clearFeedback() {
    clearFeedbackTimer();
    setFeedback(null);
  }

  function stopAnimation() {
    if (animRef.current) window.clearTimeout(animRef.current);
    animRef.current = null;
    setAnimating(false);
  }

  function load(next: Puzzle, nextSeed: number | null = null) {
    stopAnimation();
    clearFeedback();
    setPuzzle(next);
    setBoard(next.givens.slice());
    setEdges(next.edges.map((e) => ({ ...e })));
    setSeed(nextSeed);
    setHighlight(null);
    setRuns([]);
    setError(null);
    setStatus(next.blurb);
    setMode("cells");
  }

  function generate(size: number, nextSeed = randomSeed()) {
    stopAnimation();
    clearFeedback();
    setBusy("generate");
    setError(null);
    setStatus(`Building a ${size}×${size} puzzle with exactly one solution…`);
    const id = worker.send({ type: "generate", size, seed: nextSeed, edgeDensity }, (msg) => {
      worker.release(id);
      setBusy(null);
      if (msg.type === "generated") {
        load(msg.result.puzzle, nextSeed);
        setStatus(`${msg.result.puzzle.blurb} Built in ${formatMs(msg.result.generationMs)}.`);
      } else if (msg.type === "error") {
        setError(msg.message);
      }
    });
  }

  function verifyAndPresent(solution: CellValue[], size: number, edgeList: EdgeConstraint[]) {
    const result = validateBoard(solution, size, edgeList);
    showFeedback(result);
    if (result !== "valid") {
      setError("Solver returned an invalid board — the result was rejected.");
      setStatus("Solve finished, but verification failed.");
      return false;
    }
    setError(null);
    return true;
  }

  function solve(animate: boolean) {
    stopAnimation();
    clearFeedback();
    const emptyCount = board.filter((c) => c === EMPTY).length;
    const start = emptyCount === 0 ? puzzle.givens.slice() : board.slice();
    const startPuzzle: Puzzle = { ...puzzle, givens: start, edges };
    setBoard(start);
    setBusy("solve");
    setError(null);
    setStatus("Solving and benchmarking all four setups…");

    const id = worker.send({ type: "solve", puzzle: startPuzzle, limits: SOLVE_LIMITS }, (msg) => {
      worker.release(id);
      setBusy(null);
      if (msg.type === "error") {
        setError(msg.message);
        showFeedback("invalid");
        return;
      }
      if (msg.type !== "solved") return;
      const { primary, runs: benchRuns } = msg;
      setRuns(benchRuns);
      const s = primary.stats;
      if (s.aborted === "invalid") {
        setStatus("These starting cells already break a rule, so there is nothing to solve.");
        return;
      }
      if (!s.solved) {
        setStatus(
          s.aborted
            ? `Stopped at the ${s.aborted === "time" ? "time" : "node"} limit after ${plural(s.nodes, "node")}.`
            : `No solution exists. Proved in ${plural(s.nodes, "node")}.`,
        );
        return;
      }

      const finishVerified = () => {
        if (!verifyAndPresent(primary.board, puzzle.size, edges)) return;
        setStatus(
          `Solved and verified: ${plural(s.nodes, "node")}, ${plural(s.guesses, "guess")}, ${formatCount(s.forcedPlacements)} forced, ${formatMs(s.elapsedMs)}.`,
        );
      };

      const sequence = primary.steps.filter((step) => step.kind !== "given");
      if (!animate || sequence.length === 0) {
        setBoard(primary.board);
        setHighlight(null);
        finishVerified();
        return;
      }
      const working = start.slice();
      const delay = Math.max(10, Math.min(55, 2400 / sequence.length));
      let frame = 0;
      setAnimating(true);
      const tick = () => {
        if (frame >= sequence.length) {
          setBoard(primary.board);
          setHighlight(null);
          setAnimating(false);
          finishVerified();
          return;
        }
        const step = sequence[frame++]!;
        working[step.index] = step.value;
        setBoard(working.slice());
        setHighlight(step.index);
        animRef.current = window.setTimeout(tick, delay);
      };
      tick();
    });
  }

  function checkBoard() {
    clearFeedback();
    setError(null);
    const result = validateBoard(board, puzzle.size, edges);
    showFeedback(result);
    setStatus(BOARD_CHECK_MESSAGES[result]);
  }

  function cancel() {
    worker.cancel();
    setBusy(null);
    setStatus("Cancelled.");
  }

  function reset() {
    stopAnimation();
    clearFeedback();
    setBoard(puzzle.givens.slice());
    setEdges(puzzle.edges.map((e) => ({ ...e })));
    setHighlight(null);
    setRuns([]);
    setError(null);
    setStatus("Back to the starting cells.");
  }

  const disabled = busy !== null || animating;
  const maxNodes = Math.max(1, ...runs.map((r) => r.stats.nodes));

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)]">
      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-4 rounded-xl border border-[color-mix(in_oklch,var(--ink)_12%,transparent)] bg-[color-mix(in_oklch,white_60%,transparent)] p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-medium tracking-wide text-[var(--ink-muted)] uppercase">Size</span>
            {SIZE_OPTIONS.map((n) => (
              <Button
                key={n}
                size="sm"
                variant={puzzle.size === n && puzzle.id.startsWith("gen-") ? "default" : "outline"}
                disabled={disabled}
                onClick={() => generate(n)}
              >
                {n}×{n}
              </Button>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="edge-density" className="text-xs text-[var(--ink-muted)]">
                  = / × density for new puzzles
                </Label>
                <span className="text-xs tabular-nums text-[var(--ink)]">{Math.round(edgeDensity * 100)}%</span>
              </div>
              <Slider
                id="edge-density"
                min={0}
                max={0.5}
                step={0.05}
                value={[edgeDensity]}
                onValueChange={(v) => setEdgeDensity(Array.isArray(v) ? v[0]! : v)}
                disabled={disabled}
              />
            </div>
            <Button variant="secondary" disabled={disabled} onClick={() => generate(puzzle.size)}>
              <Dices data-icon="inline-start" />
              New {puzzle.size}×{puzzle.size}
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
            <span className="font-medium tracking-wide uppercase">6×6 classics</span>
            {SAMPLE_PUZZLES.map((p) => (
              <Button
                key={p.id}
                size="xs"
                variant={puzzle.id === p.id ? "default" : "ghost"}
                disabled={disabled}
                onClick={() => load(p)}
              >
                {p.name}
              </Button>
            ))}
            <Button size="xs" variant="ghost" disabled={disabled} onClick={() => load(blankPuzzle(puzzle.size))}>
              Blank {puzzle.size}×{puzzle.size}
            </Button>
          </div>
        </div>

        <div
          className={cn(
            "relative",
            feedback && "board-feedback",
            feedback === "incomplete" && "board-feedback-incomplete",
            feedback === "valid" && "board-feedback-valid",
            feedback === "invalid" && "board-feedback-invalid",
          )}
        >
          <TangoBoard
            size={puzzle.size}
            board={board}
            edges={edges}
            locked={locked}
            highlightIndex={highlight}
            edgeEditMode={mode === "edges"}
            onCellClick={
              disabled || mode !== "cells"
                ? undefined
                : (i) => {
                    clearFeedback();
                    setError(null);
                    setBoard((prev) => prev.map((v, j) => (j === i ? cycleCell(v) : v)));
                    setRuns([]);
                  }
            }
            onEdgeClick={(a, b) => {
              clearFeedback();
              setError(null);
              setEdges((prev) => cycleEdge(prev, a, b));
              setRuns([]);
            }}
            className={cn(busy === "generate" && "opacity-40 transition-opacity")}
          />
          {busy === "generate" && (
            <div className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="size-8 animate-spin text-[var(--ink-muted)]" />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => solve(true)} disabled={disabled}>
            {busy === "solve" ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <Play data-icon="inline-start" />}
            Solve & animate
          </Button>
          <Button variant="secondary" onClick={() => solve(false)} disabled={disabled}>
            <Zap data-icon="inline-start" />
            Solve instantly
          </Button>
          <Button variant="outline" onClick={checkBoard} disabled={disabled}>
            <ShieldCheck data-icon="inline-start" />
            Check
          </Button>
          <Button variant="outline" onClick={reset} disabled={busy !== null}>
            <RotateCcw data-icon="inline-start" />
            Reset
          </Button>
          {busy && (
            <Button variant="ghost" onClick={cancel}>
              Cancel
            </Button>
          )}
          <div className="ml-auto flex gap-1">
            <Button size="sm" variant={mode === "cells" ? "secondary" : "ghost"} onClick={() => setMode("cells")}>
              Edit cells
            </Button>
            <Button size="sm" variant={mode === "edges" ? "secondary" : "ghost"} onClick={() => setMode("edges")}>
              Edit = / ×
            </Button>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-[var(--ink-muted)]" aria-live="polite">
          {status}
          {seed !== null && <span className="ml-2 text-xs tabular-nums opacity-70">seed {seed}</span>}
        </p>
        {error && <p className="text-sm text-[var(--destructive)]">{error}</p>}
      </section>

      <aside className="flex flex-col gap-6">
        <Panel
          title="This puzzle, four ways"
          subtitle="Nodes = how many times the solver stopped to try something. Fewer is better. Times are averaged over repeat runs."
        >
          {runs.length === 0 ? (
            <p className="text-sm text-[var(--ink-muted)]">Solve the board to compare setups.</p>
          ) : (
            <div className="space-y-3">
              {BENCH_CONFIGS.map((config) => {
                const run = runs.find((r) => r.configId === config.id);
                if (!run) return null;
                const s = run.stats;
                const width = (Math.log10(s.nodes + 1) / Math.log10(maxNodes + 1)) * 100;
                return (
                  <div key={config.id} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-medium text-[var(--ink)]">{config.label}</span>
                      <span className="text-sm tabular-nums text-[var(--ink)]">
                        {s.aborted ? `limit (${plural(s.nodes, "node")})` : plural(s.nodes, "node")}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[color-mix(in_oklch,var(--ink)_8%,transparent)]">
                      <div
                        className={cn(
                          "h-full rounded-full transition-[width] duration-500",
                          s.aborted ? "bg-[var(--destructive)]" : "bg-[var(--accent-moon)]",
                        )}
                        style={{ width: `${Math.max(3, width)}%` }}
                      />
                    </div>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {formatMs(s.elapsedMs)} · {plural(s.guesses, "guess")} · {formatCount(s.forcedPlacements)} forced · memo{" "}
                      {formatCount(s.memoHits)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
        <ApproachCard />
        <RulesCard />
      </aside>
    </div>
  );
}
