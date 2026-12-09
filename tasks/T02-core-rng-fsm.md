# T02 — Core: seeded RNG, state machine, storage, money formatting

**Milestone:** M0 · **Est:** 50 min · **Depends on:** T01 · **Risk:** low

## Goal

Engine-agnostic primitives with zero Pixi imports: deterministic RNG, a guarded state machine, local storage wrappers, and micro-credit formatting. Everything else in the game depends on these, so they must be boring and well tested.

## Read first

`SPEC.md` §4.5 (money), §4.6 (determinism), §6.5 (a11y live region usage later); `AGENTS.md` §1.

## Files to create

```
src/core/rng.ts          src/core/rng.test.ts
src/core/fsm.ts          src/core/fsm.test.ts
src/core/storage.ts      src/core/storage.test.ts
src/core/format.ts       src/core/format.test.ts
src/core/boundaries.test.ts
```

## Interfaces (copy verbatim)

```ts
// src/core/rng.ts
/** Deterministic PRNG (mulberry32, seeded via cyrb128). Never use Math.random. */
export class Rng {
  constructor(seed: string);
  /** Uniform uint32. */
  nextUint32(): number;
  /** Uniform integer in [0, maxExclusive) without modulo bias. */
  nextInt(maxExclusive: number): number;
  /** Uniform float in [0, 1). */
  nextFloat(): number;
}

// src/core/fsm.ts
export type TransitionMap<S extends string> = Record<S, readonly S[]>;

export interface StateMachineOptions<S extends string> {
  readonly initial: S;
  readonly transitions: TransitionMap<S>;
  /** Called after the state changed; useful for logging/debug. */
  readonly onTransition?: (next: S, prev: S) => void;
}

/** Minimal guarded FSM. Illegal transitions are rejected, never silently applied. */
export class StateMachine<S extends string> {
  constructor(options: StateMachineOptions<S>);
  get state(): S;
  get previous(): S | null;
  can(to: S): boolean;
  /** Applies the transition. Returns false and warns when illegal. */
  go(to: S): boolean;
  /** Applies the transition or throws (use in tests and assertions). */
  mustGo(to: S): void;
  /** Subscribe to entering a state; returns an unsubscribe function. */
  onEnter(state: S, handler: () => void): () => void;
  /** Subscribe to leaving a state; returns an unsubscribe function. */
  onExit(state: S, handler: () => void): () => void;
}

// src/core/storage.ts
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** localStorage when available, in-memory fallback for private mode / SSR / tests. */
export class BrowserStore implements KeyValueStore {
  constructor(fallback?: KeyValueStore);
}

/** Reads and validates JSON; returns a fresh fallback on missing/corrupt data. */
export function loadJson<T>(
  store: KeyValueStore,
  key: string,
  validate: (raw: unknown) => raw is T,
  fallback: T,
): T;

/** Serializes and writes JSON. Swallows quota errors (returns false). */
export function saveJson(store: KeyValueStore, key: string, value: unknown): boolean;

// src/core/format.ts
export const MICRO_PER_CREDIT = 10_000;
/** Display helper only: micro-credits -> credits (may be fractional). */
export function microToCredits(micro: number): number;
/** "1234567" micro -> "123.45"; always 2 decimals with en-US grouping. */
export function formatCredits(micro: number): string;
```

## Implementation notes

**RNG.** Use this reference implementation (copy as-is, then add JSDoc):

```ts
function cyrb128(str: string): number {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  return (h1 ^ h2 ^ h3 ^ h4) >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}
```

`nextInt(n)`: reject values above `Math.floor(2**32 / n) * n` (rejection sampling), then `% n`; throw `RangeError` for `n <= 0` or non-integer.

**FSM.** Constructor must not fire `onEnter` for the initial state (document this). `go` order: validate → `onExit(prev)` handlers → update `state`/`previous` → `onEnter(next)` handlers → `onTransition(next, prev)`. Handler errors must not corrupt state: state is updated before handlers run. Subscribe returns idempotent unsubscribe.

**Storage.** `BrowserStore` must detect availability by try/catch on a probe write; never throw from `getItem`. `loadJson` must also return `fallback` when the validator throws.

**Format.** Use one module-level `Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })` instance (not per call — it is a hot path in the UI). `formatCredits(-25000)` → `"-2.50"`.

**Boundaries test.** Recursively read `src/core/**` and `src/game/math/**` (skip if the folder does not exist yet) and assert no file contains `from 'pixi.js'` or `from "pixi.js"`. This is the architectural guardrail from `SPEC.md §4.1`; it must fail loudly if someone breaks layering.

## Tests to write

`rng.test.ts`
- same seed → identical first 50 values; different seeds differ.
- 1 000 `nextInt(6)` values all in `[0,5]`; counts within ±35% of uniform (loose, deterministic).
- `nextInt(0)`, `nextInt(-1)`, `nextInt(2.5)` throw `RangeError`.
- `nextFloat()` in `[0,1)`.

`fsm.test.ts`
- legal path `a→b→a` with configured map; `state`/`previous` correct.
- illegal `a→c` returns false, warns, state unchanged.
- `mustGo` throws on illegal.
- `can` is pure.
- `onEnter`/`onExit` fire in order; unsubscribe stops delivery; constructor emits nothing.

`storage.test.ts`
- in-memory fake store round-trip.
- corrupt JSON and failing validator → fallback, no throw.
- `saveJson` with throwing `setItem` → returns false.
- keys are independent.

`format.test.ts`
- `0 → "0.00"`, `10_000 → "10.00"`, `12_345 → "1.23"`, `123_456_700 → "12,345.67"`, `-25_000 → "-2.50"`.
- `microToCredits(250_000) === 25`.

`boundaries.test.ts`
- no `pixi.js` import under `src/core` or `src/game/math`.

## Constraints

- No Pixi imports anywhere in these files (see `AGENTS.md §1`).
- No `Date.now()` inside `Rng`; seed is a string only.
- Do not add a maths or hash dependency (no `seedrandom`, no `nanoid`).
- `formatCredits` must not build a new `Intl.NumberFormat` per call.

## Acceptance checklist

- [ ] All interfaces match the blocks above.
- [ ] `npm run check` green; ≥ 20 new test cases.
- [ ] `boundaries.test.ts` exists and is capable of failing (verify by temporarily adding an import, then revert).
- [ ] No `any`, no `Math.random` in `src/`.

## Agent prompt

```
Read AGENTS.md and SPEC.md sections 4.1, 4.5, 4.6, then tasks/T02-core-rng-fsm.md.
Write the five test files first, then the five implementations, matching the
interfaces verbatim. Run `npm run check` and paste the output.
```
