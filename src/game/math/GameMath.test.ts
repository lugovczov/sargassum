import { describe, it, expect } from 'vitest';
import { GameMath } from './GameMath';
import { evaluateGrid } from './evaluate';
import { stripIndexAt, stripWindow } from './strips';
import { MAX_WIN_MULTIPLE_OF_BET } from './config';
import type { SymbolId } from './types';

const BET_1_COIN = 200_000;

function countScatter(grid: readonly (readonly SymbolId[])[]): number {
  let n = 0;
  for (let col = 0; col < 5; col++) {
    const column = grid[col]!;
    for (let row = 0; row < column.length; row++) {
      if (column[row] === 'SCATTER') {
        n++;
      }
    }
  }
  return n;
}

describe('GameMath determinism', () => {
  it('same (seed, spinIndex) produces a deep-equal outcome', () => {
    const a = new GameMath().spin({ seed: 'demo', spinIndex: 7, betMicro: BET_1_COIN });
    const b = new GameMath().spin({ seed: 'demo', spinIndex: 7, betMicro: BET_1_COIN });
    expect(b).toEqual(a);
  });

  it('different spinIndex produces different stops', () => {
    const a = new GameMath().spin({ seed: 'demo', spinIndex: 0, betMicro: BET_1_COIN });
    const b = new GameMath().spin({ seed: 'demo', spinIndex: 1, betMicro: BET_1_COIN });
    const differs = a.stops.some((s, i) => s !== b.stops[i]);
    expect(differs).toBe(true);
  });

  it('different seed produces different stops', () => {
    const a = new GameMath().spin({ seed: 'alpha', spinIndex: 0, betMicro: BET_1_COIN });
    const b = new GameMath().spin({ seed: 'beta', spinIndex: 0, betMicro: BET_1_COIN });
    const differs = a.stops.some((s, i) => s !== b.stops[i]);
    expect(differs).toBe(true);
  });
});

describe('GameMath stop/grid validity', () => {
  it('stops are integers in [0, 47]', () => {
    const r = new GameMath().spin({ seed: 'demo', spinIndex: 0, betMicro: BET_1_COIN });
    for (const stop of r.stops) {
      expect(Number.isInteger(stop)).toBe(true);
      expect(stop).toBeGreaterThanOrEqual(0);
      expect(stop).toBeLessThan(48);
    }
  });

  it('grid rows equal stripWindow for each stop', () => {
    const math = new GameMath();
    const r = math.spin({ seed: 'demo', spinIndex: 3, betMicro: BET_1_COIN });
    for (let col = 0; col < 5; col++) {
      const win = stripWindow(math.strips[col]!, r.stops[col]!);
      for (let row = 0; row < 3; row++) {
        expect(r.grid[col]![row]).toBe(win[row]);
        expect(r.grid[col]![row]).toBe(stripIndexAt(math.strips[col]!, r.stops[col]!, row));
      }
    }
  });
});

describe('GameMath free-spin multiplier', () => {
  it('freeSpinsActive sets multiplier 2 and matches evaluateGrid with multiplier 2', () => {
    const math = new GameMath();
    const betMicro = BET_1_COIN;
    const fs = math.spin({ seed: 'multiplier', spinIndex: 0, betMicro, freeSpinsActive: true });
    expect(fs.multiplier).toBe(2);
    expect(fs.lineWins).toEqual(
      evaluateGrid(fs.grid, { betMicro, multiplier: 2 }).lineWins,
    );
  });
});

describe('GameMath bet validation', () => {
  it('betMicro not divisible by LINE_COUNT throws RangeError', () => {
    expect(() =>
      new GameMath().spin({ seed: 'demo', spinIndex: 0, betMicro: 199_999 }),
    ).toThrow(RangeError);
  });

  it('betMicro <= 0 throws RangeError', () => {
    expect(() =>
      new GameMath().spin({ seed: 'demo', spinIndex: 0, betMicro: 0 }),
    ).toThrow(RangeError);
    expect(() =>
      new GameMath().spin({ seed: 'demo', spinIndex: 0, betMicro: -1 }),
    ).toThrow(RangeError);
  });

  it('valid betMicro does not throw', () => {
    expect(() =>
      new GameMath().spin({ seed: 'demo', spinIndex: 0, betMicro: BET_1_COIN }),
    ).not.toThrow();
  });
});

describe('GameMath strips', () => {
  it('is stable across two instances and 5 x 48 in size', () => {
    const a = new GameMath().strips;
    const b = new GameMath().strips;
    expect(b).toEqual(a);
    expect(a).toHaveLength(5);
    for (const strip of a) {
      expect(strip).toHaveLength(48);
    }
  });
});

describe('GameMath 1000 spins', () => {
  it('every outcome is within bounds and scatter matches the grid', () => {
    const math = new GameMath();
    for (let i = 0; i < 1000; i++) {
      const r = math.spin({ seed: 'bound', spinIndex: i, betMicro: BET_1_COIN });
      expect(r.totalWinMicro).toBeGreaterThanOrEqual(0);
      expect(r.totalWinMicro).toBeLessThanOrEqual(
        MAX_WIN_MULTIPLE_OF_BET * BET_1_COIN,
      );
      const gridScatter = countScatter(r.grid);
      if (r.scatter) {
        expect(r.scatter.count).toBe(gridScatter);
      } else {
        expect(gridScatter).toBeLessThan(3);
      }
    }
  });
});
