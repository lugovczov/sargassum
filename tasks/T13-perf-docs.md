# T13 — Optional: performance pass, smoke test, README, demo docs

**Milestone:** M3 · **Est:** 70 min · **Depends on:** T10 · **Risk:** low

## Goal

Make the repo presentable in five minutes: measured performance, one automated smoke test, a README that explains the architecture and the math, and final demo docs with real numbers. This task is what turns "a project" into "an interview artifact".

## Read first

`SPEC.md` §7 (NFRs), §9 (acceptance), §11 (ADRs); `AGENTS.md` §2.

## Files to create / modify

```
README.md                              # create
docs/ai-workflow.md                    # update: real run log + metrics
docs/interview-demo.md                 # update: measured numbers, rehearsed timings
src/game/debug/frameSampler.ts         # create + test
playwright.config.ts                   # create (optional job)
e2e/smoke.spec.ts                      # create
.github/workflows/ci.yml               # append non-blocking smoke job
```

## 1. Frame sampler (pure, testable)

```ts
// src/game/debug/frameSampler.ts
export interface FrameStats { readonly avgMs: number; readonly p95Ms: number; readonly fps: number; readonly samples: number }
export class FrameSampler {
  constructor(capacity?: number);   // default 120
  push(deltaMs: number): void;
  /** NaN-free stats; zeros when empty. */
  stats(): FrameStats;
  reset(): void;
}
```

Ring buffer, no allocations in `push` beyond the fixed array; ignore non-finite/negative deltas. Tests: empty → zeros; constant 16.67 → fps ≈ 60, avg ≈ 16.67; p95 of a known series; capacity eviction keeps the newest samples; `reset()` clears.

Wire into `DebugPanel` (T10) if a frame graph is desired, or just use it to print avg/p95 once per second in the debug panel.

## 2. Performance pass (verify, don't guess)

Checklist — each item either verified in devtools or fixed:

- [ ] Single ticker; `TweenManager.update` and `GameScreen.update` are the only per-frame entry points.
- [ ] `renderer.prepare.upload(screen)` called once after `init()` (no first-spin texture hitch).
- [ ] Background `container.cacheAsTexture()` after the first frame (static art); note the scale caveat and skip if it blurs on retina.
- [ ] No `new`/`Graphics.clear`/`Text.text =` in any per-frame path (Text is diffed; sprites pooled).
- [ ] `app.ticker.maxFPS = 60` if the display is 120 Hz (battery) — optional, mention the tradeoff.
- [ ] 300 spins (autoplay 100 ×3 with debug add credits): texture count constant, `tweens.size` returns to ≤ 2, heap stable in a 30 s Chrome performance recording.
- [ ] Frame stats at 1440×900: avg < 12 ms, p95 < 20 ms on the demo laptop; record the numbers in the README.
- [ ] `prefers-reduced-motion` path produces zero-length tweens and no bounce.

Do not micro-optimize what the profiler does not flag. Record before/after numbers if you change something.

## 3. Smoke test (Playwright, optional but recommended)

`playwright.config.ts`: `testDir: 'e2e'`, `use: { baseURL: 'http://127.0.0.1:4173' }`, `webServer: { command: 'npm run dev -- --port 4173', url: 'http://127.0.0.1:4173', reuseExistingServer: true }`, chromium only, `retries: 0`, `timeout: 30000`.

`e2e/smoke.spec.ts`:

```
test('boots and spins without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/?seed=smoke&debug=1');
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  if (!box) throw new Error('canvas has no box');
  // click the SPIN button: design coords 640,654 scaled into the canvas box
  await page.mouse.click(box.x + box.width * (640/1280), box.y + box.height * (654/720));
  await page.waitForTimeout(2500);
  await expect(canvas).toBeVisible();
  await page.screenshot({ path: 'test-results/smoke.png' });
  expect(errors).toEqual([]);
});
```

Add `@playwright/test` to devDependencies **only if** you keep this task; add script `"test:e2e": "playwright test"` and a CI job with `continue-on-error: true` (environment flakiness must not block the main gate). `npm run check` stays unchanged and must not depend on Playwright.

## 4. README (exact outline)

1. **Title + one-liner**: "Sargassum Fortune — a slot-style PixiJS 8 game with a certifiable math core."
2. **Screenshot/GIF** (commit `docs/screenshot.png`; 1280×720, one win state visible).
3. **TL;DR for interviewers**: 5 bullets — pure math + RTP sim, own tween engine, Spine-concept rig, FSM, AI-assisted workflow.
4. **Quick start**: `npm ci && npm run dev`, `npm run sim -- --spins 2000000`, `npm run check`. Prereqs (Node 22).
5. **Controls table** (mouse + keyboard).
6. **Architecture**: layer diagram (mermaid), the dependency rule, "outcome first, then animate".
7. **Math**: symbols/paylines summary, RTP table with the **measured** values from `public/reports/rtp-latest.json` (RTP, hit frequency, volatility, max win, trigger rate), the tuning method (linear scaling + 2M-spin verification), and the honesty note that a production slot needs server RNG + certification.
8. **Animation systems**: tween semantics (delay/repeat/yoyo/kill, delta clamp) and the skeletal rig; why not GSAP/Spine.
9. **Testing**: counts, the 200k-spin statistical test, boundaries test, how to reproduce a spin from `(seed, spinIndex)`.
10. **Performance**: measured avg/p95 ms, texture pooling, no per-frame allocation.
11. **AI workflow**: 3-sentence summary + link to `docs/ai-workflow.md`.
12. **Not in scope**: real money, RNG server, certification, licensed art/Spine, localization.
13. **License / disclaimer**: "Portfolio demo. No real-money gambling. Not a certified RNG."

No lorem ipsum, no badges that are not true, no "TODO" in the README.

## 5. Docs finalization

- `docs/ai-workflow.md`: fill the run log with actual tasks (task → model → attempts → what the human fixed), and the measured outcome ("N tests, M commits, X hours"). Include the prompt template.
- `docs/interview-demo.md`: replace every `<measured>` placeholder with real numbers from the report; rehearse the 5-minute script twice and note the actual timing per section.
- Verify all commands in the README work from a clean clone (`npm ci`, `npm run check`, `npm run sim`).

## Tests

`src/game/debug/frameSampler.test.ts` — as listed above (≥ 6 cases). No tests for the Playwright file beyond running it once locally.

## Acceptance checklist

- [ ] README renders correctly on GitHub (tables, mermaid, image path).
- [ ] Every command in the README was executed as written.
- [ ] Measured numbers in README/docs match `public/reports/rtp-latest.json` exactly.
- [ ] Smoke test passes locally; CI job does not block the main gate.
- [ ] `npm run check` green.
- [ ] 5-minute demo rehearsed twice; no section overruns by more than 30 s.
- [ ] Repo has no stray files (`public/reports/rtp-*.json` except latest, `test-results/`, `.DS_Store` in `.gitignore`).

## Agent prompt

```
Read AGENTS.md, SPEC.md 7, 9, 11, tasks/T13-perf-docs.md.
Implement frameSampler + tests. Add the Playwright config and smoke test exactly as specified
(do not add it to `npm run check`). Write README.md following the 13-point outline and fill
numbers from public/reports/rtp-latest.json. Update the two docs placeholders.
Run `npm run check` and paste the output plus the smoke test result.
```
