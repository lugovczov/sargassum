# T04 — Math: config, reel strips, paylines, evaluator

**Milestone:** M1 · **Est:** 90 min · **Depends on:** T02 · **Risk:** medium (payout correctness)

## Goal

The pure, deterministic core of the slot: symbol config, reel strips, payline table, and the line/scatter evaluator. No Pixi, no animation, no session state. Money is integer micro-credits throughout.

## Read first

`SPEC.md` §4.5 (money), §5.1–5.5 (rules and tables), §5.7 (RTP). `AGENTS.md` §1.

## Files to create

```
src/game/math/types.ts       # no test
src/game/math/config.ts      # no test
src/game/math/strips.ts      src/game/math/strips.test.ts
src/game/math/evaluate.ts    src/game/math/evaluate.test.ts
```

## Interfaces (copy verbatim)

```ts
// src/game/math/types.ts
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

// src/game/math/config.ts
export const SYMBOLS: readonly SymbolId[];
export const LOW_SYMBOLS: readonly LineSymbolId[];
export const PAYTABLE: Readonly<Record<LineSymbolId, Readonly<Partial<Record<3 | 4 | 5, number>>>>>;
/** payMul100 of TOTAL bet, keyed by scatter count. */
export const SCATTER_PAY: Readonly<Partial<Record<3 | 4 | 5, number>>>;
export const FREE_SPINS_AWARD: Readonly<Partial<Record<3 | 4 | 5, number>>>;
export const FREE_SPIN_MULTIPLIER = 2;
export const MAX_WIN_MULTIPLE_OF_BET = 5000;
export const PAYLINES: readonly Payline[];
/** Counts per reel; sums to STRIP_LENGTH. */
export const REEL_COUNTS: readonly Readonly<Record<SymbolId, number>>[];
export const BET_COIN_LEVELS: readonly number[]; // credits per line
export const DEFAULT_BET_COINS = 1;

// src/game/math/strips.ts
export const STRIP_SEED = 'SARGASSUM_STRIPS_V1';
/** Deterministic strips: counts expanded in SYMBOLS order, Fisher-Yates per reel. */
export function buildReelStrips(): readonly (readonly SymbolId[])[];
/** Symbol at a wrapped strip position. Throws on empty strip. */
export function stripIndexAt(strip: readonly SymbolId[], stop: number, row: number): SymbolId;
/** Top/middle/bottom symbols for a stop, top first. */
export function stripWindow(strip: readonly SymbolId[], stop: number): readonly [SymbolId, SymbolId, SymbolId];

// src/game/math/evaluate.ts
export interface EvaluateOptions {
  /** Total bet for the spin (not per line), integer micro-credits. */
  readonly betMicro: number;
  /** 2 while free spins are active. Applies to line wins only. */
  readonly multiplier?: 1 | 2;
}
export function evaluateGrid(grid: Grid, options: EvaluateOptions): Evaluation;
/** Applies the table max-win cap; exported for tests. */
export function capWin(totalWinMicro: number, betMicro: number): { winMicro: number; capped: boolean };
```

## Config values (authoritative, copy exactly)

`SYMBOLS` order (also the strip expansion order and symbol-index order in the simulator):
`['WILD','SCATTER','PEARL','STARFISH','SHELL','CORAL','A','K','Q','J']`
`LOW_SYMBOLS = ['A','K','Q','J']`.

`PAYTABLE` (`payMul100` of line bet):

| symbol | 3 | 4 | 5 |
|---|---|---|---|
| WILD | 500 | 2000 | 10000 |
| PEARL | 250 | 750 | 2500 |
| STARFISH | 200 | 600 | 2000 |
| SHELL | 150 | 400 | 1200 |
| CORAL | 100 | 250 | 800 |
| A | 60 | 150 | 500 |
| K | 50 | 120 | 400 |
| Q | 40 | 100 | 300 |
| J | 30 | 80 | 250 |

`SCATTER_PAY = { 3: 200, 4: 1000, 5: 5000 }` (of total bet).
`FREE_SPINS_AWARD = { 3: 10, 4: 15, 5: 20 }`.
`BET_COIN_LEVELS = [1, 2, 5, 10, 20, 50]` (credits per line → total bet `coin * 20` credits).

`PAYLINES` (20, from `SPEC.md §5.4`):

```
[1,1,1,1,1] [0,0,0,0,0] [2,2,2,2,2] [0,1,2,1,0] [2,1,0,1,2]
[0,0,1,0,0] [2,2,1,2,2] [1,0,0,0,1] [1,2,2,2,1] [1,0,1,0,1]
[1,2,1,2,1] [0,1,0,1,0] [2,1,2,1,2] [0,1,1,1,0] [2,1,1,1,2]
[1,1,0,1,1] [1,1,2,1,1] [0,0,1,2,2] [2,2,1,0,0] [0,2,0,2,0]
```

`REEL_COUNTS` per reel (index 0 = reel 1):

