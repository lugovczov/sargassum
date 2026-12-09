import type { Grid, LineWin, ScatterWin, SymbolId } from './types';
import { STRIP_LENGTH } from './types';
import { FREE_SPIN_MULTIPLIER } from './config';
import { Rng } from '../../core/rng';
import { buildReelStrips, stripIndexAt } from './strips';
import { evaluateGrid } from './evaluate';

export interface SpinRequest {
  /** Session seed; any string. */
  readonly seed: string;
  /** Monotonic counter within a session; makes every spin replayable. */
  readonly spinIndex: number;
  /** Total bet for the spin, integer micro-credits, divisible by 20. */
  readonly betMicro: number;
  /** When true, line wins use the free-spin multiplier. */
  readonly freeSpinsActive?: boolean;
}

export interface SpinOutcome {
  readonly seed: string;
  readonly spinIndex: number;
  readonly stops: readonly number[];
  readonly grid: Grid;
  readonly lineWins: readonly LineWin[];
  readonly scatter: ScatterWin | null;
  readonly freeSpinsAwarded: number;
  readonly multiplier: 1 | 2;
  readonly totalWinMicro: number;
  readonly capped: boolean;
}

/**
 * Pure spin engine: given (seed, spinIndex, bet, freeSpinsActive) it always
 * returns the same outcome, so any spin is addressable and replayable from a URL seed.
 * Outcome is resolved instantly and fully before any animation plays.
 */
export class GameMath {
  private readonly reelStrips: readonly (readonly SymbolId[])[];

  constructor() {
    this.reelStrips = buildReelStrips();
  }

  /** Built once, deterministic; exposed read-only for the debug panel. */
  get strips(): readonly (readonly SymbolId[])[] {
    return this.reelStrips;
  }

  spin(request: SpinRequest): SpinOutcome {
    const { seed, spinIndex, betMicro, freeSpinsActive = false } = request;

    const rng = new Rng(`${seed}:${spinIndex}`);
    const stops: number[] = [];
    for (let col = 0; col < 5; col++) {
      stops.push(rng.nextInt(STRIP_LENGTH));
    }

    const grid: SymbolId[][] = [];
    for (let col = 0; col < 5; col++) {
      const strip = this.reelStrips[col]!;
      const column: SymbolId[] = [];
      for (let row = 0; row < 3; row++) {
        column.push(stripIndexAt(strip, stops[col]!, row));
      }
      grid.push(column);
    }

    const evaluation = evaluateGrid(grid, {
      betMicro,
      multiplier: freeSpinsActive ? FREE_SPIN_MULTIPLIER : 1,
    });

    return {
      seed,
      spinIndex,
      stops: Object.freeze(stops),
      grid: Object.freeze(grid.map((column) => Object.freeze(column))) as Grid,
      ...evaluation,
      multiplier: freeSpinsActive ? 2 : 1,
    };
  }
}
