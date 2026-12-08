import { describe, expect, it } from 'vitest';
import { buildHudModel, type HudModelInput } from './hudModel';

const base: HudModelInput = {
  balanceMicro: 0,
  betCoins: 1,
  winMicro: 0,
  spinEnabled: true,
  spinning: false,
  freeSpinsRemaining: 0,
  autoplayRemaining: 0,
  turbo: false,
};

describe('buildHudModel formatting', () => {
  it('balance 100_000_000 -> "10,000.00"', () => {
    expect(buildHudModel({ ...base, balanceMicro: 100_000_000 }).balanceText).toBe('10,000.00');
  });

  it('bet 1 -> "1.00 x 20", total "20.00"', () => {
    const m = buildHudModel({ ...base, betCoins: 1 });
    expect(m.betText).toBe('1.00 x 20');
    expect(m.totalBetText).toBe('20.00');
  });

  it('bet 50 -> total "1,000.00"', () => {
    expect(buildHudModel({ ...base, betCoins: 50 }).totalBetText).toBe('1,000.00');
  });

  it('win formats with two decimals', () => {
    expect(buildHudModel({ ...base, winMicro: 7_500_000 }).winText).toBe('750.00');
  });

  it('balance with cents groups correctly', () => {
    expect(buildHudModel({ ...base, balanceMicro: 123_456_789 }).balanceText).toBe('12,345.68');
  });
});

describe('spin label', () => {
  it('idle -> "SPIN"', () => {
    expect(buildHudModel(base).spinLabel).toBe('SPIN');
  });

  it('spinning -> "SPINNING"', () => {
    expect(buildHudModel({ ...base, spinning: true }).spinLabel).toBe('SPINNING');
  });

  it('free spins idle -> "FREE SPIN"', () => {
    expect(buildHudModel({ ...base, freeSpinsRemaining: 7 }).spinLabel).toBe('FREE SPIN');
  });

  it('free spins while spinning -> "SPINNING"', () => {
    expect(
      buildHudModel({ ...base, freeSpinsRemaining: 7, spinning: true }).spinLabel,
    ).toBe('SPINNING');
  });

  it('disabled but idle still shows "SPIN"', () => {
    expect(buildHudModel({ ...base, spinEnabled: false }).spinLabel).toBe('SPIN');
  });
});

describe('free spins / autoplay text', () => {
  it('freeSpinsText null at 0', () => {
    expect(buildHudModel(base).freeSpinsText).toBeNull();
  });

  it('freeSpinsText exact at 7 (middle dot)', () => {
    expect(buildHudModel({ ...base, freeSpinsRemaining: 7 }).freeSpinsText).toBe('FREE SPINS 7 · x2');
  });

  it('autoplayText null at 0', () => {
    expect(buildHudModel(base).autoplayText).toBeNull();
  });

  it('autoplayText exact at 24', () => {
    expect(buildHudModel({ ...base, autoplayRemaining: 24 }).autoplayText).toBe('AUTOPLAY 24 LEFT');
  });
});

describe('turbo', () => {
  it('turboActive passes the flag through', () => {
    expect(buildHudModel({ ...base, turbo: true }).turboActive).toBe(true);
    expect(buildHudModel({ ...base, turbo: false }).turboActive).toBe(false);
  });
});

describe('purity', () => {
  it('same input returns equal objects', () => {
    const a = buildHudModel(base);
    const b = buildHudModel(base);
    expect(a).toEqual(b);
    expect(a).not.toBe(b);
  });

  it('mutating the result does not affect later calls', () => {
    const a = buildHudModel(base);
    (a as unknown as { balanceText: string }).balanceText = 'tampered';
    const b = buildHudModel(base);
    expect(b.balanceText).toBe('0.00');
  });

  it('does not read or mutate the input', () => {
    const input = { ...base, balanceMicro: 42 };
    buildHudModel(input);
    expect(input.balanceMicro).toBe(42);
  });
});
