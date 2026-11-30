"use client";

import { cn } from "cn";
import type { CellValue, EdgeConstraint, EdgeKind } from "@/lib/tango/types";
import { EMPTY, MOON, SUN } from "@/lib/tango/solver";

type Props = {
  size: number;
  board: CellValue[];
  edges: EdgeConstraint[];
  locked?: boolean[];
  highlightIndex?: number | null;
  onCellClick?: (index: number) => void;
  onEdgeClick?: (a: number, b: number) => void;
  edgeEditMode?: boolean;
  className?: string;
};

function SunGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="5.5" fill="currentColor" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <rect
          key={deg}
          x="11.2"
          y="1.5"
          width="1.6"
          height="3.2"
          rx="0.8"
          fill="currentColor"
          transform={`rotate(${deg} 12 12)`}
        />
      ))}
    </svg>
  );
}

function MoonGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path fill="currentColor" d="M14.5 3.2a8.8 8.8 0 1 0 6.3 15.1A7.2 7.2 0 0 1 14.5 3.2Z" />
    </svg>
  );
}

function edgeKey(a: number, b: number) {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

function EdgeMark({
  kind,
  editable,
  direction,
  onClick,
}: {
  kind: EdgeKind | undefined;
  editable: boolean;
  direction: "right" | "down";
  onClick?: () => void;
}) {
  if (!kind && !editable) return null;
  const label = kind === "eq" ? "Same symbol" : kind === "neq" ? "Different symbols" : "Add mark";
  return (
    <button
      type="button"
      disabled={!editable}
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "absolute z-10 flex items-center justify-center rounded-full font-semibold leading-none",
        "size-[var(--mark)] text-[length:calc(var(--mark)*0.85)]",
        direction === "right"
          ? "top-1/2 left-full -translate-x-1/2 -translate-y-1/2"
          : "top-full left-1/2 -translate-x-1/2 -translate-y-1/2",
        editable
          ? "bg-[var(--board-cell)] shadow-sm ring-1 ring-[color-mix(in_oklch,var(--ink)_20%,transparent)] hover:scale-110"
          : "pointer-events-none bg-[var(--board-cell)]",
        kind ? "text-[var(--ink)]" : "text-[var(--ink-muted)]",
      )}
    >
      {kind === "eq" ? "=" : kind === "neq" ? "×" : "+"}
    </button>
  );
}

export function TangoBoard({
  size,
  board,
  edges,
  locked,
  highlightIndex,
  onCellClick,
  onEdgeClick,
  edgeEditMode = false,
  className,
}: Props) {
  const edgeMap = new Map(edges.map((e) => [edgeKey(e.a, e.b), e.kind]));
  const maxWidth = size <= 6 ? "28rem" : size <= 8 ? "32rem" : "36rem";

  return (
    <div
      className={cn("relative mx-auto aspect-square w-full @container", className)}
      style={{ maxWidth }}
    >
      <div
        className="grid h-full w-full gap-[2px] rounded-md bg-[color-mix(in_oklch,var(--ink)_18%,transparent)] p-[2px]"
        style={{
          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          ["--mark" as string]: `max(0.85rem, calc(100cqw / ${size} * 0.4))`,
        }}
      >
        {board.map((value, index) => {
          const row = Math.floor(index / size);
          const col = index % size;
          const right = col + 1 < size ? index + 1 : null;
          const below = row + 1 < size ? index + size : null;

          return (
            <div key={index} className="relative min-h-0 min-w-0">
              <button
                type="button"
                disabled={!onCellClick || edgeEditMode}
                onClick={() => onCellClick?.(index)}
                className={cn(
                  "flex h-full w-full items-center justify-center transition-colors duration-200",
                  "bg-[var(--board-cell)] text-[var(--ink)]",
                  locked?.[index] && "bg-[var(--board-given)]",
                  !edgeEditMode && onCellClick && "cursor-pointer hover:bg-[var(--board-cell-hover)]",
                  highlightIndex === index && "ring-2 ring-[var(--accent-sun)] ring-inset",
                )}
                aria-label={`Row ${row + 1} column ${col + 1}: ${
                  value === SUN ? "sun" : value === MOON ? "moon" : "empty"
                }`}
              >
                {value === SUN && (
                  <SunGlyph className="size-[58%] text-[var(--accent-sun)] animate-in fade-in zoom-in-75 duration-300" />
                )}
                {value === MOON && (
                  <MoonGlyph className="size-[54%] text-[var(--accent-moon)] animate-in fade-in zoom-in-75 duration-300" />
                )}
              </button>
              {right !== null && (
                <EdgeMark
                  direction="right"
                  kind={edgeMap.get(edgeKey(index, right))}
                  editable={edgeEditMode}
                  onClick={() => onEdgeClick?.(index, right)}
                />
              )}
              {below !== null && (
                <EdgeMark
                  direction="down"
                  kind={edgeMap.get(edgeKey(index, below))}
                  editable={edgeEditMode}
                  onClick={() => onEdgeClick?.(index, below)}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export { EMPTY, SUN, MOON };
