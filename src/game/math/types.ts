export type SymbolId =
  | 'WILD' | 'SCATTER'
  | 'PEARL' | 'STARFISH' | 'SHELL' | 'CORAL'
  | 'A' | 'K' | 'Q' | 'J';

/** Symbols that can form line wins (scatter does not). */
export type LineSymbolId = Exclude<SymbolId, 'SCATTER'>;

export const REEL_COUNT = 5;
export const ROW_COUNT = 3;
export const LINE_COUNT = 20;
export const STRIP_LENGTH = 48;

export interface Position { readonly col: number; readonly row: number }

/** grid[col][row], row 0 = top. */
export type Grid = readonly (readonly SymbolId[])[];

/** Row index per column. */
export type Payline = readonly [number, number, number, number, number];

export interface LineWin {
  readonly lineIndex: number;
  readonly symbol: LineSymbolId;
  readonly count: 3 | 4 | 5;
  readonly payMul100: number;
  readonly winMicro: number;
  readonly positions: readonly Position[];
}

export interface ScatterWin {
  readonly count: number;
  readonly payMul100: number;
  readonly winMicro: number;
  readonly positions: readonly Position[];
}

export interface Evaluation {
  readonly lineWins: readonly LineWin[];
  readonly scatter: ScatterWin | null;
  readonly totalWinMicro: number;
  readonly freeSpinsAwarded: number;
  readonly capped: boolean;
}
