# T07 — Art pipeline: procedurally generated symbol textures

**Milestone:** M2 · **Est:** 80 min · **Depends on:** T01 · **Risk:** medium (looks amateurish if geometry drifts)

## Goal

Generate every symbol tile, win-glow, and background from code, at 2× resolution, with zero binary assets and zero licensing risk. One real SVG background asset is loaded through Pixi `Assets` to demonstrate the asset pipeline, with a procedural fallback if loading fails.

Style constraint: **flat "gem tile" look** — dark teal tile, gold/cyan accents, no gradients-within-gradients, no freehand bezier artwork. Geometric icons only. That is what makes generated art look intentional instead of broken.

## Read first

`SPEC.md` §5.1 (symbols), §6.1 (sizes), §6.4 (glow), §11 ADR-2; `AGENTS.md` §3 (TextureSource, Assets, Graphics).

## Files to create

```
public/assets/bg.svg
src/game/view/art/symbolArt.ts        src/game/view/art/symbolArt.test.ts
src/game/view/art/backgroundArt.ts    src/game/view/art/backgroundArt.test.ts
src/game/view/SymbolTextures.ts
src/game/view/Background.ts
```

## Interfaces (copy verbatim)

```ts
// src/game/view/art/symbolArt.ts
import type { SymbolId } from '../../math/types';

export type SymbolIcon = 'coin' | 'chest' | 'pearl' | 'starfish' | 'shell' | 'coral' | 'rank';

export interface SymbolArtSpec {
  readonly id: SymbolId;
  /** Tile gradient top / bottom. */
  readonly base: string;
  readonly deep: string;
  /** Icon main color. */
  readonly accent: string;
  /** Rim/glow color. */
  readonly glow: string;
  readonly icon: SymbolIcon;
  /** Only for rank symbols. */
  readonly glyph?: string;
}

export const SYMBOL_ART: Readonly<Record<SymbolId, SymbolArtSpec>>;

/** Draws one tile into a size x size context (design units, 1 unit = 1 px). */
export function paintSymbol(ctx: CanvasRenderingContext2D, spec: SymbolArtSpec, size: number): void;

/** Renders a tile at `size * pixelRatio` and returns the canvas. */
export function renderSymbolCanvas(spec: SymbolArtSpec, logicalSize: number, pixelRatio: number): HTMLCanvasElement;

// src/game/view/art/backgroundArt.ts
/** Paints the procedural ocean fallback (no assets, no async). */
export function paintBackground(ctx: CanvasRenderingContext2D, width: number, height: number): void;

// src/game/view/SymbolTextures.ts
import type { Texture } from 'pixi.js';
import type { SymbolId } from '../math/types';

export const SYMBOL_LOGICAL_SIZE = 132;

export class SymbolTextures {
  /** Generates all textures once (10 symbols + glow). Call after the renderer exists. */
  static build(): SymbolTextures;
  get(id: SymbolId): Texture;
  /** All symbol textures, for views that take a ReadonlyMap. */
  get symbols(): ReadonlyMap<SymbolId, Texture>;
  /** Soft radial white glow, 256x256, used with blendMode 'add'. */
  get glow(): Texture;
  destroy(): void;
}

// src/game/view/Background.ts
import type { Application, Container } from 'pixi.js';

export const BACKGROUND_URL = 'assets/bg.svg';

export interface BackgroundView {
  readonly container: Container;
  destroy(): void;
}

/** Tries the SVG asset, falls back to procedural art. Never rejects. */
export async function createBackground(app: Application): Promise<BackgroundView>;
```

## Palette (copy exactly)

