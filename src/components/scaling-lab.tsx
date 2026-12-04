"use client";

import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { Loader2, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Panel } from "@/components/info-cards";
import { useSolverWorker } from "@/hooks/use-solver-worker";
import { BENCH_CONFIGS, median, type ConfigId, type ScalingSample } from "@/lib/tango/bench";
import { MAX_SIZE, MIN_SIZE } from "@/lib/tango/generate";
import { randomSeed } from "@/lib/tango/rng";
import { formatCount, formatMs } from "@/lib/format";
import { cn } from "cn";

const TIME_LIMITS = [2_000, 5_000, 10_000, 20_000, 60_000];
/** High enough that a 1-minute wall-clock limit is what stops weak configs, not the node cap. */
const NODE_LIMIT = 200_000_000;
/** Casual default; slider can go up to MAX_SIZE (20). */
const DEFAULT_MAX_SIZE = 12;

const chartConfig = {
  full: { label: "Full stack", color: "oklch(0.72 0.14 75)" },
  prune: { label: "Prune, no memo", color: "oklch(0.62 0.12 160)" },
  mrv: { label: "MRV, no prune", color: "oklch(0.55 0.1 250)" },
  naive: { label: "Backtrack only", color: "oklch(0.55 0.18 25)" },
} satisfies ChartConfig;

type Cell = { nodes: number; ms: number; limitHits: number; runs: number; skipped: boolean };
type SizeRow = {
  size: number;
  trials: number;
  givens: number;
  edges: number;
  byConfig: Record<ConfigId, Cell>;
};

function aggregate(samples: ScalingSample[]): SizeRow[] {
  const sizes = [...new Set(samples.map((s) => s.size))].sort((a, b) => a - b);
  return sizes.map((size) => {
    const group = samples.filter((s) => s.size === size);
    const byConfig = {} as Record<ConfigId, Cell>;
    for (const config of BENCH_CONFIGS) {
      const runs = group.flatMap((s) => s.runs.filter((r) => r.configId === config.id));
      byConfig[config.id] = {
        nodes: median(runs.map((r) => r.stats.nodes)),
        ms: median(runs.map((r) => r.stats.elapsedMs)),
        limitHits: runs.filter((r) => r.stats.aborted).length,
        runs: runs.length,
        skipped: runs.length === 0 && group.some((s) => s.skipped.includes(config.id)),
      };
    }
    return {
      size,
      trials: group.length,
      givens: median(group.map((s) => s.givenCount)),
      edges: median(group.map((s) => s.edgeCount)),
      byConfig,
    };
  });
}

function sliderValue(v: number | readonly number[]): number {
  return Array.isArray(v) ? (v as number[])[0]! : (v as number);
}

