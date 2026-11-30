import type { ReactNode } from "react";
import { cn } from "cn";

export function Panel({
  title,
  subtitle,
  children,
  className,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-xl border border-[color-mix(in_oklch,var(--ink)_12%,transparent)] bg-[color-mix(in_oklch,white_72%,transparent)] p-4 backdrop-blur-sm",
        className,
      )}
    >
      <h2 className="font-[family-name:var(--font-display)] text-lg text-[var(--ink)]">{title}</h2>
      {subtitle && <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">{subtitle}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function ApproachCard() {
  const items: Array<[string, string]> = [
    ["Backtracking", "Try a symbol, keep going, undo when a rule breaks. Tango is a constraint puzzle, so this is the right base."],
    ["Smart order (MRV)", "Fill the cell with the fewest legal options first, so dead ends show up early."],
    ["Forced moves (pruning)", "Place every symbol the rules leave no choice about before guessing again."],
    ["Memory (memo)", "Remember board states that already failed so they are never explored twice."],
  ];
  return (
    <Panel title="How the solver works">
      <ul className="space-y-3 text-sm leading-relaxed text-[var(--ink-muted)]">
        {items.map(([name, text]) => (
          <li key={name}>
            <span className="font-medium text-[var(--ink)]">{name}</span> — {text}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function RulesCard() {
  return (
    <Panel title="Tango rules">
      <ul className="list-disc space-y-2 pl-4 text-sm leading-relaxed text-[var(--ink-muted)]">
        <li>Fill every cell with a sun or a moon.</li>
        <li>No three of the same symbol in a row, across or down.</li>
        <li>Each row and column has as many suns as moons, so the side length must be even.</li>
        <li>
          <strong className="text-[var(--ink)]">=</strong> between cells means same symbol,{" "}
          <strong className="text-[var(--ink)]">×</strong> means different.
        </li>
      </ul>
    </Panel>
  );
}
