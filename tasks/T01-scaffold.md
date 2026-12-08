# T01 — Scaffold, tooling, Pixi boot

**Milestone:** M0 · **Est:** 40 min · **Depends on:** nothing · **Risk:** low

## Goal

A repo where `npm run dev` shows a Pixi canvas with the game title and FPS, and `npm run check` passes (typecheck + lint + test + build). No game logic yet.

## Read first

`SPEC.md` §3 (stack), §4.1 (layers), §4.2 (tree); `AGENTS.md` §2–3.

## Files to create

```
package.json
tsconfig.json
vite.config.ts
vitest.config.ts
eslint.config.js
index.html
.gitignore
src/main.ts
src/app/layout.ts
src/app/layout.test.ts
.github/workflows/ci.yml
```

## Interfaces (copy verbatim)

```ts
// src/app/layout.ts
export const DESIGN = { width: 1280, height: 720 } as const;

export interface StageFit {
  /** Uniform scale applied to the design-space root. */
  scale: number;
  /** Letterbox offsets in view pixels. */
  offsetX: number;
  offsetY: number;
}

/** Fit a 1280x720 design canvas into an arbitrary viewport (contain, centered). */
export function fitStage(viewWidth: number, viewHeight: number): StageFit;
```

`fitStage` must return `scale > 0` for any positive viewport; guard `viewWidth <= 0 || viewHeight <= 0` by returning `{ scale: 1, offsetX: 0, offsetY: 0 }`.

## Setup details

**package.json** — name `sargassum`, `"type": "module"`, `"private": true`, engines `node >= 22`.

Dependencies: `pixi.js@8.23.0`.
Dev: `typescript@~5.9.0`, `vite@^8.0.0`, `vitest@^5.0.0`, `eslint@^9`, `typescript-eslint@^8`, `tsx@^4`.

Scripts (exact names, used by every later task):

```json
"dev": "vite",
"build": "tsc --noEmit && vite build",
"preview": "vite preview",
"typecheck": "tsc --noEmit",
"lint": "eslint .",
"test": "vitest run",
"test:watch": "vitest",
"sim": "tsx scripts/simulate.ts",
"check": "npm run typecheck && npm run lint && npm run test && npm run build"
```

> `sim` points at a file that does not exist yet (T05). That is fine; it will fail until then. Do not create it now.

**tsconfig.json** — `target ES2022`, `module ESNext`, `moduleResolution bundler`, `strict true`, `noUncheckedIndexedAccess true`, `noImplicitOverride true`, `exactOptionalPropertyTypes true`, `noUnusedLocals true`, `noUnusedParameters true`, `types ["vite/client"]`, `include ["src", "scripts", "vite.config.ts", "vitest.config.ts"]`, `skipLibCheck true`, `noEmit true`.

**vite.config.ts** — `defineConfig({ base: './', server: { host: true, port: 5173 } })`. `base: './'` so the built demo works from `file://`-served static hosts and GitHub Pages.

**vitest.config.ts** — `defineConfig({ test: { environment: 'node', include: ['src/**/*.test.ts'] } })` imported from `vitest/config`.

**eslint.config.js** — flat config:

```js
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'reports'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'warn',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
);
```

Add `@eslint/js` to devDependencies (it ships with eslint but import needs it declared).

**index.html** — `<div id="app"></div>`, `<div id="a11y-status" aria-live="polite" class="sr-only"></div>`, full-bleed CSS:

```css
html, body { margin: 0; height: 100%; overflow: hidden; background: #04101a; }
#app { position: fixed; inset: 0; }
canvas { display: block; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
```

**src/main.ts** — minimal boot, v8 API only:

```ts
import { Application, Container, Text } from 'pixi.js';
import { DESIGN, fitStage } from './app/layout';

const app = new Application();
await app.init({ background: '#06121f', resizeTo: window, antialias: true, autoDensity: true, resolution: Math.min(window.devicePixelRatio, 2), preference: 'webgl' });
document.getElementById('app')?.appendChild(app.canvas);

const root = new Container();
app.stage.addChild(root);

// title + fps here; update fps text in app.ticker
// on resize: const fit = fitStage(app.screen.width, app.screen.height); root.scale.set(fit.scale); root.position.set(fit.offsetX, fit.offsetY);
```

Also: `if (import.meta.env.DEV) (globalThis as { __PIXI_APP__?: Application }).__PIXI_APP__ = app;` — helps live debugging in the interview.

**CI** — `.github/workflows/ci.yml`: on push/PR, ubuntu-latest, `actions/setup-node@v4` node 22 with npm cache, `npm ci`, `npm run check`.

**Layout test** (`src/app/layout.test.ts`) — table-driven:

| view | expected |
|---|---|
| 1280×720 | scale 1, offsets 0 |
| 1920×1080 | scale 1.5, offsets 0 |
| 2560×1080 | scale 1.5, offsetX 320, offsetY 0 |
| 390×844 | scale ≈ 0.3046875, offsetY > 0, offsetX 0 |
| 0×0 | scale 1, offsets 0 |

Use `toBeCloseTo` for decimals.

## Steps

1. Write files above; `npm install`.
2. Run `npm run test` (expect the layout test to fail first if you wrote it first).
3. Implement `fitStage`; make it pass.
4. `npm run check` green; `npm run dev` shows title + FPS that actually updates.
5. Commit `chore(T01): scaffold vite, pixi 8, vitest and ci`.

## Constraints

- No `pixi.js` import in `src/app/layout.ts` (it is pure math and will be reused by `view/`).
- No game logic, no symbol art, no assets yet.
- Do not create `scripts/` or `reports/`.

## Acceptance checklist

- [ ] `npm run check` passes from a clean `node_modules`.
- [ ] Dev server renders a canvas with the title and a live FPS number.
- [ ] Resizing the window keeps the design-space content centered (no stretching).
- [ ] `fitStage` tests cover all rows of the table.
- [ ] CI workflow committed and syntactically valid (`npm run check` locally is the source of truth).
- [ ] No `any`, no `Math.random`, no v7 Pixi API (`app.view`, `beginFill`, `Text(string, style)`).

## Agent prompt

```
Read AGENTS.md, SPEC.md sections 3, 4.1, 4.2, then tasks/T01-scaffold.md.
Create only the files listed there. Write src/app/layout.test.ts first, then implement.
Run `npm run check` and paste the output. Do not create scripts/ or game logic.
```
