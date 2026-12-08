# T08 — Reels: scroll math, ReelView, ReelSet

**Milestone:** M2 · **Est:** 120 min · **Depends on:** T03, T07 · **Risk:** high (visual snapping, off-by-one windows)

## Goal

The visual heart of the slot: a reel that scrolls smoothly, stops exactly on the math outcome, bounces once, and can highlight winning cells. The scroll math lives in a pure module so the tricky part is testable without WebGL.

## Read first

`SPEC.md` §6.1 (metrics), §6.2 (timings), §6.3 (normative reel formula); `AGENTS.md` §3 (masks, ticker).

## Files to create

```
src/game/view/scroll.ts       src/game/view/scroll.test.ts
src/game/view/ReelView.ts
src/game/view/ReelSet.ts
```

## Interfaces (copy verbatim)

```ts
// src/game/view/scroll.ts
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
export function planReelTiming(column: number, options: { turbo: boolean; anticipation?: boolean }): ReelTiming;

export function planScroll(input: {
  readonly startStop: number;
  readonly endStop: number;
  readonly stripLength: number;
  readonly durationMs: number;
  readonly delayMs?: number;
  readonly extraLoops?: number;
  readonly minTravelCells?: number;
}): ScrollPlan;

/** Window start (0..L-1) and fractional offset for a given linear progress 0..1. */
export function scrollFrame(plan: ScrollPlan, startStop: number, stripLength: number, progress: number): {
  readonly base: number;
  readonly frac: number;
};

/** Positive modulo, always in [0, m). */
export function wrapIndex(value: number, m: number): number;

// src/game/view/ReelView.ts
import { Container, type Texture } from 'pixi.js';
import type { SymbolId } from '../math/types';
import type { TweenManager } from '../../core/tween';

export interface ReelViewDeps {
  readonly textures: ReadonlyMap<SymbolId, Texture>;
  readonly glowTexture: Texture;
  readonly strip: readonly SymbolId[];
  readonly tweens: TweenManager;
  readonly cellWidth: number;
  readonly cellHeight: number;
}

export class ReelView extends Container {
  constructor(deps: ReelViewDeps);
  /** Index of the stop currently displayed at the top row. */
  get currentStop(): number;
  /** Instantly shows the window for `stop` (no animation). */
  setStop(stop: number): void;
  /** Animates from `currentStop` to `stop`; resolves after the bounce. */
  spinTo(stop: number, options: { durationMs: number; delayMs: number; bounce: boolean }): Promise<void>;
  /** Shows a glow behind the given rows (null clears). */
  highlight(rows: readonly number[] | null): void;
  /** Dims non-highlighted cells when `rows` is provided; null restores alpha. */
  dimTo(rows: readonly number[] | null): void;
  destroy(): void;
}

// src/game/view/ReelSet.ts
import { Container, type Texture } from 'pixi.js';
import type { Grid, Position, SymbolId } from '../math/types';
import type { TweenManager } from '../../core/tween';

export interface ReelSetDeps {
  readonly textures: ReadonlyMap<SymbolId, Texture>;
  readonly glowTexture: Texture;
  readonly strips: readonly (readonly SymbolId[])[];
  readonly tweens: TweenManager;
  readonly cellWidth: number;
  readonly cellHeight: number;
  readonly gap: number;
  readonly boardWidth: number;
  readonly boardHeight: number;
}

export class ReelSet extends Container {
  constructor(deps: ReelSetDeps);
  /** Instantly shows the given stops (initial state, teardown, replay). */
  setStops(stops: readonly number[]): void;
  /** Spins all reels to `stops`; resolves when the last reel settles. */
  spin(stops: readonly number[], options: { turbo: boolean; anticipation?: boolean }): Promise<void>;
  /** Glows cells; pass null to clear. */
  highlight(positions: readonly Position[] | null): void;
  /** Dims everything except `positions`; pass null to restore. */
  dimExcept(positions: readonly Position[] | null): void;
  destroy(): void;
}
```

## scroll.ts semantics (the part that must be right)

```
planReelTiming(col, {turbo, anticipation}):
  delayMs    = col * (turbo ? 40 : 80)
  durationMs = (turbo ? 320 : 900) + col * (turbo ? 45 : 120)
  if (anticipation && col === 4) durationMs += turbo ? 250 : 600

planScroll:
  L = stripLength
  raw = ((startStop - endStop) % L + L) % L        // cells downward to reach endStop
  travel = raw + L * (extraLoops ?? 3)
  min = minTravelCells ?? (L * 2 + 5)
  while (travel < min) travel += L

scrollFrame(plan, startStop, L, progress):
  p = startStop - plan.travelCells * progress
  base = wrapIndex(Math.floor(p), L)
  frac = p - Math.floor(p)                          // [0,1)
  // at progress 1: base === endStop and frac === 0
```

Rendering rule: 4 sprites, sprite `j` shows `strip[wrap(base + j)]` and sits at `y = (j - frac) * cellHeight`. The 4th is normally clipped by the mask; keep it `visible = frac > 0.001` for the 4th slot to save a draw.

