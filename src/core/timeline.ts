// src/core/timeline.ts
// Pure keyframe timeline for the mascot rig (tasks/T11-mascot-rig.md).
// No Pixi, no dependencies: sample keyed numeric tracks and drive a looping
// or one-shot playhead. Segment easing comes from the left key of each
// segment (default linear); time outside the key range clamps.

import type { Easing } from './easing';
import { Ease } from './easing';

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

export type TimelineSample = {
  readonly bone: string;
  readonly property: BoneProperty;
  readonly value: number;
};

/** Linear/eased interpolation between keys; clamps outside the key range. */
export function sampleTrack(track: Track, timeMs: number): number {
  const keys = track.keys;
  let prev: Keyframe | undefined;
  let next: Keyframe | undefined;
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if (key === undefined) {
      break;
    }
    if (timeMs < key.timeMs) {
      next = key;
      break;
    }
    if (timeMs === key.timeMs) {
      return key.value;
    }
    prev = key;
  }
  if (next === undefined) {
    // Past the last key: clamp to the last value.
    return prev?.value ?? 0;
  }
  if (prev === undefined) {
    // Before the first key: clamp to the first value.
    return next.value;
  }
  const span = next.timeMs - prev.timeMs;
  const progress = span > 0 ? (timeMs - prev.timeMs) / span : 0;
  return prev.value + (next.value - prev.value) * (prev.easing ?? Ease.linear)(progress);
}

/** Samples every track at `timeMs` and emits values in track order. */
export function sampleTimeline(def: TimelineDef, timeMs: number): readonly TimelineSample[] {
  const samples: TimelineSample[] = [];
  for (const track of def.tracks) {
    samples.push({ bone: track.bone, property: track.property, value: sampleTrack(track, timeMs) });
  }
  return samples;
}

/**
 * Playhead over a timeline: advances with `deltaMs`, wraps when looping and
 * stops (finished) at `durationMs` otherwise. `update` always applies the
 * current sample, so `update(0)` re-emits the pose at the current time.
 */
export class TimelinePlayer {
  private timeValue = 0;
  private finishedValue = false;

  constructor(readonly def: TimelineDef) {
    if (!Number.isFinite(def.durationMs) || def.durationMs <= 0) {
      throw new RangeError(`TimelinePlayer: durationMs must be a positive finite number, got ${def.durationMs}`);
    }
    for (const track of def.tracks) {
      if (track.keys.length === 0) {
        throw new RangeError(`TimelinePlayer: track "${track.bone}.${track.property}" has no keys`);
      }
      let previous = -Infinity;
      for (const key of track.keys) {
        if (!Number.isFinite(key.timeMs)) {
          throw new RangeError(`TimelinePlayer: non-finite key time on track "${track.bone}.${track.property}"`);
        }
        if (key.timeMs <= previous) {
          throw new RangeError(
            `TimelinePlayer: keys on track "${track.bone}.${track.property}" must be sorted ascending without duplicates`,
          );
        }
        previous = key.timeMs;
      }
    }
  }

  /** Current playhead position in ms, clamped to [0, durationMs]. */
  get timeMs(): number {
    return this.timeValue;
  }

  /** True when a non-loop timeline has reached its duration. */
  get finished(): boolean {
    return this.finishedValue;
  }

  /** Restarts from 0 or jumps to `timeMs` (clamped to [0, durationMs]). */
  play(fromMs?: number): void {
    const clamped = Math.min(Math.max(fromMs ?? 0, 0), this.def.durationMs);
    this.timeValue = clamped;
    this.finishedValue = !this.def.loop && clamped >= this.def.durationMs;
  }

  /**
   * Advances the playhead by `deltaMs`, samples every track and calls `apply`
   * once per track in track order. Returns `false` when a non-loop timeline
   * is finished; looping timelines always return `true`.
   */
  update(deltaMs: number, apply: (bone: string, property: BoneProperty, value: number) => void): boolean {
    if (this.def.loop) {
      let next = this.timeValue + deltaMs;
      if (next < 0) {
        next = 0;
      }
      this.timeValue = next % this.def.durationMs;
    } else {
      this.timeValue = Math.min(this.timeValue + deltaMs, this.def.durationMs);
      this.finishedValue = this.timeValue >= this.def.durationMs;
    }
    for (const sample of sampleTimeline(this.def, this.timeValue)) {
      apply(sample.bone, sample.property, sample.value);
    }
    return !this.finishedValue;
  }
}
