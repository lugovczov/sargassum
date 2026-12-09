import { describe, it, expect } from 'vitest';
import { evaluateGrid, capWin } from './evaluate';
import { BET_COIN_LEVELS, PAYTABLE } from './config';
import type { SymbolId } from './types';

function rows(top: SymbolId[], mid: SymbolId[], bot: SymbolId[]): SymbolId[][] {
  const grid: SymbolId[][] = [[], [], [], [], []];
  for (let c = 0; c < 5; c++) {
    grid[c] = [top[c]!, mid[c]!, bot[c]!];
  }
  return grid;
}

// Fully explicit grids; each produces exactly the intended win(s).
const T: SymbolId[] = ['A', 'J', 'Q', 'STARFISH', 'A'];   // top row
const M: SymbolId[] = ['K', 'A', 'J', 'Q', 'K'];          // middle row
const B: SymbolId[] = ['Q', 'K', 'CORAL', 'J', 'PEARL']; // bottom row

function mid(seq: SymbolId[]): SymbolId[][] {
  return rows(T, seq, B);
}

function setCell(grid: SymbolId[][], col: number, row: number, sym: SymbolId): SymbolId[][] {
  const g = grid.map((c) => [...(c!)]);
  g[col]![row] = sym;
  return g;
}

const BET_1_COIN = 200_000;

describe('blank grid has no wins', () => {
  it('produces zero wins', () => {
    const r = evaluateGrid(rows(T, M, B), { betMicro: BET_1_COIN });
    expect(r.lineWins).toEqual([]);
    expect(r.scatter).toBeNull();
    expect(r.totalWinMicro).toBe(0);
    expect(r.freeSpinsAwarded).toBe(0);
    expect(r.capped).toBe(false);
  });
});

describe('evaluateGrid line wins', () => {
  it('3/4/5 of a kind on line 1 pay exact micro for bet 1 coin', () => {
    expect(evaluateGrid(mid(['PEARL', 'PEARL', 'PEARL', 'A', 'A']), { betMicro: BET_1_COIN }).lineWins).toEqual([
      expect.objectContaining({ lineIndex: 0, symbol: 'PEARL', count: 3, payMul100: 7000, winMicro: 700_000 }),
    ]);
    expect(evaluateGrid(mid(['PEARL', 'PEARL', 'PEARL', 'PEARL', 'A']), { betMicro: BET_1_COIN }).lineWins).toEqual([
      expect.objectContaining({ lineIndex: 0, symbol: 'PEARL', count: 4, payMul100: 21000, winMicro: 2_100_000 }),
    ]);
    expect(evaluateGrid(mid(['PEARL', 'PEARL', 'PEARL', 'PEARL', 'PEARL']), { betMicro: BET_1_COIN }).lineWins).toEqual([
      expect.objectContaining({ lineIndex: 0, symbol: 'PEARL', count: 5, payMul100: 70000, winMicro: 7_000_000 }),
    ]);
  });

  it('wild substitutes anywhere in the run', () => {
    const r = evaluateGrid(mid(['WILD', 'PEARL', 'PEARL', 'PEARL', 'PEARL']), { betMicro: BET_1_COIN });
    expect(r.lineWins).toEqual([
      expect.objectContaining({ symbol: 'PEARL', count: 5, payMul100: 70000, winMicro: 7_000_000 }),
    ]);
  });

  it('all-wild first three then break pays the WILD row', () => {
    const r = evaluateGrid(mid(['WILD', 'WILD', 'WILD', 'SCATTER', 'A']), { betMicro: BET_1_COIN });
    expect(r.lineWins).toContainEqual(
      expect.objectContaining({ lineIndex: 0, symbol: 'WILD', count: 3, payMul100: 14000, winMicro: 1_400_000 }),
    );
  });

  it('scatter breaks the run', () => {
    const r = evaluateGrid(mid(['PEARL', 'PEARL', 'SCATTER', 'PEARL', 'PEARL']), { betMicro: BET_1_COIN });
    expect(r.lineWins).toEqual([]);
    expect(r.totalWinMicro).toBe(0);
  });

  it('no right-to-left pay', () => {
    const r = evaluateGrid(mid(['A', 'A', 'PEARL', 'PEARL', 'PEARL']), { betMicro: BET_1_COIN });
    expect(r.lineWins).toEqual([]);
    expect(r.totalWinMicro).toBe(0);
  });

  it('two lines can win simultaneously and stack', () => {
    const g = rows(
      ['PEARL', 'PEARL', 'PEARL', 'A', 'A'],
      ['STARFISH', 'STARFISH', 'STARFISH', 'A', 'A'],
      B,
    );
    const r = evaluateGrid(g, { betMicro: BET_1_COIN });
    expect(r.lineWins).toHaveLength(2);
    const total = r.lineWins.reduce((sum, w) => sum + w.winMicro, 0);
    expect(total).toBe(700_000 + 560_000);
    expect(r.totalWinMicro).toBe(total);
  });
});

