# AGENTS.md — rules for AI coding agents

You are implementing **one task file** from `tasks/` at a time. This file contains the non-negotiable rules. Read it fully before touching code.

## 0. Session protocol

1. Read `SPEC.md` sections referenced by the task, then the task file, then **only** the files you are about to change.
2. Restate the task in 3 bullets + list files you will touch. If the task contradicts `SPEC.md`, stop and report the contradiction.
3. Write/adjust tests **first** (the task lists them). Run them; expect red.
4. Implement the smallest thing that makes tests green.
5. Run `npm run check`. Fix everything you broke. Do not silence rules.
6. Commit: `feat(T04): payline evaluator with wild rules`.
7. Report: files changed, tests added, `npm run check` output, deviations, open questions.

**Never** do work from a later task. **Never** refactor unrelated files. **Never** add a dependency without asking — the allowed list is in `SPEC.md §3`.

## 1. Hard rules

- TypeScript `strict`; no `any` in `src/`; no `@ts-ignore`; no non-null `!` in `view/`.
- `src/game/math/**` and `src/core/**` must not import `pixi.js`. There is a test that fails if they do.
- No `Math.random()` in `src/`. Randomness comes from `Rng` (injected).
- Money is **integer micro-credits** (`1 credit = 10_000`). Never store or sum floats. Format only at the UI edge.
- No globals/singletons. Dependencies via constructor. Time via `deltaMS` from the ticker.
- One task = one commit. Conventional commit subject ≤ 72 chars; body = why, not what.
- All user-visible strings in English. No emoji in code or commit messages.
- Public classes/methods get a one-line JSDoc. Explain *why* for non-obvious math, not *what*.
- New file > 300 lines → stop and report; it should be split.

## 2. Commands

```bash
npm run dev        # vite dev server
npm run build      # tsc --noEmit && vite build
npm run typecheck  # tsc --noEmit
npm run lint       # eslint .
npm run test       # vitest run
npm run test:watch # vitest
npm run sim        # tsx scripts/simulate.ts -- --spins 200000
npm run check      # typecheck && lint && test && build   <- THE GATE
```

If a command fails for environment reasons (not your code), report it instead of hacking around it.

## 3. PixiJS v8 cheat sheet (models often emit v7 code — do not)

```ts
// --- application ---
const app = new Application();
await app.init({
  background: '#06121f',
  resizeTo: window,
  antialias: true,
  autoDensity: true,
  resolution: Math.min(window.devicePixelRatio, 2),
  preference: 'webgl',
});
document.body.appendChild(app.canvas);   // v8: app.canvas (v7: app.view)

app.ticker.add((ticker) => tweens.update(ticker.deltaMS)); // deltaMS exists

// --- display objects ---
const root = new Container({ label: 'root' });   // options object, label instead of name
const sprite = new Sprite(texture);
sprite.anchor.set(0.5);
sprite.position.set(100, 100);
sprite.tint = 0xffcc66;                          // tint is a number/hex string
container.eventMode = 'static';                  // required for pointer events
container.cursor = 'pointer';
container.on('pointertap', onClick);             // 'pointerdown' for buttons
container.hitArea = new Rectangle(-50, -25, 100, 50);

// --- graphics (v8: shape builder + fill/stroke, no beginFill) ---
const g = new Graphics()
  .roundRect(0, 0, 200, 80, 16)
  .fill({ color: 0x0f2a3a, alpha: 0.9 })
  .stroke({ width: 2, color: 0x3fd0c9, alignment: 0.5 });
g.circle(10, 10, 5).fill(0xffffff);              // chain more shapes

// --- text ---
const label = new Text({
  text: 'SPIN',
  style: { fontFamily: 'Georgia, serif', fontSize: 32, fill: 0xffe9b0, fontWeight: '700' },
});
label.anchor.set(0.5);

// --- textures from canvas (our art pipeline) ---
const canvas = document.createElement('canvas');
canvas.width = 256; canvas.height = 256;         // 128 logical @ 2x
const source = new TextureSource({ resource: canvas, resolution: 2 });
const texture = new Texture({ source });        // texture.width === 128
// or: const texture = renderer.generateTexture(container);

// --- assets (optional background) ---
const tex = await Assets.load<Texture>('assets/bg.svg');  // path relative to /public
// guard: Assets.load can reject -> fall back to procedural art

// --- masks ---
const mask = new Graphics().roundRect(0, 0, 832, 460, 18).fill(0xffffff);
container.addChild(mask);
container.mask = mask;

// --- cleanup ---
container.destroy({ children: true, texture: false, textureSource: false });
```

Gotchas that cost time:

- `app.view` is gone → `app.canvas`.
- `Graphics.beginFill()/endFill()/drawRect()` are gone → `.rect().fill()`, `.roundRect()`, `.circle()`, `.star()`, `.poly()`.
- `Text` takes `{ text, style }` object, not `(text, style)`.
- `cacheAsBitmap` → `cacheAsTexture()`. Use only on static subtrees.
- Containers ignore pointer events unless `eventMode = 'static'` (or `'dynamic'`).
- `resolution` on `TextureSource` divides logical size: 256 px canvas @ resolution 2 → 128 logical px.
- `app.renderer.resize()` is only needed when not using `resizeTo`.
- Destroy textures only at teardown; shared textures must not be destroyed per-view.
- Ticker callback receives the ticker; use `deltaMS` for tweens, never `performance.now()` inside update.

## 4. Definition of Done (per task)

- [ ] All listed tests exist and pass; no `.skip` left behind.
- [ ] `npm run check` green.
- [ ] Public API matches the task's interface block exactly (same names/signatures).
- [ ] No new dependencies; no changes outside the task's file list (except tests).
- [ ] No `Math.random`, no floats for money, no Pixi import in `math/` or `core/`.
- [ ] JSDoc on new public API; comments explain why.
- [ ] Commit created; report written.

## 5. Escalation format

If blocked, stop and write:

```
BLOCKED: <one line>
TASK: T04
EXPECTED: <what the task says>
ACTUAL: <error / behavior, verbatim>
TRIED: <up to 3 things>
QUESTION: <the single decision you need>
```

Do not invent requirements. Do not "fix" the spec silently.
