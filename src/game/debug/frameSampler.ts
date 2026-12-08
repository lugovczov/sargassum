// src/game/debug/frameSampler.ts
// Ring-buffer frame-time sampler used by the debug panel. Pure: no Pixi,
// no timers, and push() allocates nothing past the pre-sized buffer.
export interface FrameStats {
  readonly avgMs: number;
  readonly p95Ms: number;
  readonly fps: number;
  readonly samples: number;
}

/**
 * Rolling sampler of frame delta times.
 *
 * A fixed ring buffer keeps the newest `capacity` samples; `push` is
 * allocation-free after construction so it is safe on the render ticker.
 * Non-finite and negative deltas are dropped. p95 uses the nearest-rank
 * method on a sorted copy (stats() is called once per second, never per
 * frame).
 */
export class FrameSampler {
  private readonly buffer: number[];
  private readonly capacity: number;
  private head = 0;
  private count = 0;
  private sum = 0;

  /** @param capacity ring size; defaults to 120 (one second at 120 Hz). */
  constructor(capacity = 120) {
    if (!Number.isFinite(capacity) || capacity < 1) {
      throw new RangeError(`capacity must be a positive integer, got ${capacity}`);
    }
    this.capacity = Math.trunc(capacity);
    this.buffer = Array.from({ length: this.capacity }, () => 0);
  }

  /** Records one frame delta. Non-finite and negative values are ignored. */
  push(deltaMs: number): void {
    if (!Number.isFinite(deltaMs) || deltaMs < 0) {
      return;
    }
    const evicted = this.count < this.capacity ? 0 : this.buffer[this.head] ?? 0;
    if (this.count < this.capacity) {
      this.count++;
    }
    this.buffer[this.head] = deltaMs;
    this.sum = this.sum - evicted + deltaMs;
    this.head = (this.head + 1) % this.capacity;
  }

  /** NaN-free stats; zeros when empty. p95 uses the nearest-rank method. */
  stats(): FrameStats {
    if (this.count === 0) {
      return { avgMs: 0, p95Ms: 0, fps: 0, samples: 0 };
    }
    const avgMs = this.sum / this.count;
    const fps = 1000 / avgMs;
    const ordered: number[] =
      this.count === this.capacity
        ? this.orderedFull()
        : this.buffer.slice(0, this.count);
    ordered.sort((a, b) => a - b);
    const p95Ms = ordered[Math.min(this.count - 1, Math.ceil(0.95 * this.count) - 1)] ?? 0;
    return { avgMs, p95Ms, fps, samples: this.count };
  }

  reset(): void {
    this.head = 0;
    this.count = 0;
    this.sum = 0;
  }

  private orderedFull(): number[] {
    const ordered = new Array<number>(this.count);
    for (let i = 0; i < this.count; i++) {
      ordered[i] = this.buffer[(this.head + i) % this.capacity] ?? 0;
    }
    return ordered;
  }
}
