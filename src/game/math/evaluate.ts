import type { Evaluation, Grid, LineSymbolId, LineWin, Position, ScatterWin, SymbolId } from './types';
import { FREE_SPINS_AWARD, MAX_WIN_MULTIPLE_OF_BET, PAYLINES, PAYTABLE, SCATTER_PAY } from './config';
import { LINE_COUNT } from './types';

export interface EvaluateOptions {
  /** Total bet for the spin (not per line), integer micro-credits. */
  readonly betMicro: number;
  /** 2 while free spins are active. Applies to line wins only. */
  readonly multiplier?: 1 | 2;
}

/** Applies the table max-win cap; exported for tests. */
export function capWin(totalWinMicro: number, betMicro: number): { winMicro: number; capped: boolean } {
  const cap = MAX_WIN_MULTIPLE_OF_BET * betMicro;
  if (totalWinMicro > cap) {
    return { winMicro: cap, capped: true };
  }
  return { winMicro: totalWinMicro, capped: false };
}

export function evaluateGrid(grid: Grid, options: EvaluateOptions): Evaluation {
  const { betMicro, multiplier = 1 } = options;

  if (!Number.isInteger(betMicro) || betMicro % LINE_COUNT !== 0 || betMicro <= 0) {
    throw new RangeError(`betMicro must be a positive multiple of ${LINE_COUNT}, got ${betMicro}`);
  }

  const lineBetMicro = betMicro / LINE_COUNT;

  const lineWins: LineWin[] = [];
  for (let lineIndex = 0; lineIndex < PAYLINES.length; lineIndex++) {
    const line = PAYLINES[lineIndex];
    if (!line) {
      continue;
    }
    let base: SymbolId | null = null;
    let count = 0;
    for (let col = 0; col < 5; col++) {
      const column = grid[col];
      const row = line[col];
      if (column === undefined || row === undefined) {
        break;
      }
      const s = column[row];
      if (s === undefined) {
        break;
      }
      if (s === 'SCATTER') {
        break;
      }
      if (s !== 'WILD') {
        if (base === null) {
          base = s;
        } else if (s !== base) {
          break;
        }
      }
      count++;
    }
    if (count < 3) {
      continue;
    }
    if (base === null) {
      base = 'WILD';
    }
    const pay = PAYTABLE[base as LineSymbolId]?.[count as 3 | 4 | 5];
    if (!pay || pay <= 0) {
      continue;
    }
    const winMicro = Math.round((lineBetMicro * pay) / 100) * multiplier;
    const positions: Position[] = [];
    for (let col = 0; col < count; col++) {
      const row = line[col];
      if (row === undefined) {
        break;
      }
      positions.push({ col, row });
    }
    lineWins.push({
      lineIndex,
      symbol: base as LineSymbolId,
      count: count as 3 | 4 | 5,
      payMul100: pay,
      winMicro,
      positions: Object.freeze(positions),
    });
  }

  // Scatter: counts anywhere on the grid; pays on total bet; not multiplied by the FS multiplier.
  let scatterCount = 0;
  const scatterPositions: Position[] = [];
  for (let col = 0; col < 5; col++) {
    const column = grid[col];
    if (!column) {
      continue;
    }
    for (let row = 0; row < column.length; row++) {
      const s = column[row];
      if (s === 'SCATTER') {
        scatterCount++;
        scatterPositions.push({ col, row });
      }
    }
  }

  let scatter: ScatterWin | null = null;
  let freeSpinsAwarded = 0;
  let scatterWinMicro = 0;
  if (scatterCount >= 3) {
    const payMul100 = SCATTER_PAY[scatterCount as 3 | 4 | 5];
    if (payMul100 !== undefined) {
      scatterWinMicro = Math.round((betMicro * payMul100) / 100);
      freeSpinsAwarded = FREE_SPINS_AWARD[scatterCount as 3 | 4 | 5] ?? 0;
      scatter = {
        count: scatterCount,
        payMul100,
        winMicro: scatterWinMicro,
        positions: Object.freeze(scatterPositions),
      };
    }
  }

  let totalWinMicro = lineWins.reduce((sum, w) => sum + w.winMicro, 0) + scatterWinMicro;
  const { winMicro, capped } = capWin(totalWinMicro, betMicro);
  totalWinMicro = winMicro;

  return {
    lineWins: Object.freeze(lineWins),
    scatter,
    totalWinMicro,
    freeSpinsAwarded,
    capped,
  };
}
