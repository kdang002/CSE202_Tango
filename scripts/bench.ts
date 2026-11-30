import { BENCH_CONFIGS, median, runScaling, type ScalingSample } from "../src/lib/tango/bench";
import { MAX_SIZE, MIN_SIZE } from "../src/lib/tango/generate";
import { formatCount, formatMs } from "../src/lib/format";

function arg(name: string, fallback: number): number {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
}

const max = Math.min(MAX_SIZE, arg("max", MAX_SIZE));
const trials = arg("trials", 5);
const seed = arg("seed", 1);
const density = arg("density", 0.25);
const timeLimitMs = arg("time", 2000);

const sizes: number[] = [];
for (let n = MIN_SIZE; n <= max; n += 2) sizes.push(n);

console.log(`Sizes ${sizes.join(", ")} · ${trials} puzzles each · seed ${seed} · = / × density ${density}\n`);

const samples: ScalingSample[] = [];
for (const sample of runScaling({
  sizes,
  trials,
  seed,
  edgeDensity: density,
  limits: { nodeLimit: 5_000_000, timeLimitMs },
})) {
  samples.push(sample);
}

const header = ["board", ...BENCH_CONFIGS.map((c) => c.label)];
const rows = sizes.map((size) => {
  const group = samples.filter((s) => s.size === size);
  return [
    `${size}×${size}`,
    ...BENCH_CONFIGS.map((c) => {
      const runs = group.flatMap((s) => s.runs.filter((r) => r.configId === c.id));
      if (runs.length === 0) return "skipped";
      const limits = runs.filter((r) => r.stats.aborted).length;
      const nodes = formatCount(median(runs.map((r) => r.stats.nodes)));
      const ms = formatMs(median(runs.map((r) => r.stats.elapsedMs)));
      return `${nodes} n / ${ms}${limits ? ` (limit ×${limits})` : ""}`;
    }),
  ];
});

const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
const line = (cells: string[]) => cells.map((c, i) => c.padEnd(widths[i]!)).join("  ");
console.log(line(header));
console.log(widths.map((w) => "-".repeat(w)).join("  "));
for (const r of rows) console.log(line(r));
console.log("\nMedian nodes / median time per solve.");
