# T09 — HUD: buttons, status panels, paytable modal, accessibility

**Milestone:** M2 · **Est:** 90 min · **Depends on:** T07 · **Risk:** medium (layout arithmetic, event leaks)

## Goal

The control surface: balance/bet/win readouts, spin and toggle buttons, free-spin badge, FPS, and a two-page paytable modal. All labels come from a pure model function so the HUD itself contains no game logic.

## Read first

`SPEC.md` §6.1 (layout), §6.5 (controls, keyboard, a11y), §6.6 (modal); `AGENTS.md` §3 (Text, Graphics, eventMode).

## Files to create

```
src/game/view/hud/uiTheme.ts
src/game/view/hud/hudModel.ts       src/game/view/hud/hudModel.test.ts
src/game/view/hud/Button.ts
src/game/view/hud/Hud.ts
src/game/view/hud/PaytableModal.ts
```

## Interfaces (copy verbatim)

```ts
// src/game/view/hud/uiTheme.ts
export const COLORS: {
  readonly bg: number; readonly panel: number; readonly panelStroke: number;
  readonly text: number; readonly textDim: number; readonly gold: number;
  readonly teal: number; readonly danger: number; readonly success: number;
};
export const FONTS: { readonly display: string; readonly ui: string };

// src/game/view/hud/hudModel.ts
export interface HudModelInput {
  readonly balanceMicro: number;
  readonly betCoins: number;
  readonly winMicro: number;
  readonly spinEnabled: boolean;
  readonly spinning: boolean;
  readonly freeSpinsRemaining: number;
  readonly autoplayRemaining: number;
  readonly turbo: boolean;
}
export interface HudModel {
  readonly balanceText: string;   // "1,250.00"
  readonly betText: string;       // "1.00 x 20"
  readonly totalBetText: string;  // "20.00"
  readonly winText: string;       // "0.00"
  readonly spinLabel: string;     // "SPIN" | "SPINNING" | "FREE SPIN"
  readonly freeSpinsText: string | null;   // "FREE SPINS 7 · x2"
  readonly autoplayText: string | null;    // "AUTOPLAY 24 LEFT"
  readonly turboActive: boolean;
}
export function buildHudModel(input: HudModelInput): HudModel;

// src/game/view/hud/Button.ts
export type ButtonVariant = 'primary' | 'ghost' | 'toggle';

export interface ButtonOptions {
  readonly label: string;
  readonly width: number;
  readonly height: number;
  readonly fontSize?: number;
  readonly variant?: ButtonVariant;
}
export class Button extends Container {
  constructor(options: ButtonOptions);
  setEnabled(enabled: boolean): void;
  /** Visual on/off state for toggles (does not change enabled). */
  setActive(active: boolean): void;
  setLabel(text: string): void;
  /** Fires on pointerdown and on `.activate()`; returns unsubscribe. */
  onPress(handler: () => void): () => void;
  /** Programmatic activation (keyboard shortcuts). No-op when disabled. */
  activate(): void;
  destroy(): void;
}

// src/game/view/hud/Hud.ts
export interface HudCallbacks {
  readonly onSpin: () => void;
  readonly onBetChange: (coins: number) => void;
  readonly onTurboToggle: () => void;
  readonly onAutoplay: (count: 0 | 25 | 50 | 100) => void;
  readonly onSoundToggle: () => void;
  readonly onInfoOpen: () => void;
}
export interface HudState extends HudModelInput {
  readonly fps: number;
  readonly muted: boolean;
}
export class Hud extends Container {
  constructor(callbacks: HudCallbacks, tweens?: TweenManager);
  update(state: HudState): void;
  /** Rolls the WIN readout and flashes it. Resolves when the tween ends. */
  rollWin(fromMicro: number, toMicro: number, durationMs: number): Promise<void>;
  setWin(micro: number): void;
  /** Writes to the DOM live region (#a11y-status) when present. */
  announce(text: string): void;
  destroy(): void;
}

// src/game/view/hud/PaytableModal.ts
export class PaytableModal extends Container {
  constructor(options: { readonly onClose: () => void });
  get isOpen(): boolean;
  open(): void;
  close(): void;
  setPage(page: 0 | 1): void;
  /** Returns unsubscribe. Arrow keys and Esc are wired here only while open. */
  onKeyDown(handler: (key: string) => void): () => void;
  destroy(): void;
}
```

## Layout constants (use these; do not eyeball)

Design space 1280×720. Panels are `Graphics.roundRect(...).fill({color: COLORS.panel, alpha: 0.92}).stroke({width:1, color: COLORS.panelStroke, alpha:0.6})`, radius 18.

