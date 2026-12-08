import { describe, it, expect } from 'vitest';
import { buildReelStrips, stripIndexAt, stripWindow } from './strips';
import { STRIP_LENGTH, REEL_COUNT } from './types';
import { REEL_COUNTS, SYMBOLS } from './config';
import type { SymbolId } from './types';

const ALL_IDS: SymbolId[] = [...SYMBOLS];

function countSymbol(strip: readonly SymbolId[], sym: SymbolId): number {
  let n = 0;
  for (const s of strip) {
    if (s === sym) {
      n++;
    }
  }
  return n;
}

describe('buildReelStrips', () => {
  it('produces 5 reels of exactly 48 valid symbols', () => {
    const strips = buildReelStrips();
    expect(strips).toHaveLength(REEL_COUNT);
    for (const strip of strips) {
      expect(strip).toHaveLength(STRIP_LENGTH);
      for (const s of strip) {
        expect(ALL_IDS).toContain(s);
      }
    }
  });

  it('per-symbol counts match the table for every reel', () => {
    const strips = buildReelStrips();
    for (let r = 0; r < REEL_COUNT; r++) {
      for (const sym of SYMBOLS) {
        expect(countSymbol(strips[r]!, sym)).toBe(REEL_COUNTS[r]![sym]);
      }
    }
  });

  it('WILD absent on reels 1 and 5; present 2x on reels 2-4', () => {
    const strips = buildReelStrips();
    expect(countSymbol(strips[0]!, 'WILD')).toBe(0);
    expect(countSymbol(strips[4]!, 'WILD')).toBe(0);
    for (let r = 1; r <= 3; r++) {
      expect(countSymbol(strips[r]!, 'WILD')).toBe(2);
    }
  });

  it('is deterministic across calls', () => {
    const a = buildReelStrips();
    const b = buildReelStrips();
    expect(a).toEqual(b);
  });

  it('reel 1 is not all one symbol', () => {
    const strips = buildReelStrips();
    const first = strips[0]![0];
    expect(strips[0]!.some((s) => s !== first)).toBe(true);
  });
});

describe('stripWindow / stripIndexAt', () => {
  const strip = buildReelStrips()[0]!;

  it('stripWindow(47) wraps to [47, 0, 1]', () => {
    const [a, b, c] = stripWindow(strip, 47);
    expect(a).toBe(strip[47]);
    expect(b).toBe(strip[0]);
    expect(c).toBe(strip[1]);
  });

  it('stripIndexAt wraps negative stops', () => {
    expect(stripIndexAt(strip, -1, 0)).toBe(strip[47]);
  });

  it('stripIndexAt throws on empty strip', () => {
    expect(() => stripIndexAt([], 0, 0)).toThrow(RangeError);
  });
});
