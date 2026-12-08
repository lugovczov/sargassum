# T12 — Optional: synthesized audio

**Milestone:** M3 · **Est:** 45 min · **Depends on:** T10 · **Risk:** low

## Goal

Sound without audio files: WebAudio oscillators and noise bursts, gated behind a user gesture, with persisted mute. Demonstrates that audio can be a clean, injectable service instead of scattered `new Audio()` calls.

## Read first

`SPEC.md` §6.5 (sound toggle, no autoplay before gesture); `AGENTS.md` §1.

## Files to create

```
src/audio/AudioManager.ts     src/audio/soundSpec.ts     src/audio/soundSpec.test.ts
```

## Interfaces (copy verbatim)

```ts
// src/audio/soundSpec.ts
export type SoundKind = 'click' | 'reelStop' | 'win' | 'bigWin' | 'feature' | 'scatter';
export interface SoundSpec {
  readonly wave: 'sine' | 'triangle' | 'square' | 'sawtooth' | 'noise';
  readonly freqStart: number;
  readonly freqEnd: number;
  readonly durationMs: number;
  readonly gain: number;
  readonly attackMs: number;
}
/** Per-kind parameters; `reelStop` and `win` accept a variant index 0..4. */
export function soundSpec(kind: SoundKind, variant?: number): SoundSpec;

// src/audio/AudioManager.ts
export interface AudioDeps {
  readonly storage?: KeyValueStore;
  readonly storageKey?: string;
}
export class AudioManager {
  constructor(deps?: AudioDeps);
  get muted(): boolean;
  /** Must be called from a user gesture handler (pointerdown/keydown). */
  unlock(): void;
  play(kind: SoundKind, variant?: number): void;
  setMuted(muted: boolean): void;
  toggleMute(): boolean;
  /** Persists mute and closes the AudioContext. */
  destroy(): void;
}
```

## Sound design (exact, so it sounds intentional)

| Kind | wave | freqStart → freqEnd | ms | gain | attack |
|---|---|---|---|---|---|
| click | square | 520 → 380 | 60 | 0.10 | 4 |
| reelStop | triangle | 180 + 30·variant → 120 | 110 | 0.14 | 3 |
| scatter | sine | 740 → 1180 | 180 | 0.16 | 8 |
| win | sine | 520 + 120·variant → 780 + 120·variant | 220 | 0.18 | 10 |
| feature | triangle | 300 → 900 | 700 | 0.20 | 40 |
| bigWin | sawtooth | 220 → 880 | 900 | 0.16 | 60 |

`variant` is clamped to `0..4` and ignored for kinds without variants (all except `reelStop`, `win`).

## Implementation notes

- One lazily created `AudioContext`; `unlock()` resumes it (browsers block until a gesture). Never create it at module import.
- `play` is a no-op when muted, when the context is missing/locked, or when `kind` is unknown. Never throw: audio must not break the game.
- Build the envelope with `gain.setValueAtTime(0, now)`, `linearRampToValueAtTime(gain, now + attack/1000)`, `exponentialRampToValueAtTime(0.0001, now + duration/1000)`; ramp the oscillator frequency from start to end.
- `noise` (available in the type for future use) is not required by any current kind — if used, a 200 ms buffer of random samples is acceptable; note that this is the **only** allowed randomness outside `Rng`, and it must not affect gameplay.
- Stop/disconnect the oscillator in `onended` (avoid node leaks over 100 autoplay spins). Cap simultaneous voices at 8 (drop new sounds beyond that).
- Mute persists via `KeyValueStore` (`sargassum:v1:audio` → `{ v: 1, muted: boolean }`); corrupt data → unmuted.
- Wire in `GameScreen`: `unlock` on first pointerdown/keydown; `reelStop(col)` per reel landing; `win` per line; `scatter` on the 3rd scatter; `feature` on intro; `bigWin` on overlay; `click` on buttons.

## Tests (`soundSpec.test.ts`, pure only — no AudioContext in Node)

- every `SoundKind` returns a complete spec with `durationMs > 0`, `gain` in (0, 1], `freqStart > 0`.
- `reelStop` differs for variants 0..4 (frequency changes); variant is clamped (`99` equals `4`, `-1` equals `0`).
- kinds without variants ignore the variant argument (deep-equal for 0 and 3).
- `dur`/gain/frequency table matches this document for at least 3 kinds (spot-check exact numbers).

## Constraints

- No audio assets, no `new Audio`, no external library.
- `soundSpec.ts` must not import Pixi or touch `window`.
- `AudioManager` must be injectable/optional: `GameScreen` works with `audio` undefined.
- Never play before `unlock()` (a background tab test must produce silence).

## Acceptance checklist

- [ ] Sounds fire on: button click, each reel stop (rising pitch), scatter 3, win lines, feature intro, big win.
- [ ] Mute toggle silences immediately and survives reload.
- [ ] No console errors when the context is suspended or unsupported.
- [ ] `npm run check` green.
- [ ] 100 autoplay spins with sound on do not grow the number of WebAudio nodes (check devtools).

## Agent prompt

```
Read AGENTS.md, SPEC.md 6.5, tasks/T12-audio.md.
Implement soundSpec.ts + tests first, then AudioManager with lazy AudioContext and the envelope described.
Wire into GameScreen only at the listed hook points. Audio must never throw.
Run `npm run check`.
```
