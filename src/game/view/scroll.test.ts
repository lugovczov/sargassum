// src/game/view/scroll.test.ts
// Pure reel-scroll math (SPEC 6.3 / tasks/T08-reels.md). No Pixi involved.
import { describe, expect, it } from 'vitest';
import { planReelTiming, planScroll, scrollFrame, wrapIndex } from './scroll';

const L = 48;

describe('planReelTiming', () => {
  it('base: stagger 80 ms per col, duration 900 + 120 ms per col', () => {
    expect(planReelTiming(0, { turbo: false })).toEqual({ delayMs: 0, durationMs: 900 });
    expect(planReelTiming(4, { turbo: false })).toEqual({ delayMs: 320, durationMs: 1380 });
  });

  it('turbo: stagger 40 ms per col, duration 320 + 45 ms per col', () => {
    expect(planReelTiming(0, { turbo: true })).toEqual({ delayMs: 0, durationMs: 320 });
    expect(planReelTiming(4, { turbo: true })).toEqual({ delayMs: 180, durationMs: 500 });
  });

  it('anticipation only changes the last reel (+600 base / +250 turbo)', () => {
    expect(planReelTiming(3, { turbo: false, anticipation: true })).toEqual({ delayMs: 240, durationMs: 1260 });
    expect(planReelTiming(4, { turbo: false, anticipation: true })).toEqual({ delayMs: 320, durationMs: 1980 });
    expect(planReelTiming(4, { turbo: true, anticipation: true })).toEqual({ delayMs: 180, durationMs: 750 });
    // anticipation on other columns is a no-op
    expect(planReelTiming(0, { turbo: false, anticipation: true })).toEqual({ delayMs: 0, durationMs: 900 });
  });
});

describe('planScroll', () => {
  it('same stop still travels at least minTravelCells, a whole number of loops', () => {
    const plan = planScroll({ startStop: 10, endStop: 10, stripLength: L, durationMs: 900 });
    expect(plan.travelCells % L).toBe(0);
    expect(plan.travelCells).toBeGreaterThanOrEqual(L * 2 + 5);
  });

  it('start 10 -> end 12 travels (10 - 12) mod 48 = 46 cells plus loops', () => {
    const plan = planScroll({ startStop: 10, endStop: 12, stripLength: L, durationMs: 900 });
    expect(plan.travelCells % L).toBe(46);
    expect(plan.travelCells).toBeGreaterThanOrEqual(L * 2 + 5);
  });

  it('custom extraLoops and minTravelCells are respected', () => {
    const plan = planScroll({ startStop: 10, endStop: 10, stripLength: L, durationMs: 900, extraLoops: 1, minTravelCells: 60 });
    expect(plan.travelCells).toBe(96); // one loop is 48 < 60, so a second loop is added
    expect(plan.travelCells % L).toBe(0);
  });

  it('custom delayMs is passed through unchanged', () => {
    const plan = planScroll({ startStop: 10, endStop: 12, stripLength: L, durationMs: 900, delayMs: 123 });
    expect(plan.delayMs).toBe(123);
  });

  it('every stop pair satisfies the travel invariant (modulo L and minTravelCells)', () => {
    const pairs: [number, number][] = [
      [0, 0],
      [10, 12],
      [0, 47],
      [30, 29],
      [20, 5],
    ];
    for (const [startStop, endStop] of pairs) {
      const plan = planScroll({ startStop, endStop, stripLength: L, durationMs: 900 });
      const expectedMod = ((startStop - endStop) % L + L) % L;
      expect(plan.travelCells % L).toBe(expectedMod);
      expect(plan.travelCells).toBeGreaterThanOrEqual(L * 2 + 5);
    }
  });

  it('wrapping: start 0 -> end 47 is 1 cell downward', () => {
    const plan = planScroll({ startStop: 0, endStop: 47, stripLength: L, durationMs: 900 });
    expect(plan.travelCells % L).toBe(1);
    expect(plan.travelCells).toBeGreaterThanOrEqual(L * 2 + 5);
  });
});

