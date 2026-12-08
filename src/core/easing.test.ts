// src/core/easing.test.ts
import { describe, expect, it } from 'vitest';
import { Ease, type Easing } from './easing';

const EASINGS: Easing[] = [
  Ease.linear,
  Ease.quadIn,
  Ease.quadOut,
  Ease.quadInOut,
  Ease.cubicOut,
  Ease.sineInOut,
  Ease.backOut,
  Ease.elasticOut,
  Ease.bounceOut,
];

describe('Ease', () => {
  it.each(EASINGS.map((e) => [e.name, e] as const))('%s: f(0) ≈ 0', (_name, fn) => {
    expect(Math.abs(fn(0))).toBeLessThan(1e-6);
  });

  it.each(EASINGS.map((e) => [e.name, e] as const))('%s: f(1) ≈ 1', (_name, fn) => {
    expect(Math.abs(fn(1) - 1)).toBeLessThan(1e-6);
  });

  it('quadIn(0.5) ≈ 0.25', () => {
    expect(Ease.quadIn(0.5)).toBeCloseTo(0.25, 6);
  });

  it('quadOut(0.5) ≈ 0.75', () => {
    expect(Ease.quadOut(0.5)).toBeCloseTo(0.75, 6);
  });

  it('cubicOut(0.5) ≈ 0.875', () => {
    expect(Ease.cubicOut(0.5)).toBeCloseTo(0.875, 6);
  });

  it('quadIn is strictly increasing on 20 samples', () => {
    let prev = Ease.quadIn(0);
    for (let i = 1; i <= 20; i++) {
      const value = Ease.quadIn(i / 20);
      expect(value).toBeGreaterThan(prev);
      prev = value;
    }
  });

  it('backOut overshoots 1 somewhere in (0.6, 0.95)', () => {
    let overshoots = false;
    for (let i = 1; i < 20; i++) {
      const t = 0.6 + (0.95 - 0.6) * (i / 20);
      if (Ease.backOut(t) > 1) {
        overshoots = true;
        break;
      }
    }
    expect(overshoots).toBe(true);
  });

  it.each(EASINGS.map((e) => [e.name, e] as const))('%s: outputs are finite on [0, 1]', (_name, fn) => {
    for (let i = 0; i <= 100; i++) {
      const value = fn(i / 100);
      expect(Number.isFinite(value)).toBe(true);
    }
  });
});
