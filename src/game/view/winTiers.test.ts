// src/game/view/winTiers.test.ts
import { describe, expect, it } from 'vitest';
import { winTierFor, type WinTier } from './winTiers';

const BET = 200_000; // 20 credits in micro

describe('winTierFor', () => {
  it('maps multiples of total bet to tiers', () => {
    const cases: [number, number, WinTier][] = [
      [0, BET, 'none'],
      [BET * 20 - 1, BET, 'none'],
      [BET * 20, BET, 'big'],
      [BET * 49, BET, 'big'],
      [BET * 50, BET, 'mega'],
      [BET * 99, BET, 'mega'],
      [BET * 100, BET, 'epic'],
      [BET * 1000, BET, 'epic'],
    ];
    for (const [winMicro, betMicro, expected] of cases) {
      expect(winTierFor(winMicro, betMicro)).toBe(expected);
    }
  });

  it('uses exact boundary values at 20x / 50x / 100x', () => {
    expect(winTierFor(4_000_000, BET)).toBe('big');
    expect(winTierFor(10_000_000, BET)).toBe('mega');
    expect(winTierFor(20_000_000, BET)).toBe('epic');
  });

  it('returns none for a zero or negative bet', () => {
    expect(winTierFor(1_000_000, 0)).toBe('none');
    expect(winTierFor(0, BET)).toBe('none');
  });
});