| Symbol | base | deep | accent | glow |
|---|---|---|---|---|
| WILD | `#1b3b2f` | `#0a1a16` | `#ffd76a` | `#ffe9a8` |
| SCATTER | `#3a1e2c` | `#160a12` | `#ff9a5c` | `#ffd0a8` |
| PEARL | `#152b45` | `#08111f` | `#dff3ff` | `#9fdcff` |
| STARFISH | `#3b2417` | `#170d08` | `#ff9a4d` | `#ffc99b` |
| SHELL | `#2a1f3f` | `#100b1a` | `#e3b8ff` | `#cfa8ff` |
| CORAL | `#3a1620` | `#16080d` | `#ff6f8a` | `#ffb3c2` |
| A | `#132f38` | `#071418` | `#7ef0e2` | `#b8fff6` |
| K | `#132f38` | `#071418` | `#8fd0ff` | `#c4e8ff` |
| Q | `#132f38` | `#071418` | `#ffd76a` | `#ffe9a8` |
| J | `#132f38` | `#071418` | `#c9d6df` | `#eef6ff` |

## Tile composition (normative, in this order)

All coordinates are fractions of `size`; multiply by `size`.

1. **Tile**: `roundRect(0.03s, 0.03s, 0.94s, 0.94s, r)` where `r = 0.18 * size`; vertical gradient `base → deep`; fill.
2. **Rim**: same rounded rect, `stroke` 0.012·size, color `glow` at alpha 0.35.
3. **Top gloss**: rounded rect inset 0.08·size, height 0.28·size, radius 0.14·size, linear gradient `rgba(255,255,255,0.16) → rgba(255,255,255,0)`; fill.
4. **Icon** centered in the tile, drawn inside a 0.58·size square, with `shadowColor = glow`, `shadowBlur = 0.10·size`, `shadowOffsetY = 0.02·size`.
5. **Ranks only**: glyph centered, `bold 0.46·size "Georgia, serif"`, vertical gradient `#fff6d8 → accent`, 0.02·size dark stroke. Ranks get a small star under the glyph (5 points, radius 0.05·size).
6. Reset `shadowBlur`/`shadowColor` before returning (state leaks between symbols otherwise).

Icon geometry (center = `(0.5s, 0.5s)`, all radii in units of `size`):

- `coin`: outer circle r 0.26 `accent`; inner circle r 0.20 gradient `glow → accent`; ring stroke 0.02 `deep` at r 0.145; five-point star r 0.10 `deep` rotated -90°; two small rivets r 0.018 at (±0.19, 0).
- `chest`: body `roundRect` from (0.30, 0.46) size (0.40, 0.24), radius 0.04, `accent`; lid: arc/ellipse from (0.50, 0.46) rx 0.20 ry 0.10, `glow`; band rects x 0.38/0.58 width 0.04; lock `roundRect` (0.46,0.52,0.08,0.09) `deep`; keyhole circle r 0.014 `glow`.
- `pearl`: shadow ellipse (0.5, 0.71) rx 0.20 ry 0.05 `deep` alpha 0.6; sphere circle r 0.21 radial gradient (offset 0.35,0.3) `#ffffff → accent → deep`; highlight circle r 0.05 at (0.42, 0.40) white alpha 0.8.
- `starfish`: 5-point star, outer r 0.26, inner r 0.11, round joins (`lineJoin='round'`, `lineWidth=0.03s`), fill `accent`, stroke `glow` alpha 0.6; five dots r 0.022 at 0.13 radius from center, 72° apart, angle offset -90°.
- `shell`: fan of 7 wedges from pivot (0.5, 0.74), each wedge an arc at r 0.30 spanning 18° with 4° gap, fill alternating `accent` / `glow` at alpha 0.85; baseline arc stroke `deep`; centre rib line to (0.5, 0.40) width 0.02.
- `coral`: three branches: `moveTo(0.5,0.72)` → `quadraticCurveTo` for left/center/right tips at (0.34,0.40), (0.5,0.32), (0.66,0.42); `lineWidth 0.055s`, `lineCap='round'`, stroke `accent`; tip circles r 0.035 `glow`; base ellipse (0.5,0.74) rx 0.12 ry 0.04 `deep`.

