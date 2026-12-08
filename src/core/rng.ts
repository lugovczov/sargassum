// src/core/rng.ts
// Interfaces (verbatim from tasks/T02-core-rng-fsm.md):
//
// /** Deterministic PRNG (mulberry32, seeded via cyrb128). Never use Math.random. */
// export class Rng {
//   constructor(seed: string);
//   /** Uniform uint32. */
//   nextUint32(): number;
//   /** Uniform integer in [0, maxExclusive) without modulo bias. */
//   nextInt(maxExclusive: number): number;
//   /** Uniform float in [0, 1). */
//   nextFloat(): number;
// }

/**
 * cyrb128 hash of a string -> a 32-bit seed.
 * Deterministic for the same input, so any spin is addressable by (seed, spinIndex).
 */
function cyrb128(str: string): number {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  return (h1 ^ h2 ^ h3 ^ h4) >>> 0;
}

/**
 * mulberry32 PRNG stream. Returns a closure that yields uint32 values.
 * Copied from the task reference implementation.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}

/**
 * Deterministic PRNG (mulberry32, seeded via cyrb128). Never use Math.random.
 * Seeding from a string makes any spin addressable by `(seed, spinIndex)`,
 * so outcomes can be replayed from a URL seed.
 */
export class Rng {
  private next: () => number;

  constructor(seed: string) {
    this.next = mulberry32(cyrb128(seed));
  }

  /** Uniform uint32 in [0, 2^32). */
  nextUint32(): number {
    return this.next() >>> 0;
  }

  /**
   * Uniform integer in [0, maxExclusive) without modulo bias.
   * Draws are rejected above the largest multiple of maxExclusive <= 2^32
   * (rejection sampling), then reduced modulo maxExclusive.
   */
  nextInt(maxExclusive: number): number {
    if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
      throw new RangeError(`maxExclusive must be a positive integer, got ${maxExclusive}`);
    }
    // A single uint32 draw cannot cover more than 2^32 values; without this
    // guard `limit` would be 0 and the rejection loop would never terminate.
    if (maxExclusive > 0x1_0000_0000) {
      throw new RangeError(`maxExclusive must be at most 2^32, got ${maxExclusive}`);
    }
    const limit = Math.floor(0x1_0000_0000 / maxExclusive) * maxExclusive;
    let value = this.nextUint32();
    while (value >= limit) {
      value = this.nextUint32();
    }
    return value % maxExclusive;
  }

  /** Uniform float in [0, 1). */
  nextFloat(): number {
    return this.nextUint32() / 0x1_0000_0000;
  }
}
