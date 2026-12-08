// src/core/easing.ts
// Easing functions for the tween engine (tasks/T03-tween.md).
// Pure functions of t in [0, 1]; outputs may overshoot (back/elastic) mid-curve
// but must return to exactly 1 at t = 1.

const PI = Math.PI;
const TAU = 2 * PI;

/** Easing function: input 0..1, output may overshoot (back/elastic). */
export type Easing = (t: number) => number;

function linear(t: number): number {
  return t;
}

function quadIn(t: number): number {
  return t * t;
}

function quadOut(t: number): number {
  return 1 - (1 - t) * (1 - t);
}

function quadInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2;
}

function cubicOut(t: number): number {
  return 1 - (1 - t) ** 3;
}

function sineInOut(t: number): number {
  return -(Math.cos(PI * t) - 1) / 2;
}

function backOut(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const m = t - 1;
  return 1 + c3 * m * m * m + c1 * m * m;
}

function elasticOut(t: number): number {
  if (t === 0) return 0;
  if (t === 1) return 1;
  return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * TAU / 3) + 1;
}

function bounceOut(t: number): number {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (t < 1 / d1) {
    return n1 * t * t;
  }
  if (t < 2 / d1) {
    const s = t - 1.5 / d1;
    return n1 * s * s + 0.75;
  }
  if (t < 2.5 / d1) {
    const s = t - 2.25 / d1;
    return n1 * s * s + 0.9375;
  }
  const s = t - 2.625 / d1;
  return n1 * s * s + 0.984375;
}

/**
 * Named easings. Frozen so callers cannot mutate the table; every easing
 * satisfies f(0) = 0 and f(1) = 1 (within floating-point error).
 */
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
} = Object.freeze({
  linear,
  quadIn,
  quadOut,
  quadInOut,
  cubicOut,
  sineInOut,
  backOut,
  elasticOut,
  bounceOut,
});