export function ScalingLab() {
  const worker = useSolverWorker();
  const [maxSize, setMaxSize] = useState(DEFAULT_MAX_SIZE);
  const [trials, setTrials] = useState(5);
  const [edgeDensity, setEdgeDensity] = useState(0.25);
  const [timeLimitMs, setTimeLimitMs] = useState(2_000);
  const [seed, setSeed] = useState(1);
  const [samples, setSamples] = useState<ScalingSample[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastRunMs, setLastRunMs] = useState<number | null>(null);

  const sizes = useMemo(() => {
    const out: number[] = [];
    for (let n = MIN_SIZE; n <= maxSize; n += 2) out.push(n);
    return out;
  }, [maxSize]);

  const rows = useMemo(() => aggregate(samples), [samples]);
  const total = sizes.length * trials;

  function run(nextSeed = seed) {
    setSamples([]);
    setError(null);
    setRunning(true);
    setLastRunMs(null);
    setSeed(nextSeed);
    const t0 = performance.now();
    const id = worker.send(
      {
        type: "scale",
        sizes,
        trials,
        seed: nextSeed,
        edgeDensity,
        limits: { nodeLimit: NODE_LIMIT, timeLimitMs },
      },
      (msg) => {
        if (msg.type === "scale-sample") {
          setSamples((prev) => [...prev, msg.sample]);
        } else if (msg.type === "scale-done") {
          worker.release(id);
          setRunning(false);
          setLastRunMs(performance.now() - t0);
        } else if (msg.type === "error") {
          worker.release(id);
          setRunning(false);
          setError(msg.message);
        }
      },
    );
  }

  function stop() {
    worker.cancel();
    setRunning(false);
  }

  const chartRows = rows.map((row) => {
    const point: Record<string, number | string | null> = { label: `${row.size}×${row.size}` };
    for (const config of BENCH_CONFIGS) {
      const cell = row.byConfig[config.id];
      const usable = cell.runs > 0 && cell.limitHits * 2 < cell.runs;
      point[`${config.id}Nodes`] = usable ? cell.nodes : null;
      point[`${config.id}Ms`] = usable ? Math.max(cell.ms, 0.001) : null;
    }
    return point;
  });

  const nodeConfig: ChartConfig = Object.fromEntries(
    BENCH_CONFIGS.map((c) => [`${c.id}Nodes`, chartConfig[c.id]]),
  );
  const msConfig: ChartConfig = Object.fromEntries(
    BENCH_CONFIGS.map((c) => [`${c.id}Ms`, chartConfig[c.id]]),
  );

  const largest = rows.at(-1);
  const takeaway = (() => {
    if (!largest || running) return null;
    const full = largest.byConfig.full;
    const naive = largest.byConfig.naive;
    const n = `${largest.size}×${largest.size}`;
    if (naive.skipped || naive.limitHits * 2 >= Math.max(1, naive.runs)) {
      return `At ${n}, plain backtracking could not finish within the limit, while the full solver needed a median of ${formatCount(full.nodes)} nodes.`;
    }
    const ratio = naive.nodes / Math.max(1, full.nodes);
    return `At ${n}, the full solver needed a median of ${formatCount(full.nodes)} nodes versus ${formatCount(naive.nodes)} for plain backtracking, about ${formatCount(ratio)}× fewer.`;
  })();

  return (
    <div className="flex flex-col gap-6">
      <Panel
        title="Scaling run"
        subtitle="For each board size, builds several random puzzles that each have exactly one solution, then solves every puzzle with all four setups."
      >
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          <SliderField
            id="max-size"
            label="Largest board"
            display={`${MIN_SIZE}×${MIN_SIZE} to ${maxSize}×${maxSize}`}
            min={MIN_SIZE + 2}
            max={MAX_SIZE}
            step={2}
            value={maxSize}
            onChange={setMaxSize}
            disabled={running}
          />
          <SliderField
            id="trials"
            label="Puzzles per size"
            display={String(trials)}
            min={1}
            max={20}
            step={1}
            value={trials}
            onChange={setTrials}
            disabled={running}
          />
          <SliderField
            id="scale-density"
            label="= / × density"
            display={`${Math.round(edgeDensity * 100)}%`}
            min={0}
            max={0.5}
            step={0.05}
            value={edgeDensity}
            onChange={setEdgeDensity}
            disabled={running}
          />
          <div className="flex flex-col gap-2">
            <Label className="text-xs text-[var(--ink-muted)]">Time limit per solve</Label>
            <div className="flex gap-1">
              {TIME_LIMITS.map((ms) => (
                <Button
                  key={ms}
                  size="sm"
                  variant={timeLimitMs === ms ? "secondary" : "ghost"}
                  disabled={running}
                  onClick={() => setTimeLimitMs(ms)}
                >
                  {formatMs(ms)}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {running ? (
            <Button variant="outline" onClick={stop}>
              <Square data-icon="inline-start" />
              Stop
            </Button>
          ) : (
            <>
              <Button onClick={() => run()}>
                <Play data-icon="inline-start" />
                Run benchmark
              </Button>
              <Button variant="ghost" onClick={() => run(randomSeed())}>
                New puzzles
              </Button>
            </>
          )}
          <span className="text-xs tabular-nums text-[var(--ink-muted)]">
            {running ? (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="size-3 animate-spin" />
                {samples.length}/{total} puzzles
                {samples.at(-1) && ` · last: ${samples.at(-1)!.size}×${samples.at(-1)!.size}`}
              </span>
            ) : lastRunMs !== null ? (
              `${samples.length} puzzles in ${formatMs(lastRunMs)} · seed ${seed}`
            ) : (
              `seed ${seed}`
            )}
          </span>
        </div>
        {running && (
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-[color-mix(in_oklch,var(--ink)_8%,transparent)]">
            <div
              className="h-full bg-[var(--accent-sun)] transition-[width] duration-300"
              style={{ width: `${(samples.length / total) * 100}%` }}
            />
          </div>
        )}
        {error && <p className="mt-3 text-sm text-[var(--destructive)]">{error}</p>}
      </Panel>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[color-mix(in_oklch,var(--ink)_20%,transparent)] p-10 text-center text-sm text-[var(--ink-muted)]">
          {running ? "Building the first puzzles…" : "Run the benchmark to see how each setup grows with board size."}
        </div>
      ) : (
        <>
          {takeaway && (
            <p className="rounded-xl bg-[color-mix(in_oklch,var(--accent-sun)_14%,white)] px-4 py-3 text-sm leading-relaxed text-[var(--ink)]">
              {takeaway}
            </p>
          )}
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel
              title="Nodes explored"
              subtitle="Median per size, log scale. When memory never kicks in, Full stack and the dashed Prune line sit on top of each other."
            >
              <ScalingChart data={chartRows} config={nodeConfig} suffix="Nodes" format={formatCount} />
            </Panel>
            <Panel title="Solve time" subtitle="Median per size, log scale. Fast solves are repeated and averaged.">
              <ScalingChart data={chartRows} config={msConfig} suffix="Ms" format={formatMs} />
            </Panel>
          </div>
          <Panel title="Results by size" subtitle="Median nodes and time per setup. “limit” means the run hit the node or time cap.">
            <ResultsTable rows={rows} />
          </Panel>
        </>
      )}
    </div>
  );
}

function SliderField({
  id,
  label,
  display,
  min,
  max,
  step,
  value,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  display: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id} className="text-xs text-[var(--ink-muted)]">
          {label}
        </Label>
        <span className="text-xs tabular-nums text-[var(--ink)]">{display}</span>
      </div>
      <Slider
        id={id}
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={(v) => onChange(sliderValue(v))}
        disabled={disabled}
      />
    </div>
  );
}

