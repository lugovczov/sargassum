# T10 — GameScreen: flow, FSM wiring, win presentation, autoplay

**Milestone:** M2 · **Est:** 120 min · **Depends on:** T06, T08, T09 · **Risk:** high (race conditions, teardown leaks)

## Goal

Wire everything into a playable game: one screen object owns the FSM, the spin flow, autoplay scheduling, win presentation, big-win overlay, keyboard input, URL options, and clean teardown. Also the final `main.ts` boot.

## Read first

`SPEC.md` §4.3 (runtime flow), §4.4 (states), §6.2 (timings), §6.4 (win presentation), §6.5–6.7; `TASKS.md` cut list.

## Files to create

```
src/game/flow/gameStates.ts          src/game/flow/gameStates.test.ts
src/game/view/presentationTiming.ts  src/game/view/presentationTiming.test.ts
src/game/view/winTiers.ts            src/game/view/winTiers.test.ts
src/app/urlOptions.ts                src/app/urlOptions.test.ts
src/game/view/WinPresenter.ts
src/game/view/BigWinOverlay.ts
src/game/debug/DebugPanel.ts
src/game/GameScreen.ts
src/main.ts                          # replaced (final boot)
```

## Interfaces (copy verbatim)

```ts
// src/game/flow/gameStates.ts
import type { TransitionMap } from '../../core/fsm';
export type GameState = 'loading' | 'idle' | 'spinning' | 'resolving' | 'featureIntro' | 'bigWin';
export const GAME_TRANSITIONS: TransitionMap<GameState>;

// src/game/view/presentationTiming.ts
export interface PresentationTiming {
  readonly lineCycleMs: number;
  readonly lineCycleCapMs: number;
  readonly balanceRollMs: number;
  readonly featureIntroMs: number;
  readonly bigWinMs: number;
  readonly autoplayDelayMs: number;
}
export function presentationTiming(turbo: boolean, reducedMotion: boolean): PresentationTiming;

// src/game/view/winTiers.ts
export type WinTier = 'none' | 'big' | 'mega' | 'epic';
/** 20x / 50x / 100x of total bet. */
export function winTierFor(winMicro: number, betMicro: number): WinTier;

// src/app/urlOptions.ts
export interface UrlOptions {
  readonly seed: string | null;
  readonly betCoins: number | null;
  readonly turbo: boolean;
  readonly debug: boolean;
}
export function readUrlOptions(search: string): UrlOptions;

// src/game/view/WinPresenter.ts
import type { SpinOutcome } from '../math/GameMath';
import type { ReelSet } from './ReelSet';
import type { Hud } from './hud/Hud';
import type { TweenManager } from '../../core/tween';

export class WinPresenter {
  constructor(deps: { readonly reels: ReelSet; readonly hud: Hud; readonly tweens: TweenManager });
  /** Dims, cycles winning lines, rolls up the total. Resolves when done or cancelled. */
  present(outcome: SpinOutcome, options: { turbo: boolean; reducedMotion: boolean }): Promise<void>;
  /** Resolves pending waits, clears highlights, restores dim. */
  cancel(): void;
  destroy(): void;
}

// src/game/view/BigWinOverlay.ts
export class BigWinOverlay extends Container {
  constructor();
  /** Resolves after the animation, or immediately when tapped/skipped. */
  show(tier: Exclude<WinTier, 'none'>, winMicro: number, options: { turbo: boolean }): Promise<void>;
  hide(): void;
  destroy(): void;
}

// src/game/debug/DebugPanel.ts
export class DebugPanel extends Container {
  constructor(options: {
    readonly onAddCredits: () => void;
    readonly onForceFeature: () => void;
    readonly onReset: () => void;
  });
  /** Loads reports/rtp-latest.json once; failure is non-fatal. */
  loadReport(): Promise<void>;
  setStats(stats: { readonly fps: number; readonly state: string; readonly seed: string; readonly spinIndex: number }): void;
  toggle(): void;
  get visiblePanel(): boolean;
  destroy(): void;
}

// src/game/GameScreen.ts
import type { Grid } from './math/types';
/** Two scatters on the first four reels and none on the last → anticipation. */
export function hasAnticipation(grid: Grid): boolean;

export interface GameScreenDeps {
  readonly app: Application;
  readonly session: GameSession;
  readonly tweens: TweenManager;
  readonly textures: SymbolTextures;
  readonly background: BackgroundView;
  readonly options: UrlOptions;
}
export class GameScreen extends Container {
  constructor(deps: GameScreenDeps);
  init(): Promise<void>;
  /** Called from main's ticker; drives autoplay scheduling and debug stats. */
  update(deltaMs: number): void;
  requestSpin(): Promise<void>;
  destroy(): void;
}
```

## FSM map (normative)

