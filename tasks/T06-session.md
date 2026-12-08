# T06 — Session: balance, betting, free spins, autoplay policy

**Milestone:** M1 · **Est:** 80 min · **Depends on:** T02, T05 · **Risk:** medium (state accounting)

## Goal

One class that owns *all* mutable game state and money movement, plus a small policy object for autoplay. No Pixi, no timers, no UI. The presentation layer may only read state and call `spin()`.

## Read first

`SPEC.md` §4.5, §5.6, §5.7 (feature rules), §6.5 (autoplay stop rules), §4.4 (states); `AGENTS.md` §1.

## Files to create

```
src/game/session/GameSession.ts        src/game/session/GameSession.test.ts
src/game/session/autoplay.ts           src/game/session/autoplay.test.ts
```

## Interfaces (copy verbatim)

```ts
// src/game/session/GameSession.ts
import type { GameMath, SpinOutcome } from '../math/GameMath';
import type { KeyValueStore } from '../../core/storage';

export const BIG_WIN_MULTIPLE = 20;
export const DEFAULT_BALANCE_MICRO = 100_000_000; // 10,000.00 credits
export const STORAGE_KEY = 'sargassum:v1:session';

export interface SessionDeps {
  readonly math: GameMath;
  readonly seed: string;
  readonly store?: KeyValueStore;
}

export interface FreeSpinsState {
  readonly remaining: number;
  /** 2 while a feature round is active, otherwise 1. */
  readonly multiplier: 1 | 2;
  readonly totalWinMicro: number;
  readonly spinsPlayed: number;
}

export interface SessionStats {
  readonly spinsPlayed: number;
  readonly totalWageredMicro: number;
  readonly totalWonMicro: number;
  readonly biggestWinMicro: number;
  readonly featuresTriggered: number;
}

export class GameSession {
  constructor(deps: SessionDeps);
  get balanceMicro(): number;
  get betCoins(): number;
  get totalBetMicro(): number;
  get seed(): string;
  get spinIndex(): number;
  get freeSpins(): FreeSpinsState;
  get stats(): SessionStats;
  get canSpin(): boolean;
  /** False when the level is unknown or free spins are active. */
  setBet(coins: number): boolean;
  /** Debits the bet when not in free spins, credits the win, advances feature state. */
  spin(): SpinOutcome;
  /** Clears stats and free spins, restores balance (default) and default bet. */
  reset(balanceMicro?: number): void;
  /** Debug/cheat: adds credits; negative values never go below zero. */
  debugCredit(micro: number): void;
  /** Debug/cheat: makes the next spin trigger free spins (may advance spinIndex). */
  debugForceFeature(): void;
  /** Persists balance + bet only (never mid-feature state). */
  save(): void;
}

// src/game/session/autoplay.ts
export const AUTOPLAY_COUNTS = [25, 50, 100] as const;
export type AutoplayStopReason =
  | 'completed' | 'feature' | 'big-win' | 'insufficient-funds' | 'user' | 'hidden';

export interface AfterSpinInput {
  readonly winMicro: number;
  readonly betMicro: number;
  readonly featureTriggered: boolean;
  readonly balanceMicro: number;
  readonly hidden: boolean;
}

/** Runs N spins; decides when to stop. Owns no timers and no UI. */
export class AutoplayController {
  constructor(total: number);
  get total(): number;
  get remaining(): number;
  get active(): boolean;
  get stopReason(): AutoplayStopReason | null;
  /** Call after every autoplay spin; returns a reason when the run ended. */
  afterSpin(input: AfterSpinInput): AutoplayStopReason | null;
  /** Manual stop (button, Esc, teardown). */
  stop(reason: AutoplayStopReason): void;
}
```

## Semantics (normative)

**Money / bet**

- `totalBetMicro = betCoins * LINE_COUNT * MICRO_PER_CREDIT`. Never recompute with floats.
- `setBet` accepts only values from `BET_COIN_LEVELS`; on success it also calls `save()`.
- Temperature rule: the session never goes negative. If a win exceeds the max-win cap the cap already applies in math; the session just credits it.

**Spin**

```
if (!canSpin) throw new Error('spin not allowed')
inFreeSpins = freeSpins.remaining > 0
if (inFreeSpins) remaining-- else balance -= totalBet
outcome = math.spin({ seed, spinIndex++, betMicro: totalBetMicro, freeSpinsActive: inFreeSpins })
if (!inFreeSpins) stats.wagered += totalBet
balance += outcome.totalWinMicro
stats.won += win; biggest = max(biggest, win); spins++
if (outcome.freeSpinsAwarded > 0):
   if (inFreeSpins) remaining = min(50, remaining + 5)   // retrigger
   else { remaining = award; featuresTriggered++ }
   if (inFreeSpins) featuresTriggered++                  // count retriggers separately? see below
   freeSpins.totalWinMicro += win
if (inFreeSpins) freeSpins.spinsPlayed++
save()  // cheap; see notes
return outcome
```

