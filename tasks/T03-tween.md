# T03 — Tween engine and easings

**Milestone:** M1 · **Est:** 70 min · **Depends on:** T01 · **Risk:** medium (timing edge cases)

## Goal

A dependency-free tween runtime that drives all animation in the game (reels, HUD, overlays, mascot). No Pixi imports: it mutates any object with numeric properties and is advanced by `deltaMS`.

This is an interview talking point: *"I wrote the tween system because I needed exact control over repeat/yoyo/kill semantics and frame-time clamping; here is how it works."*

## Read first

`SPEC.md` §6.2–6.4 (timings you will drive); `AGENTS.md` §1, §3 (ticker `deltaMS`).

## Files to create

```
src/core/easing.ts       src/core/easing.test.ts
src/core/tween.ts        src/core/tween.test.ts
```

## Interfaces (copy verbatim)

```ts
// src/core/easing.ts
/** Easing function: input 0..1, output may overshoot (back/elastic). */
export type Easing = (t: number) => number;

export const Ease: {
  readonly linear: Easing;
  readonly quadIn: Easing;
  readonly quadOut: Easing;
  readonly quadInOut: Easing;
  readonly cubicOut: Easing;
  readonly sineInOut: Easing;
  readonly backOut: Easing;
  readonly elasticOut: Easing;
  readonly bounceOut: Easing;
};

// src/core/tween.ts
import type { Easing } from './easing';

export interface TweenOptions {
  /** One iteration duration in ms. Must be > 0. */
  readonly durationMs: number;
  /** Delay before the first iteration, in ms. Default 0. */
  readonly delayMs?: number;
  /** Default Ease.quadOut. */
  readonly easing?: Easing;
  /** Extra iterations after the first. -1 = infinite. Default 0. */
  readonly repeat?: number;
  /** Reverse every second iteration. Default false. */
  readonly yoyo?: boolean;
  /** Eased progress of the current segment (0..1). */
  readonly onUpdate?: (progress: number) => void;
  /** Fired at the start of every iteration after the first. */
  readonly onRepeat?: (iteration: number) => void;
  /** Fired once, after the last iteration (never for infinite tweens). */
  readonly onComplete?: () => void;
}

export class Tween<T extends object> {
  constructor(target: T, to: Partial<Record<keyof T, number>>, options: TweenOptions);
  /** Advance by deltaMs. Returns false once the tween is finished or killed. */
  update(deltaMs: number): boolean;
  /** Stops the tween immediately; onComplete will not fire. */
  kill(): void;
  get done(): boolean;
  /** Eased progress within the current iteration, 0..1. */
  get progress(): number;
}

export class TweenManager {
  /** Adds and immediately owns the tween. */
  add<T extends object>(tween: Tween<T>): Tween<T>;
  /** Advances all tweens; removes finished ones. Safe to call inside onComplete. */
  update(deltaMs: number): void;
  /** Kills tweens bound to a target (all tweens when target omitted). */
  killAll(target?: object): void;
  clear(): void;
  get size(): number;
}
```

## Semantics (normative)

1. `from` values are captured on the **first** `update` call (so tweens can be created before a layout pass). Delay consumes time first; `from` is captured when the first iteration starts.
2. `deltaMs` is clamped to `[0, 100]` per `update` call. A 5 s tab-switch delta must not teleport animations.
3. Iterations: `total = repeat === -1 ? Infinity : repeat + 1`. With `yoyo`, even iterations run forward, odd run backward. `onUpdate` always receives the progress of the current direction (so a yoyo tween reports 1 → 0).
4. A single `update` call may cross several iterations or finish entirely; use a `while` loop, not a single subtraction.
5. `onComplete` fires exactly once, never for infinite tweens, and never after `kill()`.
6. `kill()` inside `onUpdate`/`onRepeat` must stop the tween safely (no further callbacks, no mutation after kill).
7. `TweenManager.update` must not skip tweens when a callback adds or removes tweens: iterate over a snapshot, then compact the live array by filtering **in place** (`for` loop + swap-remove) to avoid per-frame array allocation.
8. `TweenManager.update(0)` is legal and must not advance time.

## Easing formulas

```
linear      t
quadIn      t*t
quadOut     1-(1-t)*(1-t)
quadInOut   t<0.5 ? 2t² : 1-(-2t+2)²/2
cubicOut    1-(1-t)³
sineInOut   -(cos(πt)-1)/2
backOut     c1=1.70158; c3=c1+1; 1 + c3*(t-1)³ + c1*(t-1)²
elasticOut  t===0?0 : t===1?1 : 2^(-10t)*sin((t*10-0.75)*(2π/3)) + 1
bounceOut   n1=7.5625, d1=2.75; standard four-branch bounce
```

All easings must satisfy `f(0)=0` and `f(1)=1` within `1e-6` (except documented overshoot mid-curve).

## Tests to write

`easing.test.ts`
- every easing: `f(0)≈0`, `f(1)≈1`.
- `quadIn(0.5)≈0.25`, `quadOut(0.5)≈0.75`, `cubicOut(0.5)≈0.875`.
- `quadIn` strictly increasing on 20 samples; `backOut` exceeds 1 somewhere in (0.6, 0.95) (overshoot exists).
- outputs are finite for `t` in `[0,1]` for all easings.

`tween.test.ts` (fake target `{ x: 0, y: 0, alpha: 1 }`)
- completes exactly at `durationMs`; `x` reaches the target; `done === true`; `onComplete` once.
- `update` returns false after completion; further updates mutate nothing.
- delay: nothing moves before `delayMs`, then animates.
- `repeat: 2` runs three iterations and `onRepeat` fires twice with `1,2`.
- `yoyo`: alpha ends at its start value after an even number of iterations; progress goes 0→1→0.
- `repeat: -1`: never completes; `kill()` stops callbacks.
- `kill()` inside `onUpdate` prevents `onComplete` and further mutation.
- huge delta (5000 ms) completes the tween in one call and clamps to the final value.
- manager: finished tweens are removed (`size === 0`); `killAll(target)` only kills matching; `killAll()` clears; adding a tween from `onComplete` results in it running on the next update (no skipped frame, no crash).
- manager `update(0)` does not change progress.

## Constraints

- No Pixi import, no `requestAnimationFrame`, no `setTimeout` — time is passed in.
- `Tween` must not allocate per update. No closures created inside `update`.
- TypeScript: `to` keys are `keyof T`; internal numeric access uses a narrow cast, not `any`.
- `TweenManager.add` returns the tween for chaining (`.on...` not required, `onComplete` is in options).

## Acceptance checklist

- [ ] Interfaces match exactly; `Ease` is `readonly` and frozen.
- [ ] ≥ 22 new tests, all green.
- [ ] `npm run check` green.
- [ ] No per-frame allocations in `TweenManager.update` (inspect: no `.filter`, `.map`, spread).
- [ ] `elapsed` and `progress` exposed for the debug panel (`progress` getter is enough).

## Agent prompt

```
Read AGENTS.md, SPEC.md 6.2-6.4, tasks/T03-tween.md.
Write easing.ts + easing.test.ts and tween.ts + tween.test.ts.
Follow the normative semantics 1-8 exactly; they are the acceptance criteria.
Run `npm run check` and paste the output.
```