```ts
export const GAME_TRANSITIONS = {
  loading:      ['idle'],
  idle:         ['spinning'],
  spinning:     ['resolving', 'featureIntro', 'idle'],
  resolving:    ['featureIntro', 'bigWin', 'idle'],
  featureIntro: ['spinning', 'idle'],
  bigWin:       ['idle'],
} as const;
```

State must **never** be set directly; always `fsm.go(...)` (assert in review).

## Spin flow (normative)

```
requestSpin():
  if (fsm.state !== 'idle' || uiBlocked || !session.canSpin || spinning) return
  const wasFree = session.freeSpins.remaining > 0
  const outcome = session.spin()                 // may throw only on a programming error
  fsm.go('spinning')
  hud.announce(`Spin ${session.spinIndex}, win ${formatCredits(outcome.totalWinMicro)}`)
  await reels.spin(outcome.stops, { turbo, anticipation: hasAnticipation(outcome.grid) })
  const tier = winTierFor(outcome.totalWinMicro, session.totalBetMicro)
  if (outcome.totalWinMicro > 0) {
    fsm.go('resolving')
    await winPresenter.present(outcome, { turbo, reducedMotion })
    if (tier !== 'none') { fsm.go('bigWin'); await bigWin.show(tier, outcome.totalWinMicro, { turbo }); fsm.go('idle') }
    else fsm.go('idle')
  } else {
    fsm.go('idle')
  }
  if (outcome.freeSpinsAwarded > 0 && !wasFree) {
    fsm.go('featureIntro')                       // legal from resolving; from idle also allowed for the no-win case
    await showFeatureIntro(outcome.freeSpinsAwarded)   // overlay text, featureIntroMs
    fsm.go('idle')
    await runFreeSpins()                         // loop below, then summary
  } else if (wasFree && session.freeSpins.remaining === 0) {
    await showFeatureSummary()                   // reuse BigWinOverlay styling, "FEATURE TOTAL"
  }
```

`runFreeSpins()`: `let guard = 0; while (!disposed && session.freeSpins.remaining > 0 && guard++ < 60) { if (this.fsm.state !== 'idle') break; await this.requestSpin(); }` then show the feature summary once and ensure the FSM is `idle`.

Because order matters, implement it as an explicit `async playSpin()` with a single `try/finally` that always ends in a legal state, and a `disposed` guard after every `await` (a destroyed screen must not call `fsm.go`). **Write the flow so that every `await` is followed by `if (this.disposed) return;`.**

The feature loop lives only inside `runFreeSpins()` (single implementation, max 60 iterations). Do not add a second loop elsewhere.

`hasAnticipation(grid)`: true when the first four reels contain exactly 2 scatters and the 5th does not. Test it in `gameStates.test.ts` (pure, no Pixi).

Autoplay scheduling in `update(deltaMs)`:

```
if (!autoplay.active || fsm.state !== 'idle' || uiBlocked) return
this.autoplayTimer += deltaMs
if (this.autoplayTimer < timing.autoplayDelayMs) return
this.autoplayTimer = 0
void this.requestSpin()
```

After a spin completes, call `autoplay.afterSpin({ winMicro, betMicro, featureTriggered, balanceMicro, hidden: document.hidden })`; non-null reason → `autoplayAnnounce(reason)` and deactivate. `featureTriggered` = outcome.freeSpinsAwarded > 0 on a base spin.

## Input

Window `keydown` (bound in `init`, removed in `destroy`):

| Key | Action |
|---|---|
| `Space` | `requestSpin()` (preventDefault when `document.activeElement` is body) |
| `T` | turbo toggle |
| `A` | cycle autoplay 0 → 25 → 50 → 100 → 0 |
| `I` | open/close paytable |
| `Esc` | close modal / stop autoplay |
| `D` | debug panel toggle (only when `options.debug`) |

While the modal is open, only `Esc`/`I` act. While `spinning`, only `Esc` (which stops autoplay but does not abort the current spin).

## Wiring details

- `init()`: build `ReelSet` (deps from `textures.symbols` and `textures.glow`), `Hud`, `PaytableModal`, `BigWinOverlay`, `DebugPanel`, `WinPresenter`; `setStops` to an initial state derived deterministically (e.g. stops `[0,8,16,24,32]` or the last outcome if replaying); add children in z-order: background, reels, hud, overlay, debug, modal.
- `Hud` callbacks: spin → `requestSpin`; bet change → `session.setBet` then `refreshHud`; turbo → toggle; autoplay → create/stop `AutoplayController`; sound → `audio.toggleMute` (no-op until T12); info → `modal.open()`.
- `refreshHud()` computes `buildHudModel` + extras and calls `hud.update`; call it after every state change and after every spin.
- After `session.setBet`, if it returns false, keep the old bet and announce "bet unavailable" (no throw).
- `uiBlocked = modal.isOpen || bigWinVisible`; spin press while blocked is a silent no-op.
- Debug: `onAddCredits → session.debugCredit(10_000_000)`, `onForceFeature → session.debugForceFeature()`, `onReset → session.reset()` + `setStops` + `refreshHud`. `DebugPanel.loadReport()` fetches `` `${import.meta.env.BASE_URL}reports/rtp-latest.json` `` so it also works from a sub-path deployment; a 404 just shows "no report".
- `destroy()`: set `disposed`, remove window listener, remove ticker callback (main owns the ticker — expose `screen.update` only), `winPresenter.cancel()`, `tweens.killAll()`, `screen.removeChildren()`, destroy children with `{children:true}`.

