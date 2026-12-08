# T11 — Optional: Spine-like skeletal rig + timeline player (mascot)

**Milestone:** M3 · **Est:** 90 min · **Depends on:** T03, T10 · **Risk:** medium (scope)

## Goal

Demonstrate the *concepts* behind Spine without the Spine runtime or licensed assets: a bone hierarchy of nested containers, keyframed timeline tracks, easing, looping, and state-driven animation (idle / anticipate / celebrate). This exists to answer the interview requirement "SpineJS" with real understanding.

Say this out loud in the interview: *"Spine's runtime is licensed and the assets are proprietary; I implemented the same model — bones, slots, timelines — in ~250 lines so I can explain how skeletal animation works and swap in the real runtime if you license it."*

## Read first

`SPEC.md` §11 ADR-3, §4.2 (tree); `AGENTS.md` §1, §3.

## Files to create

```
src/core/timeline.ts        src/core/timeline.test.ts
src/game/view/MascotRig.ts
docs/decisions.md           # append ADR-3 elaboration
```

## Interfaces (copy verbatim)

```ts
// src/core/timeline.ts
import type { Easing } from './easing';

export interface Keyframe {
  /** Absolute time within the timeline, ms. Keys are sorted ascending. */
  readonly timeMs: number;
  readonly value: number;
  /** Easing from this key to the next. Default linear. */
  readonly easing?: Easing;
}
export type BoneProperty = 'rotation' | 'x' | 'y' | 'scaleX' | 'scaleY';

export interface Track {
  readonly bone: string;
  readonly property: BoneProperty;
  readonly keys: readonly Keyframe[];
}
export interface TimelineDef {
  readonly name: string;
  readonly durationMs: number;
  readonly loop: boolean;
  readonly tracks: readonly Track[];
}
/** Linear/eased interpolation between keys; clamps outside the key range. */
export function sampleTrack(track: Track, timeMs: number): number;
/** Samples every track at `timeMs` and emits values in track order. */
export function sampleTimeline(def: TimelineDef, timeMs: number): readonly { bone: string; property: BoneProperty; value: number }[];

export class TimelinePlayer {
  constructor(def: TimelineDef);
  get def(): TimelineDef;
  get timeMs(): number;
  get finished(): boolean;
  /** Restarts from 0 or jumps to `timeMs` (clamped). */
  play(fromMs?: number): void;
  /** Advances and emits sampled values; returns false when finished (non-loop). */
  update(deltaMs: number, apply: (bone: string, property: BoneProperty, value: number) => void): boolean;
}

// src/game/view/MascotRig.ts
export type MascotMood = 'idle' | 'anticipate' | 'celebrate';
export class MascotRig extends Container {
  constructor(tweens: TweenManager);
  /** Instantly switches mood; 'idle' loops, others play once then return to idle. */
  setMood(mood: MascotMood): void;
  update(deltaMs: number): void;
  destroy(): void;
}
```

## Timeline semantics

- Keys must be sorted; constructor throws `RangeError` for unsorted/duplicate times, `durationMs <= 0`, or a track with zero keys.
- `sampleTrack` at `t <= keys[0].timeMs` returns the first value; at `t >= last` returns the last value; between keys uses the **left key's** easing (default linear).
- `sampleTimeline` validates that every track's bone exists in the applied rig only at rig level, not here.
- `TimelinePlayer.update`: advance time, wrap when `loop` (`time % duration`), stop at `durationMs` and set `finished` when not looping. `update(0)` is legal and applies the current sample once.
- No Pixi imports in `timeline.ts`.

## Mascot rig design (geometry, normalized to a 180×220 box)

A jellyfish, because it reads well with bones and no art:

```
root (container at 0,0)
└─ body (bone, origin at bell center, y = 60)
   ├─ bell graphics: ellipse rx 66 ry 48, gradient #7fd7ff → #2a7fa8; rim stroke #c9f2ff 0.35 alpha
   ├─ eyes: two circles r 5 at (±20, 4) + highlights
   └─ tentacles: 5 chains × 2 bones, each bone 26 px long, origin at bell bottom (y = 38)
        t{i}_a (rotation base ±12°, stagger 8°)
        └─ t{i}_b (rotation base ∓10°, x = 0, y = 26)
             tentacle graphics: quadratic ribbon, #8fe6ff alpha 0.75, width 5
```

Bones are nested `Container`s; each bone draws its own graphics as a child so rotation propagates like Spine. Draw each tentacle segment once (Graphics) and reuse the same `GraphicsContext`? Simpler: draw per bone; 10 small Graphics is fine at this scale.

**Timelines** (define as consts in `MascotRig.ts`):

- `idle`: 3 000 ms, loop. `body.y` 0→-6→0, `body.scaleX/scaleY` 1→1.02/0.98→1, each tentacle `rotation` ±10° with staggered phases (offset each tentacle start by 120 ms via initial key times).
- `celebrate`: 1 100 ms, once. `body.scaleX` 1→1.18→0.96→1, `body.scaleY` 1→0.86→1.04→1, `body.y` 0→-18→0, tentacles flare ±26°.
- `anticipate`: 550 ms, once. `body.rotation` 0→-6→0, `body.scaleX` 1→0.94→1.

`setMood('celebrate')` plays once then returns to `idle` automatically (track it in `update`). `setMood('idle')` restarts the loop. Respect `prefers-reduced-motion`: if true, `update` only applies the first frame of `idle` (no motion). Expose `setReducedMotion(flag: boolean)`.

## Tests to write (`timeline.test.ts`)

- interpolation: keys (0 → 0), (100 → 10): at 50 → 5; at 25 → 2.5.
- clamping before/after range.
- left-key easing honored (e.g. `quadIn` at midpoint → 2.5 for a 0→10 track).
- multiple tracks sample independently; order preserved.
- validation throws: empty keys, unsorted, duplicate time, duration 0.
- player: non-loop finishes at duration and returns false afterwards; loop wraps (`timeMs` 3 100 on a 3 000 ms timeline → 100).
- `play(500)` jumps; `update(0)` emits current sample.
- apply callback receives exactly one value per track per update.

## Constraints

- `timeline.ts` stays Pixi-free and dependency-free.
- Rig graphics are drawn once in the constructor; `update` only writes transforms (no `Graphics.clear`).
- No Skeletor/Spine npm package.
- Mascot is decorative: it must never block input and must not affect game state.
- `destroy()` kills its timeline state and destroys its own graphics.

## Acceptance checklist

- [ ] Timeline tests green (≥ 14 cases); `npm run check` green.
- [ ] Mascot idles, celebrates on big win/feature, and returns to idle.
- [ ] Reduced-motion mode shows a static mascot.
- [ ] In the interview you can point at bones, tracks, and interpolation in the code.
- [ ] No frame-time allocation in `update` beyond the sample array (acceptable; document).

## Agent prompt

```
Read AGENTS.md, SPEC.md ADR-3, tasks/T11-mascot-rig.md.
Write core/timeline.ts + tests first (pure, node env). Then MascotRig with the geometry above.
Integrate into GameScreen: idle always, anticipate before the last reel, celebrate on big win and feature intro.
Run `npm run check` and report.
```