## Background

`paintBackground(ctx, w, h)` paints, in order: vertical gradient `#04101a → #07293a → #041018`; 5 light shafts (translucent white polygons from top, alpha 0.03–0.06, rotated); 3 kelp silhouettes (`#04202a`, wavy quadratic stems + leaf ellipses, alpha 0.5); 40 small caustic circles (deterministic positions from a seeded `Rng('bg-caustics')`, alpha 0.02–0.05); vignette radial gradient dark at edges.

Rule: **no `Math.random`** — reuse `Rng` from `src/core/rng.ts` so the background is identical on every reload (no flicker between resizes).

`createBackground`: try `await Assets.load<Texture>(BACKGROUND_URL)`, create `Sprite`, anchor 0.5, `position.set(640, 360)`, scale to **cover** the 1280×720 design (use `max(1280/w, 720/h)`); on any error, `console.warn('bg asset failed, procedural fallback')` and use `renderSymbolCanvas`-style canvas → `TextureSource({ resolution: 2 })` (size 2560×1440). Never throw. Return `{ container, destroy }` where `destroy` destroys only textures this view created.

`public/assets/bg.svg`: valid standalone SVG, `viewBox="0 0 1280 720"`, three linear gradients, 2 large ellipses (deep water glow), 3 rotated light-beam polygons with low opacity, 4 wave paths along the bottom. No external refs, no `<text>`, no CSS classes.

## Tests to write

`symbolArt.test.ts` (no DOM: import only `SYMBOL_ART` and pure helpers — the module must not touch `document` at import time)
- every `SymbolId` from `SYMBOLS` has a spec (exact key set).
- all colors match `/^#[0-9a-f]{6}$/i`; base ≠ deep.
- rank symbols have a glyph; non-rank symbols do not.
- `SYMBOL_ART.WILD.icon === 'coin'`, `SCATTER.icon === 'chest'`.

`backgroundArt.test.ts` — fake context (recording stub implementing: `createLinearGradient`, `createRadialGradient`, `fillRect`, `beginPath`, `moveTo`, `lineTo`, `quadraticCurveTo`, `arc`, `ellipse`, `closePath`, `fill`, `stroke`, `save`, `restore`, `translate`, `rotate`, `scale`, `fillText`, `strokeText`; gradients return `{ addColorStop() {} }`).
- call count > 25; every numeric argument passed is finite (walk recorded args).
- two calls with the same size produce the same call sequence (determinism).
- no calls when `width` or `height` ≤ 0 (guard returns early).

## Constraints

- Import `pixi.js` only in `SymbolTextures.ts` and `Background.ts`, never in `art/*.ts`.
- No `document`/`window` access at module top level (tests import these modules in Node).
- Do not load fonts from the network; use the system serif stack.
- Do not use `cacheAsTexture` here; it is a T13 concern.
- All generated textures must be destroyed by the owner (`SymbolTextures.destroy`, `BackgroundView.destroy`).

## Acceptance checklist

- [ ] `SYMBOL_LOGICAL_SIZE === 132`; canvases render at 2× and textures report `width === 132`.
- [ ] All 10 tiles + glow exist; icons are geometric, consistent stroke weight, no black halos.
- [ ] SVG background loads in dev; renaming the file falls back without an unhandled rejection.
- [ ] `npm run check` green; art tests do not require a DOM.
- [ ] Visual check at 390 px wide: icons remain legible (screenshot in PR).

## Agent prompt

```
Read AGENTS.md, SPEC.md 5.1, 6.1, 6.4 and tasks/T07-art-textures.md.
Implement the palette and tile composition exactly as listed (normalized coordinates).
Write the two test files (node environment, fake 2D context, no jsdom).
`paintBackground` must use Rng('bg-caustics'), never Math.random.
Run `npm run check`, then `npm run dev` and report the visual result.
```