describe('scrollFrame', () => {
  it('progress 0 starts at startStop with zero fraction', () => {
    const plan = planScroll({ startStop: 10, endStop: 12, stripLength: L, durationMs: 900 });
    const { base, frac } = scrollFrame(plan, 10, L, 0);
    expect(base).toBe(10 % L);
    expect(frac).toBe(0);
  });

  it('progress 1 lands exactly on endStop with zero fraction for several stop pairs', () => {
    const pairs: [number, number][] = [
      [0, 0],
      [1, 30],
      [47, 0],
      [10, 12],
      [30, 29],
    ];
    for (const [startStop, endStop] of pairs) {
      const plan = planScroll({ startStop, endStop, stripLength: L, durationMs: 900 });
      const { base, frac } = scrollFrame(plan, startStop, L, 1);
      expect(base).toBe(endStop % L);
      expect(frac).toBe(0);
    }
  });

  it('mid progress keeps frac in [0,1) and base in [0,L)', () => {
    const plan = planScroll({ startStop: 10, endStop: 12, stripLength: L, durationMs: 900 });
    const { base, frac } = scrollFrame(plan, 10, L, 0.5);
    expect(frac).toBeGreaterThanOrEqual(0);
    expect(frac).toBeLessThan(1);
    expect(base).toBeGreaterThanOrEqual(0);
    expect(base).toBeLessThan(L);
  });

  it('progress 0 wraps startStop into [0, L)', () => {
    const plan = planScroll({ startStop: 50, endStop: 2, stripLength: L, durationMs: 900 });
    const { base, frac } = scrollFrame(plan, 50, L, 0);
    expect(base).toBe(50 % L);
    expect(frac).toBe(0);
  });

  it('frac never reaches 1 for any progress in [0, 1]', () => {
    const plan = planScroll({ startStop: 0, endStop: 47, stripLength: L, durationMs: 900 });
    for (let k = 0; k <= 1000; k++) {
      const { frac } = scrollFrame(plan, 0, L, k / 1000);
      expect(frac).toBeGreaterThanOrEqual(0);
      expect(frac).toBeLessThan(1);
    }
  });

  it('clamps progress outside [0, 1] to the start or end stop', () => {
    const plan = planScroll({ startStop: 5, endStop: 6, stripLength: L, durationMs: 900 });
    expect(scrollFrame(plan, 5, L, -0.5)).toEqual(scrollFrame(plan, 5, L, 0));
    expect(scrollFrame(plan, 5, L, 1.5)).toEqual(scrollFrame(plan, 5, L, 1));
  });

  it('window at progress 1 equals stripWindow(strip, endStop)', () => {
    const strip = Array.from({ length: L }, (_, i) => `s${i}`);
    const pairs: [number, number][] = [
      [0, 0],
      [1, 30],
      [47, 0],
      [10, 12],
      [30, 29],
    ];
    for (const [startStop, endStop] of pairs) {
      const plan = planScroll({ startStop, endStop, stripLength: L, durationMs: 900 });
      const { base, frac } = scrollFrame(plan, startStop, L, 1);
      expect(frac).toBe(0);
      for (let j = 0; j < 3; j++) {
        expect(strip[wrapIndex(base + j, L)]).toBe(strip[wrapIndex(endStop + j, L)]);
      }
    }
  });
});

describe('wrapIndex', () => {
  it('negatives wrap to the high end of [0, m)', () => {
    expect(wrapIndex(-1, 48)).toBe(47);
    expect(wrapIndex(-48, 48)).toBe(0);
    expect(wrapIndex(-49, 48)).toBe(47);
    expect(wrapIndex(-95, 48)).toBe(1);
  });

  it('positives and multiples of m land in [0, m)', () => {
    expect(wrapIndex(0, 48)).toBe(0);
    expect(wrapIndex(47, 48)).toBe(47);
    expect(wrapIndex(48, 48)).toBe(0);
    expect(wrapIndex(95, 48)).toBe(47);
    expect(wrapIndex(96, 48)).toBe(0);
  });
});