| symbol | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| WILD | 0 | 2 | 2 | 2 | 0 |
| SCATTER | 4 | 4 | 4 | 4 | 4 |
| PEARL | 3 | 3 | 3 | 3 | 3 |
| STARFISH | 4 | 4 | 4 | 4 | 4 |
| SHELL | 5 | 5 | 5 | 5 | 6 |
| CORAL | 6 | 6 | 6 | 6 | 6 |
| A | 7 | 7 | 7 | 7 | 7 |
| K | 7 | 6 | 6 | 6 | 6 |
| Q | 6 | 5 | 5 | 5 | 6 |
| J | 6 | 6 | 6 | 6 | 6 |

## Evaluator rules (normative — see `SPEC.md §5.5`)

- Lines pay left-to-right from reel 1 only.
- `WILD` substitutes for every symbol except `SCATTER`; `SCATTER` breaks a line.
- If the first symbols are wild, the line symbol is the first non-wild; all-wild pays the `WILD` table.
- `count` counts **consecutive** matching columns from reel 1; a run of 3/4/5 pays; 2 does not.
- `lineWinMicro = lineBetMicro * payMul100 / 100`, where `lineBetMicro = betMicro / LINE_COUNT`. Assert `betMicro % LINE_COUNT === 0` and `lineBetMicro > 0`; throw `RangeError` otherwise.
- `lineWinMicro *= multiplier` (rounding not needed: `payMul100 * lineBetMicro` is always divisible by 100 when `lineBetMicro` is a multiple of 100 — assert this in a test).
- Scatter pays: count `SCATTER` anywhere on the grid; `scatterWinMicro = betMicro * payMul100 / 100`; **not** multiplied by the free-spin multiplier.
- `freeSpinsAwarded` from `FREE_SPINS_AWARD[scatterCount]`, else 0.
- `totalWinMicro = sum(lineWins) + scatterWin`, then `capWin`.
- Empty/no-win evaluation returns `{ lineWins: [], scatter: null, totalWinMicro: 0, freeSpinsAwarded: 0, capped: false }`.

## Tests to write

`strips.test.ts`
- five reels, each exactly 48 symbols, all ids valid.
- per-symbol counts match the table for every reel.
- `WILD` absent on reels 1 and 5; present 2× on reels 2–4.
- two calls produce identical arrays (determinism); the concatenated reel 1 array is not all one symbol.
- `stripWindow(strip, 47)` wraps to `[strip[47], strip[0], strip[1]]`.
- `stripIndexAt` handles negative stops via positive modulo (`-1` → index 47).
- `stripIndexAt([], 0, 0)` throws.

`evaluate.test.ts` — build grids with a helper `gridFromRows(rows: SymbolId[][])` (rows top→bottom, then transpose to `grid[col][row]`).
- 3/4/5 of a kind on line 1 pay the exact micro amounts for `betMicro = 200_000` (coin 1): PEARL 3 → 25 000; PEARL 4 → 75 000; PEARL 5 → 250 000.
- wild substitution: `WILD, PEARL, PEARL, PEARL, A` → 5× PEARL (2500 payMul100 → 250 000), symbol `PEARL`, count 5.
- all-wild first three → `WILD` 3 → 50 000.
- scatter breaks the run: `PEARL, PEARL, SCATTER, PEARL, PEARL` → no line win.
- no right-to-left pay: PEARL only on cols 3–5 → no win.
- 3 scatters anywhere → scatter win 400 000 (`200 × bet`), `freeSpinsAwarded === 10`; 5 scatters → 10 000 000 (`5000 × bet`), award 20.
- 2 scatters → `scatter === null`, no award.
- two lines can win simultaneously; `totalWinMicro` equals the sum.
- multiplier 2 doubles line wins: PEARL 3 → 50 000; with 3 scatters in the same grid the scatter part stays 400 000.
- bet 2 coins (`400_000` micro) doubles all pays; bet `200_000 * coin` formula holds for every level in `BET_COIN_LEVELS`.
- `betMicro = 199_999` throws `RangeError`.
- `capWin(1e12, 200_000)` → `{ winMicro: 1e9, capped: true }`; under-cap returns `capped: false`.
- every `payMul100 * lineBetMicro` from the table is divisible by 100 (loop).

## Constraints

- No Pixi import; no `Rng` use in `evaluate.ts` (evaluation is pure).
- No mutation of inputs; return frozen arrays where cheap (`Object.freeze`).
- `config.ts` has no functions and no side effects.
- Do not tune the paytable here. Tuning happens in T05 against the simulator; when it changes `PAYTABLE`, T05 updates the pinned exact values in `evaluate.test.ts` and `SPEC.md §5.2` in the same commit.

## Acceptance checklist

- [ ] All tables match this document exactly (a typo invalidates the RTP report later).
- [ ] ≥ 30 evaluator/strip test cases, all green.
- [ ] `npm run check` green.
- [ ] `boundaries.test.ts` still passes (no Pixi in `math/`).
- [ ] Line wins include `positions` for the highlight layer.

## Agent prompt

```
Read AGENTS.md, SPEC.md 5.1-5.5, tasks/T04-math-evaluator.md.
Create types.ts, config.ts (copy tables verbatim), strips.ts, evaluate.ts and the two test files.
Write tests first. Money is integer micro-credits; assert exact values from the task.
Run `npm run check` and paste the output.
```