**Invariants**
- `travelCells >= L*2 + 5`; `travelCells ≡ (startStop - endStop) mod L`.
- `progress` is clamped to `[0,1]`.
- `frac` never equals 1; at integer progress it is 0.
- `scrollFrame` must not allocate objects per frame? It returns a small object — acceptable (called 5×/frame). If you want zero-alloc, an out-param overload is allowed but not required.

## ReelView implementation notes

- Structure: `this` (positioned at the reel's x) → `content` (y animated) → 4 `Sprite`s; `glowLayer` (3 sprites, behind content, alpha 0) must **not** scroll; `mask` = `Graphics.roundRect(0, 0, cellWidth, cellHeight*3 + 8).fill(0xffffff)` added to `this`.
- `setStop(stop)`: `currentStop = stop`; lay out 3 visible sprites at rows 0..2 from `stripWindow`; hide the 4th; reset `content.y = 0`.
- `spinTo`: compute plan with `planReelTiming` values passed in; tween a proxy `{ t: 0 }` → `{ t: 1 }` with `Ease.cubicOut` (use `Ease.quadOut` for a gentler stop) and update sprites in `onUpdate`; in `onComplete` set `currentStop = stop`, `setStop(stop)` (snap to exact window), then bounce if requested: tween proxy y `0 → 10 → 0` (`yoyo: true, repeat: 1, durationMs: 110, easing: Ease.quadOut`) applied to `content.y`; resolve the promise **after** the bounce (or immediately for turbo).
- **Cancel safety:** if `spinTo` is called again before the previous promise resolves, kill the old tween and resolve the old promise (no leaks). `destroy()` kills all tweens for this reel and removes listeners.
- Glow: `highlight(rows)` sets the three glow sprite alphas (0.55 for highlighted rows, 0 otherwise); `dimTo(rows)` sets symbol alpha 1 or 0.45.
- Do not call `Graphics.clear()` per frame. Do not create sprites/textures in `onUpdate`.
- Textures are shared: never destroy them in `ReelView`.

## ReelSet implementation notes

- Create 5 `ReelView`s; x = `col * (cellWidth + gap)`; add one board mask? `ReelView` masks itself, so no board mask needed. Board size params are for the optional background frame only — accept them and expose `boardWidth/Height` unused if not needed.
- `spin`: fire all five `spinTo` calls with `planReelTiming(col, { turbo, anticipation })`, `Promise.all`, then resolve.
- `highlight(positions)` groups by column and calls `ReelView.highlight(rows)`; `dimExcept` is the inverse.
- `setStops` requires exactly 5 values; otherwise throw.
- `destroy({ children: true })`; do not destroy textures.

## Tests to write (`scroll.test.ts`)

`planReelTiming`
- base: col 0 → `{0, 900}`, col 4 → `{320, 1380}`.
- turbo: col 0 → `{0, 320}`, col 4 → `{180, 500}`.
- anticipation only changes col 4 (+600 / +250).

`planScroll`
- `start 10 → end 10`, L=48: `travelCells % 48 === 0`, `>= 101`.
- `start 10 → end 12`: `travelCells % 48 === 46` (10-12 mod 48), still `>= 101`.
- custom `extraLoops: 1, minTravelCells: 60` respected.
- wrapping: `start 0 → end 47` → `travelCells % 48 === 1`.

`scrollFrame`
- progress 0 → `base === startStop % L`, `frac === 0`.
- progress 1 → `base === endStop`, `frac === 0` (test for 20 random-ish pairs, e.g. `[0,0] [1,30] [47,0] [10,12] [30,29]`).
- progress 0.5 → `frac` in `[0,1)`; `base` in `[0,L)`.
- progress < 0 → clamped to start; > 1 → clamped to end.
- window at progress 1 equals `stripWindow(strip, endStop)` for all pairs (build a fake strip `SYMBOLS`-like array of 48 ids).
- `wrapIndex(-1, 48) === 47`, `wrapIndex(48, 48) === 0`, `wrapIndex(0, 48) === 0`.

## Constraints

- `scroll.ts` imports nothing from Pixi (pure, node-testable).
- `ReelView`/`ReelSet` must not import `GameSession` or math config; they receive data.
- No `new Sprite`/`new Texture` inside update loops.
- No `requestAnimationFrame`; animation is driven by the injected `TweenManager`.
- All `Promise`s must settle (no dangling awaits on destroy).

## Acceptance checklist

- [ ] All scroll tests green (≥ 18 cases).
- [ ] Visual: reels scroll downward, stop left→right, no symbol jumps at stop, bounce subtle.
- [ ] Win highlight glows only winning cells; dim restores fully after `dimExcept(null)`.
- [ ] 10 consecutive spins show no texture churn (textures are shared).
- [ ] `npm run check` green.

## Agent prompt

```
Read AGENTS.md, SPEC.md 6.1-6.3, tasks/T08-reels.md, then T03 tween and T07 SymbolTextures.
Write scroll.ts + scroll.test.ts first and make them green (they encode the stop math).
Then ReelView and ReelSet using planReelTiming exactly as specified.
No Pixi imports in scroll.ts. No per-frame allocations besides the scrollFrame result.
Run `npm run check`, then `npm run dev` and describe the visual behavior.
```