function ScalingChart({
  data,
  config,
  suffix,
  format,
}: {
  data: Array<Record<string, number | string | null>>;
  config: ChartConfig;
  suffix: "Nodes" | "Ms";
  format: (n: number) => string;
}) {
  const values = data.flatMap((row) =>
    BENCH_CONFIGS.map((c) => row[`${c.id}${suffix}`]).filter(
      (v): v is number => typeof v === "number" && v > 0,
    ),
  );
  const lo = Math.floor(Math.log10(Math.min(...values, 1)));
  const hi = Math.ceil(Math.log10(Math.max(...values, 10)));
  const ticks = Array.from({ length: hi - lo + 1 }, (_, i) => 10 ** (lo + i));

  return (
    <ChartContainer config={config} className="aspect-[4/3] w-full sm:aspect-video">
      <LineChart data={data} margin={{ left: 4, right: 12, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis
          scale="log"
          domain={[ticks[0]!, ticks.at(-1)!]}
          ticks={ticks}
          tickLine={false}
          axisLine={false}
          width={suffix === "Ms" ? 64 : 52}
          tickFormatter={(v: number) => format(v)}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(value, name) => (
                <div className="flex w-full items-center justify-between gap-3">
                  <span className="text-muted-foreground">{config[String(name)]?.label}</span>
                  <span className="font-mono tabular-nums">{format(Number(value))}</span>
                </div>
              )}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        {BENCH_CONFIGS.map((c) => (
          <Line
            key={c.id}
            dataKey={`${c.id}${suffix}`}
            type="monotone"
            stroke={`var(--color-${c.id}${suffix})`}
            strokeWidth={c.id === "full" ? 3 : 2}
            strokeDasharray={c.id === "prune" ? "5 4" : undefined}
            dot={{ r: c.id === "full" ? 4 : 3 }}
            connectNulls={false}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ChartContainer>
  );
}

function ResultsTable({ rows }: { rows: SizeRow[] }) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Board</TableHead>
            <TableHead className="text-right">Puzzles</TableHead>
            <TableHead className="text-right">Givens</TableHead>
            <TableHead className="text-right">= / ×</TableHead>
            {BENCH_CONFIGS.map((c) => (
              <TableHead key={c.id} className="text-right">
                {c.label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.size}>
              <TableCell className="font-medium">
                {row.size}×{row.size}
              </TableCell>
              <TableCell className="text-right tabular-nums">{row.trials}</TableCell>
              <TableCell className="text-right tabular-nums">{formatCount(row.givens)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatCount(row.edges)}</TableCell>
              {BENCH_CONFIGS.map((c) => {
                const cell = row.byConfig[c.id];
                if (cell.skipped) {
                  return (
                    <TableCell key={c.id} className="text-right text-xs text-[var(--ink-muted)]">
                      skipped
                    </TableCell>
                  );
                }
                const limited = cell.limitHits > 0;
                return (
                  <TableCell key={c.id} className="text-right tabular-nums">
                    <div className={cn(limited && "text-[var(--destructive)]")}>
                      {formatCount(cell.nodes)}
                      {limited && <span className="ml-1 text-xs">limit ×{cell.limitHits}</span>}
                    </div>
                    <div className="text-xs text-[var(--ink-muted)]">{formatMs(cell.ms)}</div>
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