describe('evaluateGrid scatter', () => {
  it('3 scatters anywhere -> scatter win 400 000, 10 free spins', () => {
    let g = setCell(rows(T, M, B), 0, 0, 'SCATTER');
    g = setCell(g, 1, 1, 'SCATTER');
    g = setCell(g, 2, 2, 'SCATTER');
    const r = evaluateGrid(g, { betMicro: BET_1_COIN });
    expect(r.scatter).toEqual(expect.objectContaining({ count: 3, payMul100: 200, winMicro: 400_000 }));
    expect(r.freeSpinsAwarded).toBe(10);
    expect(r.totalWinMicro).toBe(400_000);
  });

  it('5 scatters -> 10 000 000, 20 free spins', () => {
    const g = rows(
      ['SCATTER', 'SCATTER', 'SCATTER', 'SCATTER', 'SCATTER'],
      M,
      B,
    );
    const r = evaluateGrid(g, { betMicro: BET_1_COIN });
    expect(r.scatter!.winMicro).toBe(10_000_000);
    expect(r.freeSpinsAwarded).toBe(20);
    expect(r.totalWinMicro).toBe(10_000_000);
  });

  it('2 scatters -> no scatter win, no award', () => {
    let g = setCell(rows(T, M, B), 0, 0, 'SCATTER');
    g = setCell(g, 1, 1, 'SCATTER');
    const r = evaluateGrid(g, { betMicro: BET_1_COIN });
    expect(r.scatter).toBeNull();
    expect(r.freeSpinsAwarded).toBe(0);
    expect(r.totalWinMicro).toBe(0);
  });
});

describe('evaluateGrid multiplier and bet levels', () => {
  it('multiplier 2 doubles line wins, scatter stays flat', () => {
    const g = rows(
      ['PEARL', 'PEARL', 'PEARL', 'A', 'A'],
      ['PEARL', 'PEARL', 'PEARL', 'A', 'A'],
      ['SCATTER', 'SCATTER', 'SCATTER', 'A', 'A'],
    );
    const base = evaluateGrid(g, { betMicro: BET_1_COIN, multiplier: 1 });
    const dbl = evaluateGrid(g, { betMicro: BET_1_COIN, multiplier: 2 });
    expect(dbl.lineWins[0]!.winMicro).toBe(base.lineWins[0]!.winMicro * 2);
    expect(dbl.lineWins[1]!.winMicro).toBe(base.lineWins[1]!.winMicro * 2);
    expect(dbl.scatter!.winMicro).toBe(base.scatter!.winMicro);
  });

  it('bet 2 coins doubles all pays', () => {
    const g = mid(['PEARL', 'PEARL', 'PEARL', 'A', 'A']);
    const r = evaluateGrid(g, { betMicro: BET_1_COIN * 2 });
    expect(r.lineWins[0]!.winMicro).toBe(1_400_000);
  });

  it('bet formula holds for every level in BET_COIN_LEVELS', () => {
    const g = mid(['PEARL', 'PEARL', 'PEARL', 'A', 'A']);
    for (const coin of BET_COIN_LEVELS) {
      const betMicro = coin * 20 * 10_000;
      const r = evaluateGrid(g, { betMicro });
      expect(r.lineWins[0]!.winMicro).toBe((betMicro / 20) * 7000 / 100);
    }
  });

  it('betMicro not a multiple of LINE_COUNT throws RangeError', () => {
    expect(() => evaluateGrid(mid(['PEARL', 'PEARL', 'PEARL', 'A', 'A']), { betMicro: 199_999 })).toThrow(
      RangeError,
    );
  });
});

describe('capWin', () => {
  it('caps at 5000x bet', () => {
    expect(capWin(1e12, 200_000)).toEqual({ winMicro: 1_000_000_000, capped: true });
  });

  it('under-cap returns capped false', () => {
    expect(capWin(100_000, 200_000)).toEqual({ winMicro: 100_000, capped: false });
  });
});

describe('paytable divisibility', () => {
  it('every payMul100 * lineBetMicro is divisible by 100', () => {
    const lineBetMicro = BET_1_COIN / 20;
    for (const sym of Object.keys(PAYTABLE) as (keyof typeof PAYTABLE)[]) {
      for (const count of [3, 4, 5] as const) {
        const pay = PAYTABLE[sym]?.[count];
        if (pay !== undefined) {
          expect((lineBetMicro * pay) % 100).toBe(0);
        }
      }
    }
  });
});