## main.ts (final boot)

```ts
const app = new Application();
await app.init({...});                    // as T01
const tweens = new TweenManager();
const textures = SymbolTextures.build();
const background = await createBackground(app);
const options = readUrlOptions(window.location.search);
const seed = options.seed ?? `sf-${Date.now().toString(36)}-${Math.floor(performance.now())}`; // debug only; no RNG use
const session = new GameSession({ math: new GameMath(), seed });
if (options.betCoins !== null) session.setBet(options.betCoins);
const screen = new GameScreen({ app, session, tweens, textures, background, options });
await screen.init();
app.stage.addChild(screen);
app.ticker.add((ticker) => { tweens.update(ticker.deltaMS); screen.update(ticker.deltaMS); });
// resize: fitStage(app.screen.width, app.screen.height) applied to screen.scale/position
// dispose on beforeunload: screen.destroy(); tweens.clear(); textures.destroy(); background.destroy(); app.destroy(true)
```

`Date.now()` is allowed **only** here for seed generation (not in `src/core` or `math`). `readUrlOptions` must validate `bet` against `BET_COIN_LEVELS` and ignore invalid values.

## Tests to write

`gameStates.test.ts`
- every edge in the table exists; representative illegal edges are absent (`idle→resolving`, `bigWin→spinning`, `spinning→bigWin`).
- all states reachable from `loading`.
- `hasAnticipation`: 2 scatters on reels 1–4 + none on 5 → true; 2 on 1–4 + scatter on 5 → false; scatter on reels 1,3,5 (3 total) → false.

`presentationTiming.test.ts`
- base values: lineCycle 550, cap 4500, balanceRoll 450, featureIntro 1800, bigWin 2600, autoplayDelay 700.
- turbo values: 220, 1800, 150, 900, 1200, 250.
- `reducedMotion: true` → all durations 0 except `autoplayDelayMs` (still 250/700) and cap.

`winTiers.test.ts`
- 0 → none; `20×bet - 1` → none; `20×` → big; `50×` → mega; `100×` → epic; huge → epic.
- bet 200 000 micro: exact boundary values 4 000 000 / 10 000 000 / 20 000 000.

`urlOptions.test.ts`
- empty → nulls/false.
- `?seed=abc&bet=5&turbo=1&debug=1` parsed.
- `?bet=3` ignored (not in levels); `?bet=-1` ignored; `?turbo=0` false; unknown params ignored.
- leading `?` optional; values URL-decoded.

## Constraints

- No `setTimeout`/`setInterval`; autoplay uses `update(deltaMs)`.
- No direct state assignment; only `fsm.go`.
- Every `await` in the flow is followed by a `disposed` check.
- `GameScreen` must not touch `localStorage` directly (session owns it).
- No console logging outside the debug panel (and `console.warn` for recoverable issues).

## Acceptance checklist

- [ ] One spin completes end-to-end with no console errors; 100 autoplay spins run unattended.
- [ ] Free spins trigger naturally or via debug, run automatically, retrigger, and end with a summary.
- [ ] Win ≥ 20× shows the big-win overlay; tap skips it.
- [ ] Destroying the screen removes the keydown listener and leaves `tweens.size === 0`.
- [ ] `?seed=abc&debug=1` reproduces the same outcomes across reloads; debug panel shows RTP from the report.
- [ ] `npm run check` green (≥ 20 new pure tests).
- [ ] `SPEC.md §9` acceptance list walkthrough recorded in the commit message.

## Agent prompt

```
Read AGENTS.md, SPEC.md 4.3, 4.4, 6.2-6.7, tasks/T10-game-screen.md.
Implement the pure helpers + tests first (gameStates, presentationTiming, winTiers, urlOptions).
Then WinPresenter, BigWinOverlay, DebugPanel, GameScreen, main.ts.
Follow the spin flow exactly: outcome first, await + disposed check, FSM transitions only via go().
Run `npm run check`, then `npm run dev` and verify: spin, win, big win, feature via debug, autoplay 25, resize, keyboard.
Paste the manual test log.
```