| Element | Rect / anchor |
|---|---|
| Title | left-anchored at (40, 38), font 30, `FONTS.display`, gold |
| Balance panel | (948, 24, 292, 64); label "BALANCE" 12px dim at +16,+14; value 24px at +16,+34 |
| WIN panel | (520, 24, 240, 64); centered; label "WIN" 12px; value 24px gold |
| FS badge | centered at (640, 104), rounded pill 300×36, teal stroke; hidden when no FS |
| Bottom bar | (24, 606, 1232, 96), radius 20 |
| Bet minus / plus | 52×52 at (52, 628) / (196, 628) |
| Bet value | centered at (148, 654), 22px |
| SPIN | 220×72 centered at (640, 654), `primary` |
| Turbo / Autoplay / Info / Sound | 84×64 at y 620, x = 908, 1004, 1100, 1196; labels "TURBO", "AUTO", "INFO", "SOUND" (13px) |
| FPS | right-anchored at (1240, 20), 12px dim (dev/debug only; hidden otherwise) |

Buttons: `eventMode='static'`, `cursor='pointer'`, `hitArea` set explicitly; pressed state = y offset +2 and alpha 0.9; disabled = alpha 0.4 and no events. Use `pointerdown`, not `click`, and `pointerout` to reset visual. Remove all listeners in `destroy()`.

## hudModel rules

- `balanceText = formatCredits(balanceMicro)`, `winText = formatCredits(winMicro)`.
- `betText = `${formatCredits(betCoins * MICRO_PER_CREDIT)} x 20``.
- `totalBetText = formatCredits(betCoins * 20 * MICRO_PER_CREDIT)`.
- `spinLabel`: `freeSpinsRemaining > 0 && !spinning` → `"FREE SPIN"`; `spinning` → `"SPINNING"`; else `"SPIN"`.
- `freeSpinsText`: null when 0, else `` `FREE SPINS ${n} · x2` `` (middle dot U+00B7).
- `autoplayText`: null when 0, else `` `AUTOPLAY ${n} LEFT` ``.
- `turboActive = turbo`.
- No side effects, no Pixi imports.

## Behaviour notes

- `Hud.update(state)` must diff strings before assigning `Text.text` (assigning every frame is a known perf trap). Keep `lastModel` and compare fields.
- `rollWin` uses the injected… **no**: HUD does not own a `TweenManager` in this task. Implement the roll with a local proxy + `Tween` instance advanced by an internal `update`? That would need a ticker. Simpler and testable contract: `rollWin` animates via its own `Tween` and the **caller** must call `hud.update(deltaMs)`? That muddies the API.
  Decision: HUD receives an optional `tweens?: TweenManager` in `HudCallbacks`? No — add it to the constructor: `constructor(callbacks: HudCallbacks, tweens?: TweenManager)`. If absent, `rollWin` sets the value immediately (used in tests). Document this in the task and the JSDoc.
- `PaytableModal` renders pays from `PAYTABLE` and `SCATTER_PAY` (single source of truth, never hardcode numbers). Page 0: 10 symbol rows (tile thumb + 3/4/5 pays), scatter row, then a 5×2 grid of 20 mini payline diagrams (each 5×3 dots, 6px pitch, winning path stroked in gold). Page 1: rules text (wild/scatter/paylines/free spins/big win), keyboard shortcuts (`Space`, `T`, `A`, `I`, `Esc`, `D`), and "Demo build — no real money".
- Modal opens on a dim backdrop covering the full design space with `eventMode='static'` so background taps are swallowed. `Esc` is handled by `GameScreen` (T10), which calls `close()`.
- A11y: `announce` sets `textContent` on `#a11y-status` only if it exists; never throws in Node/tests.

## Tests to write (`hudModel.test.ts`)

- formatting: balance 100 000 000 → `"10,000.00"`; bet 1 → `"1.00 x 20"`, total `"20.00"`; bet 50 → total `"1,000.00"`.
- spin label for idle / spinning / free spin (including free spin while spinning → `"SPINNING"`).
- freeSpinsText null at 0, exact string at 7; autoplayText null at 0, exact string at 24.
- turbo flag passthrough.
- pure: calling twice with the same input returns equal objects, and mutating the returned object does not affect later calls (freeze or fresh objects).

## Constraints

- No game state mutation from the HUD; it only renders and emits callbacks.
- No `Date.now()`, no timers, no `setInterval`.
- Modal and HUD must destroy their own graphics/text/listeners; shared textures untouched.
- No hardcoded pay values anywhere in `hud/` (import from `math/config.ts`).
- All text uses `FONTS` constants; no inline font strings.

## Acceptance checklist

- [ ] Every button works with pointer + `activate()`; disabled buttons do nothing.
- [ ] HUD updates at 60 fps without text flicker (diffing implemented).
- [ ] Modal arrow paging works; pays match config; closing restores focus behavior (no stuck modal).
- [ ] `#a11y-status` receives spin result announcements (verify in devtools).
- [ ] `npm run check` green (≥ 10 hudModel cases).
- [ ] Screenshot at 1280×720 and 390×844 shared in the PR/commit notes.

## Agent prompt

```
Read AGENTS.md, SPEC.md 6.1, 6.5, 6.6, tasks/T09-hud.md, then T07 (palette) and T03 (TweenManager).
Implement hudModel.ts + test first. Then uiTheme, Button, Hud, PaytableModal.
Use the layout table verbatim. Do not hardcode pay values. Run `npm run check`.
```
