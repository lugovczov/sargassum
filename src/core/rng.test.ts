import { describe, expect, it } from 'vitest';
import { Rng } from './rng';

describe('Rng', () => {
  it('produces identical sequences for the same seed', () => {
    const a = new Rng('sargassum:1');
    const b = new Rng('sargassum:1');
    for (let i = 0; i < 50; i++) {
      expect(a.nextUint32()).toBe(b.nextUint32());
    }
  });

  it('produces different sequences for different seeds', () => {
    const a = new Rng('seed-a');
    const b = new Rng('seed-b');
    let differ = false;
    for (let i = 0; i < 50; i++) {
      if (a.nextUint32() !== b.nextUint32()) {
        differ = true;
        break;
      }
    }
    expect(differ).toBe(true);
  });

  it('nextInt(6) stays in range and is roughly uniform', () => {
    const rng = new Rng('uniform');
    const counts: number[] = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 1_000; i++) {
      const value = rng.nextInt(6);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(6);
      counts[value] = (counts[value] ?? 0) + 1;
    }
    // 1 000 rolls / 6 faces ~= 166 each; keep the band very loose.
    for (const count of counts) {
      expect(count).toBeGreaterThanOrEqual(100);
      expect(count).toBeLessThanOrEqual(230);
    }
  });

  it('nextInt(2^32 + 1) throws instead of looping forever', () => {
    const rng = new Rng('range');
    expect(() => rng.nextInt(0x1_0000_0001)).toThrow(RangeError);
  });

  it.each([0, -1, 2.5] as const)('nextInt(%p) throws RangeError', (max) => {
    const rng = new Rng('x');
    expect(() => rng.nextInt(max)).toThrow(RangeError);
  });

  it('nextFloat() is in [0, 1)', () => {
    const rng = new Rng('float');
    for (let i = 0; i < 1_000; i++) {
      const value = rng.nextFloat();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});