Details that tests pin down:

- `featuresTriggered` increments only when a **base** spin starts a feature; retriggers are counted in `stats` only via `spinsPlayed`/win, not as a new feature (keep it simple and documented).
- `freeSpins.totalWinMicro` accumulates base trigger spin's win? No — only free-spin wins. The trigger spin's own (base) win is a normal win.
- `freeSpins.multiplier` is `2` exactly while `remaining > 0`, otherwise `1`.
- On the last free spin, `remaining` reaches 0 **during** the spin; `multiplier` must still be 2 for that spin (compute `inFreeSpins` before decrement and report the outcome's multiplier).
- `save()` must be a no-op when `store` is undefined.
- `reset()` restores `DEFAULT_BALANCE_MICRO`, `DEFAULT_BET_COINS`, zeroed stats and free spins, and saves.
- `debugCredit(-1e12)` clamps to 0. `debugForceFeature()` sets a flag; the next `spin()` obtains outcomes (advancing `spinIndex`) until `freeSpinsAwarded > 0`, max 5 000 attempts, then throws `Error('force feature failed')`. Document that this perturbs determinism and is debug-only.
- Persistence snapshot: `{ v: 1, balanceMicro: number, betCoins: number }` at `STORAGE_KEY`. Invalid/sparse data → defaults, no throw. Never persist `freeSpins` or stats.

**Autoplay**

`afterSpin` order of checks (first match wins) and it always decrements `remaining` first:

1. `hidden` → `'hidden'`
2. `featureTriggered` → `'feature'`
3. `winMicro >= BIG_WIN_MULTIPLE * betMicro` → `'big-win'`
4. `balanceMicro < betMicro` → `'insufficient-funds'`
5. `remaining === 0` → `'completed'`
6. otherwise `null` (continue)

Calling `afterSpin` after a stop returns the stored reason and does not change counters. `stop()` is idempotent. Constructor rejects `total < 1` or non-integer with `RangeError`.

## Tests to write

`GameSession.test.ts` (fake store: `Map`-backed `KeyValueStore`; fake math where a real spin is awkward — do **not** mock the evaluator, only `GameMath.spin` when you need exact outcomes)
- base spin: balance delta equals `win - bet`; `stats.wagered` grows by bet per spin; `spinsPlayed` increments.
- balance below bet → `canSpin === false`; `spin()` throws.
- `setBet(5)` works; `setBet(3)` false; during free spins false.
- trigger via `debugForceFeature()`: `remaining` is one of 10/15/20 (depends on the forced scatter count), `multiplier` 2; next spin does not debit; remaining decreases by 1; outcome multiplier 2.
- last free spin keeps multiplier 2 and leaves `remaining === 0`; next spin debits again.
- retrigger: force a feature, then stub math to return `freeSpinsAwarded: 10` on a free spin → remaining grows by 5, capped at 50.
- persistence: `save()` writes `{v:1,...}`; a new session on the same store restores balance/bet; corrupt JSON → defaults; missing store → no throw.
- `reset(12345)` sets balance and default bet, clears FS/stats, saves.
- `debugCredit` clamps at 0.

`autoplay.test.ts` (table-driven, ≥ 8 cases)
- 3 spins complete → stop on the 3rd with `'completed'`, `remaining === 0`, `active === false`.
- feature on spin 1 stops immediately; big win (`20 × bet`) stops; balance < bet stops; `hidden` stops.
- stop precedence: feature beats big-win on the same spin.
- `stop('user')` then `afterSpin` returns `'user'` unchanged.
- constructor validation.

## Constraints

- No Pixi, no `setTimeout`/`setInterval`, no `Date`.
- `GameSession` must not import from `view/`, `app/`, or `audio/`.
- Do not persist stats or feature state (avoid "resume mid-feature" bugs).
- No new dependencies.

## Acceptance checklist

- [ ] Interfaces match exactly.
- [ ] ≥ 22 new tests; all money assertions use exact integers.
- [ ] `npm run check` green.
- [ ] `boundaries.test.ts` green.
- [ ] A stub math can drive all session branches (proves the seam is right).

## Agent prompt

```
Read AGENTS.md, SPEC.md 4.5, 5.6, 6.5 and tasks/T06-session.md.
Write the tests first (fake KeyValueStore; fake GameMath only where exact outcomes are needed).
Implement GameSession and AutoplayController exactly per the normative semantics.
Run `npm run check` and paste the output.
```
