"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PuzzleLab } from "@/components/puzzle-lab";
import { ScalingLab } from "@/components/scaling-lab";
import { MAX_SIZE, MIN_SIZE } from "@/lib/tango/generate";

export function TangoApp() {
  return (
    <div className="relative flex flex-1 flex-col">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="absolute -left-24 top-0 h-72 w-72 rounded-full bg-[radial-gradient(circle,oklch(0.88_0.08_75/_0.55),transparent_70%)] blur-2xl" />
        <div className="absolute -right-16 top-32 h-80 w-80 rounded-full bg-[radial-gradient(circle,oklch(0.86_0.06_230/_0.45),transparent_70%)] blur-2xl" />
      </div>

      <header className="relative z-10 border-b border-[color-mix(in_oklch,var(--ink)_10%,transparent)]">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 sm:px-6 sm:py-8">
          <p className="font-[family-name:var(--font-display)] text-4xl tracking-tight text-[var(--ink)] sm:text-5xl">
            Solstice
          </p>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
            A Tango solver lab. Solve boards from {MIN_SIZE}×{MIN_SIZE} to {MAX_SIZE}×{MAX_SIZE}, and see how
            backtracking, smart cell order, forced moves, and memory each change the work as boards grow.
          </p>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Tabs defaultValue="puzzle" className="gap-6">
          <TabsList>
            <TabsTrigger value="puzzle" className="px-3">
              Puzzle
            </TabsTrigger>
            <TabsTrigger value="scaling" className="px-3">
              Scaling
            </TabsTrigger>
          </TabsList>
          <TabsContent value="puzzle" keepMounted>
            <PuzzleLab />
          </TabsContent>
          <TabsContent value="scaling" keepMounted>
            <ScalingLab />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
