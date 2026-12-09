import { describe, expect, it } from 'vitest';
import { MICRO_PER_CREDIT, formatCredits, microToCredits } from './format';

describe('formatCredits', () => {
  it.each<[number, string]>([
    [0, '0.00'],
    [10_000, '1.00'],
    [100_000, '10.00'],
    [12_345, '1.23'],
    [123_456_700, '12,345.67'],
    [-25_000, '-2.50'],
  ])('formats %i micro as %s', (micro, expected) => {
    expect(formatCredits(micro)).toBe(expected);
  });
});

describe('microToCredits', () => {
  it('converts 250_000 micro to 25 credits', () => {
    expect(microToCredits(250_000)).toBe(25);
  });

  it('is derived from MICRO_PER_CREDIT', () => {
    expect(MICRO_PER_CREDIT).toBe(10_000);
    expect(microToCredits(MICRO_PER_CREDIT)).toBe(1);
  });
});
