// src/game/session/autoplay.test.ts
import { describe, expect, it } from 'vitest';
import { AutoplayController, AUTOPLAY_COUNTS, type AfterSpinInput } from './autoplay';
import { BIG_WIN_MULTIPLE } from './GameSession';

const BET = 200_000;

function input(overrides: Partial<AfterSpinInput> = {}): AfterSpinInput {
  return {
    winMicro: 0,
    betMicro: BET,
    featureTriggered: false,
    balanceMicro: 10_000_000,
    hidden: false,
    ...overrides,
  };
}

describe('AutoplayController', () => {
  it('completes after N spins, stopping on the final spin', () => {
    const c = new AutoplayController(3);
    expect(c.active).toBe(true);
    expect(c.remaining).toBe(3);

    expect(c.afterSpin(input())).toBeNull();
    expect(c.afterSpin(input())).toBeNull();
    expect(c.active).toBe(true);
    expect(c.remaining).toBe(1);

    expect(c.afterSpin(input())).toBe('completed');
    expect(c.remaining).toBe(0);
    expect(c.active).toBe(false);
    expect(c.stopReason).toBe('completed');
  });

  it('stops on feature on the first spin', () => {
    const c = new AutoplayController(100);
    expect(c.afterSpin(input({ featureTriggered: true }))).toBe('feature');
    expect(c.active).toBe(false);
    expect(c.stopReason).toBe('feature');
  });

  it('stops on a big win (20 x bet)', () => {
    const c = new AutoplayController(100);
    expect(c.afterSpin(input({ winMicro: BIG_WIN_MULTIPLE * BET }))).toBe('big-win');
    expect(c.stopReason).toBe('big-win');
  });

  it('stops when balance is below the bet', () => {
    const c = new AutoplayController(100);
    expect(c.afterSpin(input({ balanceMicro: BET - 1 }))).toBe('insufficient-funds');
    expect(c.stopReason).toBe('insufficient-funds');
  });

  it('stops when the tab is hidden', () => {
    const c = new AutoplayController(100);
    expect(c.afterSpin(input({ hidden: true }))).toBe('hidden');
    expect(c.stopReason).toBe('hidden');
  });

  it('feature takes precedence over big-win on the same spin', () => {
    const c = new AutoplayController(100);
    expect(c.afterSpin(input({ featureTriggered: true, winMicro: BIG_WIN_MULTIPLE * BET }))).toBe('feature');
    expect(c.stopReason).toBe('feature');
  });

  it('stop is idempotent and afterSpin returns the stored reason without changing counters', () => {
    const c = new AutoplayController(5);
    c.stop('user');
    expect(c.afterSpin(input())).toBe('user');
    expect(c.afterSpin(input())).toBe('user');
    expect(c.remaining).toBe(5); // counters unchanged after stop
    expect(c.active).toBe(false);

    c.stop('big-win');
    expect(c.stopReason).toBe('user'); // first reason wins
  });

  it('constructor rejects invalid totals', () => {
    expect(() => new AutoplayController(0)).toThrow(RangeError);
    expect(() => new AutoplayController(-1)).toThrow(RangeError);
    expect(() => new AutoplayController(2.5)).toThrow(RangeError);
    expect(() => new AutoplayController(NaN)).toThrow(RangeError);
    expect(() => new AutoplayController(1)).not.toThrow();
  });

  it('exposes the supported autoplay counts', () => {
    expect(AUTOPLAY_COUNTS).toEqual([25, 50, 100]);
  });
});
