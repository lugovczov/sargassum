// src/core/tween.ts
// Dependency-free tween runtime (tasks/T03-tween.md).
// No Pixi, no timers: any object with numeric properties is mutated by
// deltaMs passed in from the ticker. See normative semantics 1-8 in the task.

import type { Easing } from './easing';
import { Ease } from './easing';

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

type NumericTarget = Record<string, number>;

export class Tween<T extends object> {
  private readonly target: T;
  private readonly to: NumericTarget;
  private readonly durationMs: number;
  private readonly easing: Easing;
  private readonly total: number;
  private readonly yoyo: boolean;
  private readonly options: TweenOptions;

  private from: Map<string, number> | null = null;
  private delayRemaining: number;
  private elapsed: number;
  private iteration: number;
  private killed: boolean;
  private completed: boolean;
  private currentProgress: number;

  constructor(target: T, to: Partial<Record<keyof T, number>>, options: TweenOptions) {
    if (!Number.isFinite(options.durationMs) || options.durationMs <= 0) {
      throw new RangeError(`durationMs must be a positive finite number, got ${options.durationMs}`);
    }
    this.target = target;
    this.to = { ...to } as NumericTarget;
    this.durationMs = options.durationMs;
    this.easing = options.easing ?? Ease.quadOut;
    this.delayRemaining = options.delayMs ?? 0;
    const repeat = options.repeat ?? 0;
    this.total = repeat === -1 ? Infinity : repeat + 1;
    this.yoyo = options.yoyo ?? false;
    this.options = options;
    this.elapsed = 0;
    this.iteration = 0;
    this.killed = false;
    this.completed = false;
    this.currentProgress = 0;
  }
  /** Eased progress within the current iteration, 0..1. */
  get progress(): number {
    return this.currentProgress;
  }

  /** True once the tween has run all its iterations. */
  get done(): boolean {
    return this.completed;
  }

  /** Stops the tween immediately; onComplete will not fire. */
  kill(): void {
    this.killed = true;
  }

  /** The target object this tween mutates. */
  get targetRef(): object {
    return this.target;
  }

  /**
   * Advance by deltaMs. Returns false once the tween is finished or killed.
   * deltaMs is clamped to [0, 100]; a single call may cross several iterations.
   */
  update(deltaMs: number): boolean {
    if (this.killed || this.completed) {
      return false;
    }
    let dt = Math.min(Math.max(deltaMs, 0), 100);
    if (dt === 0) {
      return true;
    }

    while (dt > 0) {
      if (this.delayRemaining > 0) {
        // Semantics 1: delay consumes time first; `from` is captured when the
        // first iteration starts, not when the tween is constructed.
        const step = Math.min(dt, this.delayRemaining);
        this.delayRemaining -= step;
        dt -= step;
        if (this.delayRemaining === 0) {
          this.captureFrom();
        }
        continue;
      }

      if (this.from === null) {
        this.captureFrom();
      }

      const segmentRemaining = this.durationMs - this.elapsed;
      const step = Math.min(dt, segmentRemaining);
      this.elapsed += step;
      dt -= step;

      const forward = !this.yoyo || (this.iteration % 2 === 0);
      const raw = this.elapsed / this.durationMs;
      // Semantics 3: onUpdate receives the progress of the current direction,
      // so a yoyo tween reports 1 -> 0 on odd iterations.
      const p = forward ? raw : 1 - raw;
      const progressed = this.elapsed >= this.durationMs ? (forward ? 1 : 0) : this.easing(p);
      this.apply(progressed);
      if (this.killed) {
        // Semantics 6: kill() inside onUpdate stops the tween safely — no
        // further iteration bookkeeping or callbacks this turn.
        return false;
      }

      if (this.elapsed >= this.durationMs) {
        this.iteration++;
        if (this.iteration >= this.total) {
          // Semantics 5: onComplete fires exactly once, never for infinite tweens.
          this.completed = true;
          this.options.onComplete?.();
          return false;
        }
        // Semantics 3: onRepeat fires at the start of every iteration after
        // the first, with the 0-based index of the iteration being started.
        this.options.onRepeat?.(this.iteration);
        this.elapsed = 0;
      }
    }
    return true;
  }

  private captureFrom(): void {
    const from = new Map<string, number>();
    const target = this.target as NumericTarget;
    for (const key of Object.keys(this.to)) {
      const value = target[key];
      if (value !== undefined) {
        from.set(key, value);
      }
    }
    this.from = from;
  }

  private apply(progress: number): void {
    const from = this.from;
    const target = this.target as NumericTarget;
    const to = this.to;
    if (from === null) {
      return;
    }
    for (const key of Object.keys(to)) {
      const start = from.get(key);
      const end = to[key];
      if (start !== undefined && end !== undefined) {
        target[key] = start + (end - start) * progress;
      }
    }
    this.currentProgress = progress;
    this.options.onUpdate?.(progress);
  }
}

export class TweenManager {
  private tweens: Tween<object>[] = [];

  /** Adds and immediately owns the tween. Returns the tween for chaining. */
  add<T extends object>(tween: Tween<T>): Tween<T> {
    this.tweens.push(tween as Tween<object>);
    return tween;
  }

  /**
   * Advances all tweens; removes finished ones. Safe to call inside onComplete:
   * updates run over a snapshot and the live array is compacted in place.
   */
  update(deltaMs: number): void {
    const dt = Math.min(Math.max(deltaMs, 0), 100);
    const snapshot = this.tweens.slice();
    let write = 0;
    for (const tween of snapshot) {
      if (tween === undefined) {
        continue;
      }
      if (tween.update(dt)) {
        this.tweens[write++] = tween;
      }
    }
    // Preserve tweens added from callbacks (onComplete/onRepeat) after the
    // snapshot was taken; they run on the next update.
    const lenBefore = snapshot.length;
    const live = this.tweens;
    for (let i = lenBefore; i < live.length; i++) {
      const added = live[i];
      if (added !== undefined) {
        live[write++] = added;
      }
    }
    live.length = write;
  }

  /** Kills tweens bound to a target (all tweens when target omitted). */
  killAll(target?: object): void {
    for (const tween of this.tweens) {
      if (tween === undefined) {
        continue;
      }
      if (target === undefined || tween.targetRef === target) {
        tween.kill();
      }
    }
  }

  /** Removes all tweens. */
  clear(): void {
    this.tweens.length = 0;
  }

  get size(): number {
    return this.tweens.length;
  }
}
