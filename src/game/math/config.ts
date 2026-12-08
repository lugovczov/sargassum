import type { LineSymbolId, SymbolId } from './types';

export const SYMBOLS: readonly SymbolId[] = [
  'WILD', 'SCATTER', 'PEARL', 'STARFISH', 'SHELL', 'CORAL', 'A', 'K', 'Q', 'J',
];

export const LOW_SYMBOLS: readonly LineSymbolId[] = ['A', 'K', 'Q', 'J'];

export const PAYTABLE: Readonly<Record<LineSymbolId, Readonly<Partial<Record<3 | 4 | 5, number>>>>> = {
  WILD: { 3: 14000, 4: 56000, 5: 280000 },
  PEARL: { 3: 7000, 4: 21000, 5: 70000 },
  STARFISH: { 3: 5600, 4: 16800, 5: 56000 },
  SHELL: { 3: 4200, 4: 11200, 5: 33600 },
  CORAL: { 3: 2800, 4: 7000, 5: 22400 },
  A: { 3: 1680, 4: 4200, 5: 14000 },
  K: { 3: 1400, 4: 3360, 5: 11200 },
  Q: { 3: 1120, 4: 2800, 5: 8400 },
  J: { 3: 840, 4: 2240, 5: 7000 },
};

/** payMul100 of TOTAL bet, keyed by scatter count. */
export const SCATTER_PAY: Readonly<Partial<Record<3 | 4 | 5, number>>> = { 3: 200, 4: 1000, 5: 5000 };
export const FREE_SPINS_AWARD: Readonly<Partial<Record<3 | 4 | 5, number>>> = { 3: 10, 4: 15, 5: 20 };
export const FREE_SPIN_MULTIPLIER = 2;
export const MAX_WIN_MULTIPLE_OF_BET = 5000;

export const PAYLINES: readonly [number, number, number, number, number][] = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 0, 0],
  [2, 2, 1, 2, 2],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [1, 0, 1, 0, 1],
  [1, 2, 1, 2, 1],
  [0, 1, 0, 1, 0],
  [2, 1, 2, 1, 2],
  [0, 1, 1, 1, 0],
  [2, 1, 1, 1, 2],
  [1, 1, 0, 1, 1],
  [1, 1, 2, 1, 1],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
  [0, 2, 0, 2, 0],
];

/** Counts per reel; sums to STRIP_LENGTH. Index 0 = reel 1. */
export const REEL_COUNTS: readonly Readonly<Record<SymbolId, number>>[] = [
  { WILD: 0, SCATTER: 1, PEARL: 3, STARFISH: 4, SHELL: 6, CORAL: 7, A: 8, K: 7, Q: 6, J: 6 },
  { WILD: 2, SCATTER: 1, PEARL: 3, STARFISH: 4, SHELL: 6, CORAL: 7, A: 8, K: 6, Q: 5, J: 6 },
  { WILD: 2, SCATTER: 1, PEARL: 3, STARFISH: 4, SHELL: 6, CORAL: 7, A: 8, K: 6, Q: 5, J: 6 },
  { WILD: 2, SCATTER: 1, PEARL: 3, STARFISH: 4, SHELL: 6, CORAL: 7, A: 8, K: 6, Q: 5, J: 6 },
  { WILD: 0, SCATTER: 1, PEARL: 3, STARFISH: 4, SHELL: 7, CORAL: 7, A: 8, K: 6, Q: 6, J: 6 },
];

export const BET_COIN_LEVELS: readonly number[] = [1, 2, 5, 10, 20, 50];
export const DEFAULT_BET_COINS = 1;
