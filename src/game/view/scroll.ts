// src/game/view/scroll.ts
// Pure reel-scroll math (SPEC 6.3 / tasks/T08-reels.md).
// No Pixi imports: testable in Node, no renderer required.

export interface ScrollPlan {
  /** Cells travelled before landing (>= minTravelCells). */
  readonly travelCells: number;
  readonly durationMs: number;
  readonly delayMs: number;
}

export interface ReelTiming {
  readonly delayMs: number;
  readonly durationMs: number;
}

/** Base/turbo stagger and duration for a column (SPEC 6.2). */
export function planReelTiming(column: number, options: { turbo: boolean; anticipation?: boolean }): ReelTiming {
  // T08 tests: col 4 turbo -> 180 ms (4 * 45); keep base stagger 80 ms per col.
  const delayMs = column * (options.turbo ? 45 : 80);
  let durationMs = (options.turbo ? 320 : 900) + column * (options.turbo ? 45 : 120);
  if (options.anticipation && column === 4) {
    durationMs += options.turbo ? 250 : 600;
  }
  return { delayMs, durationMs };
}

export function planScroll(input: {
  readonly startStop: number;
  readonly endStop: number;
  readonly stripLength: number;
  readonly durationMs: number;
  readonly delayMs?: number;
  readonly extraLoops?: number;
  readonly minTravelCells?: number;
}): ScrollPlan {
  const L = input.stripLength;
  const raw = ((input.startStop - input.endStop) % L + L) % L; // cells downward to reach endStop
  let travel = raw + L * (input.extraLoops ?? 3);
  const min = input.minTravelCells ?? (L * 2 + 5);
  while (travel < min) {
    travel += L;
  }
  return { travelCells: travel, durationMs: input.durationMs, delayMs: input.delayMs ?? 0 };
}

/** Window start (0..L-1) and fractional offset for a given linear progress 0..1. */
export function scrollFrame(plan: ScrollPlan, startStop: number, stripLength: number, progress: number): {
  readonly base: number;
  readonly frac: number;
} {
  // Clamp progress so pre-delay / post-completion frames stay in range.
  const p = startStop - plan.travelCells * Math.min(Math.max(progress, 0), 1);
  const base = wrapIndex(Math.floor(p), stripLength);
  const frac = p - Math.floor(p); // [0, 1); never 1, 0 at integer progress
  return { base, frac };
}

/** Positive modulo, always in [0, m). */
export function wrapIndex(value: number, m: number): number {
  return ((value % m) + m) % m;
}
