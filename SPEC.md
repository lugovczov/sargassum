# Sargassum Fortune — Technical Specification

> Slot-style web game built with **PixiJS 8 + TypeScript** for an IGT interview.
> The point is not "a pretty slot". The point is **architecture, math, animation systems, tests, and a documented AI-assisted workflow**.

| Item | Value |
|---|---|
| Codename | `sargassum` |
| Game title | Sargassum Fortune |
| Repo | this repo (empty at spec time) |
| Target demo | 5–6 min live demo + repo walkthrough on a laptop, offline |
| Runtime target | desktop Chrome/Safari + mobile Safari, 60 fps |
| Owner | the candidate |
| Status | spec v1, implementation not started |

---

## 0. How to use this document set

| File | Audience | Purpose |
|---|---|---|
| `SPEC.md` (this) | humans + agents | single source of truth: rules, math, layout, contracts |
| `AGENTS.md` | cheap coding models | hard rules, commands, Pixi v8 cheat sheet, done-gate |
| `TASKS.md` | humans | task index, dependency graph, time budget, cut list |
| `tasks/T01..T13.md` | cheap coding models | one self-contained task per file, with tests + acceptance criteria |
| `docs/ai-workflow.md` | interviewer | how the app was built with agents (the meta-demo) |
| `docs/interview-demo.md` | candidate | 5-minute demo script, talking points, likely Q&A |

**Rule:** if code and this spec disagree, the spec wins until the spec is updated in the same commit.

---

## 1. Goal & interview narrative

Vacancy asks for: casino game dev, strong TypeScript/OOP, PixiJS + Spine + tweening, clean code, Git, teamwork.

Deliverable must demonstrate, in this order of importance:

1. **Casino-domain literacy** — reel strips, paylines, wild/scatter, RTP + hit frequency + volatility, verified by a Monte-Carlo simulator, not vibes.
2. **Layered architecture** — pure math layer with zero Pixi imports, presentation layer that cannot corrupt game state.
3. **Own animation systems** — a small tween engine (no GSAP) and a Spine-like skeletal rig, so the candidate can talk about how these systems work internally.
4. **Production hygiene** — strict TS, unit tests, deterministic seeded RNG, CI, no leaked listeners/textures, responsive layout, keyboard + screen-reader support.
5. **AI-assisted workflow** — spec-first task decomposition, tests as contract, small reviewable commits, documented per-task agent runs.

Interview one-liner:

> "I built a slot with a pure math core that I can simulate and certify offline, a Pixi presentation layer driven by a state machine, and my own tween + skeletal animation runtime. Every task was specified up front and implemented by AI agents against tests, which is how I'd work on your codebase."

---

## 2. Scope

### In scope (demo-complete)

- 5×3 reels, 20 fixed paylines, 9 symbols + wild + scatter.
- Base game spin loop with staggered reel stops, landing bounce, win highlight.
- Free spins feature (2× multiplier, retrigger) with intro and counter.
- Big/Mega/Epic win overlay.
- HUD: balance, bet levels, win, spin, turbo, autoplay (25/50/100), sound toggle, paytable modal.
- Seeded deterministic RNG (`?seed=`), debug panel (FPS, state, seed, RTP, force-feature).
- Monte-Carlo RTP simulator CLI + committed report.
- Unit tests for math, FSM, tween, scroll math; CI running typecheck + lint + tests + build.
- `README.md` + demo docs.

### Out of scope (say so out loud in the interview)

- Real money, wallets, server-authoritative RNG, certification (GLI-19/BMM), jurisdiction rules.
- Licensed art/audio/Spine assets. Art is generated procedurally at runtime; audio is synthesized.
- Localization, analytics, back office, bonus buy, jackpots, tournaments.
- Multiplayer, persistence beyond `localStorage`.

> Talking point: "Everything you'd need before a certification lab is deliberately stubbed at the interface level — RNG source, wallet, and asset pipeline are injectable."

---

## 3. Tech stack (pinned)

| Concern | Choice | Version | Why |
|---|---|---|---|
| Renderer | `pixi.js` | `8.23.0` | current stable, WebGL default, v8 API |
| Build/dev | `vite` | `8.x` | instant HMR, TS out of the box |
| Language | `typescript` | `~5.9` | stable tooling; strict mode |
| Tests | `vitest` | `5.x` | same transform pipeline as Vite |
| CLI runner (sim) | `tsx` | latest | run TS scripts without a build step |
| Lint | `eslint` + `typescript-eslint` | 9.x flat config | one gate, no style bikeshedding |
| CI | GitHub Actions | — | `npm run check` on push |

No Pixi plugins, no GSAP, no Spine runtime, no UI framework. Rationale: interviewers can ask "why" for every dependency; keep the list defensible.

Node 22+, npm 10+.

---

## 4. Architecture

### 4.1 Layers and dependency direction

```
app/            composition root (App, layout, wiring)
  └── game/view/        Pixi display objects, animation, HUD
        └── game/session/   balance, bet, free spins, autoplay policy
              └── game/math/    pure logic: RNG, strips, evaluator, payouts
core/           engine-agnostic primitives (tween, fsm, rng, storage, format)
```

Hard rules:

- `game/math/**` and `core/**` **must not import `pixi.js`**. Enforced by a test that greps the sources (see `src/game/math/noPixi.test.ts`).
- `game/view/**` never computes money. It renders `SpinOutcome` and calls `GameSession`.
- Only `app/App.ts` creates the `Application` and the `Ticker` adapter.
- Every object gets dependencies via constructor params (no singletons, no module-level mutable state). Time and randomness are injected → testable.

### 4.2 Folder structure (target)

```
sargassum/
├─ index.html
├─ package.json  tsconfig.json  vite.config.ts  eslint.config.js
├─ public/assets/bg.svg                # one real asset, loaded via Assets
├─ scripts/simulate.ts                 # RTP Monte-Carlo CLI
├─ public/reports/rtp-latest.json             # generated, committed for the debug panel
├─ src/
│  ├─ main.ts
│  ├─ app/App.ts  app/layout.ts  app/ticker.ts
│  ├─ core/rng.ts  fsm.ts  tween.ts  easing.ts  storage.ts  format.ts
│  ├─ game/math/types.ts  config.ts  strips.ts  evaluate.ts  GameMath.ts
│  ├─ game/session/GameSession.ts  autoplay.ts
│  ├─ game/view/art/symbolArt.ts  backgroundArt.ts
│  ├─ game/view/SymbolTextures.ts  ReelView.ts  ReelSet.ts  scroll.ts
│  ├─ game/view/hud/Hud.ts  Button.ts  PaytableModal.ts  uiTheme.ts
│  ├─ game/view/WinPresenter.ts  BigWinOverlay.ts  MascotRig.ts
│  ├─ game/GameScreen.ts
│  ├─ game/debug/DebugPanel.ts
│  └─ audio/AudioManager.ts
├─ docs/ai-workflow.md  docs/interview-demo.md  docs/decisions.md
└─ README.md
```

### 4.3 Runtime flow

```
main.ts
  → App.init()            (Pixi Application)
  → buildLayout()          (root container, letterbox scaling)
  → SymbolTextures.build() (Canvas2D art → Pixi textures)
  → GameSession.load()     (balance/bet from localStorage, seed from URL)
  → GameScreen             (reels, HUD, overlays, FSM)
  → app.ticker.add(t => { tweens.update(t.deltaMS); screen.update(t.deltaMS) })
```

A spin: `Hud press` → `GameScreen.requestSpin()` → guard (FSM `idle`, funds, not autoplaying-modal) → `session.spin()` (pure, instant) → FSM `spinning` → reels animate → FSM `resolving` → `WinPresenter` → (feature?) → FSM `idle`.

> Note: math resolves **instantly and fully** at press time. Animation only replays a known outcome. This is how real slots work (server outcome first) and removes animation/state race conditions.

### 4.4 State machine states

```
loading → idle
idle → spinning
spinning → resolving            (outcome has line/scatter wins)
spinning → featureIntro         (3+ scatters)
spinning → idle                 (no win)
resolving → featureIntro | bigWin | idle
bigWin → idle
featureIntro → spinning         (first free spin, automatic)
spinning/resolving in FS → idle (when free spins exhausted)
```

`bigWin` is entered when `totalWin >= 20 × totalBet`. Overlays (paytable, autoplay dialog) are **not** FSM states; they set `uiBlocked` so spin requests are rejected.

### 4.5 Money model — integers only

> Floating point money is a bug. Use micro-credits.

```
1 credit = 10_000 micro   (MICRO_PER_CREDIT)
totalBetMicro = coinCreditsPerLine × 20 lines × 10_000
paytable values are stored as payMul100 = multiplier × 100 (250 = 2.5× line bet)
lineWinMicro  = lineBetMicro × payMul100 / 100      // always integer
scatterWinMicro = totalBetMicro × scatterPayMul100 / 100
```

Display helper: `formatCredits(micro) → "1,234.50"`.

### 4.6 Determinism

- `Rng` = seeded xoshiro128** built from a string seed (cyrb128 hash). No `Math.random` anywhere in `src/`.
- Per-spin RNG: `new Rng(`${sessionSeed}:${spinIndex}`)` → a spin is addressable by `(seed, spinIndex)`, so any outcome can be replayed from a URL.
- Reel strips are built with a **fixed** seed (`SARGASSUM_STRIPS_V1`) so game and simulator use byte-identical strips.
- URL params: `?seed=abc123&bet=2&turbo=1&debug=1`.

---

## 5. Game design

### 5.1 Symbols

| Id | Name | Kind | Notes |
|---|---|---|---|
| `WILD` | Golden Coin | wild | substitutes all except `SCATTER`; reels 2–4 only; own paytable |
| `SCATTER` | Treasure Chest | scatter | pays anywhere, 3+ triggers free spins |
| `PEARL` | Pearl | high | |
| `STARFISH` | Starfish | high | |
| `SHELL` | Shell | high | |
| `CORAL` | Coral | high | |
| `A` `K` `Q` `J` | card ranks | low | |

### 5.2 Paytable — `payMul100` (multiplier × 100 of the **line bet**)

| Symbol | 3 | 4 | 5 |
|---|---|---|---|
| `WILD` | 14000 | 56000 | 280000 |
| `PEARL` | 7000 | 21000 | 70000 |
| `STARFISH` | 5600 | 16800 | 56000 |
| `SHELL` | 4200 | 11200 | 33600 |
| `CORAL` | 2800 | 7000 | 22400 |
| `A` | 1680 | 4200 | 14000 |
| `K` | 1400 | 3360 | 11200 |
| `Q` | 1120 | 2800 | 8400 |
| `J` | 840 | 2240 | 7000 |

Scatter pays are multiples of the **total bet**:

| Scatters | `payMul100` of total bet | Free spins |
|---|---|---|
| 3 | 200 (2×) | 10 |
| 4 | 1000 (10×) | 15 |
| 5 | 5000 (50×) | 20 |

Max win cap: `5000 × totalBet`. Retrigger inside free spins: `+5` spins, max 50 remaining.

### 5.3 Reel strips (counts per 48-stop reel)

Strips are expanded from these counts and Fisher–Yates shuffled once with the fixed strip seed, per reel (`SARGASSUM_STRIPS_V1:REEL_1` …). Order is stable forever; changing counts invalidates the RTP report.

| Symbol | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| `WILD` | 0 | 2 | 2 | 2 | 0 |
| `SCATTER` | 1 | 1 | 1 | 1 | 1 |
| `PEARL` | 3 | 3 | 3 | 3 | 3 |
| `STARFISH` | 4 | 4 | 4 | 4 | 4 |
| `SHELL` | 6 | 6 | 6 | 6 | 7 |
| `CORAL` | 7 | 7 | 7 | 7 | 7 |
| `A` | 8 | 8 | 8 | 8 | 8 |
| `K` | 7 | 6 | 6 | 6 | 6 |
| `Q` | 6 | 5 | 5 | 5 | 6 |
| `J` | 6 | 6 | 6 | 6 | 6 |
| **Total** | **48** | **48** | **48** | **48** | **48** |

Scatter hit rate ≈ 1 per 196 spins (good for a live demo, still realistic). Wild density 4.2% per middle reel.

### 5.4 Paylines (20, fixed)

Row indices per column, 0 = top, 1 = middle, 2 = bottom:

```
1  [1,1,1,1,1]   6  [0,0,1,0,0]   11 [1,2,1,2,1]   16 [1,1,0,1,1]
2  [0,0,0,0,0]   7  [2,2,1,2,2]   12 [0,1,0,1,0]   17 [1,1,2,1,1]
3  [2,2,2,2,2]   8  [1,0,0,0,1]   13 [2,1,2,1,2]   18 [0,0,1,2,2]
4  [0,1,2,1,0]   9  [1,2,2,2,1]   14 [0,1,1,1,0]   19 [2,2,1,0,0]
5  [2,1,0,1,2]  10  [1,0,1,0,1]   15 [2,1,1,1,2]   20 [0,2,0,2,0]
```

Line wins pay **left to right only**, starting at reel 1.

### 5.5 Line evaluation algorithm (normative)

```
for each line L:
  base = null; count = 0
  for col = 0..4:
    s = grid[col][L[col]]
    if s == SCATTER: break
    if s != WILD:
      if base == null: base = s
      else if s != base: break
    count++
  if count < 3: continue
  if base == null: base = WILD          // all-wild line
  pay = PAYTABLE[base][count] ?? 0
  if pay > 0: emit LineWin
```

Invariants to test:

- Wild substitutes anywhere in the run; scatter never substitutes and breaks a line.
- A line pays only from reel 1 (no right-to-left or middle starts).
- `WILD WILD PEARL PEARL PEARL` → 5× `PEARL`, not 2× wild.
- All-wild line pays the `WILD` row.
- Multiple lines may pay the same symbol and stack.

### 5.6 Spin outcome

`GameMath.spin({ seed, spinIndex, betMicro, freeSpinsActive })` returns:

```ts
{
  stops: [n,n,n,n,n],
  grid: readonly (readonly SymbolId[])[], // grid[col][row], row 0 = top
  lineWins: LineWin[],
  scatter: { count, payMul100, winMicro, positions } | null,
  freeSpinsAwarded: 0 | 10 | 15 | 20,
  totalWinMicro,
  multiplier: 1 | 2,        // 2 during free spins
  features: { freeSpinsTriggered: boolean }
}
```

Line wins are multiplied by `multiplier` before summation. Scatter pays are **not** multiplied by the free-spin multiplier (documented rule).

### 5.7 RTP targets and tuning

| Metric | Target | Tolerance |
|---|---|---|
| RTP | **95.0%** | 94.0 – 96.5% over 2,000,000 spins |
| Hit frequency (win > 0) | 24 – 32% | |
| Base-game share of RTP | ~84–87% | |
| Feature share of RTP | ~8–11% | |
| Max observed win | ≤ 5000× bet | cap |
| Free-spin trigger | 1 in 150–260 | |

Tuning knobs, in order of use: line paytable (scale uniformly — RTP is linear) → free-spin count/multiplier (moves feature share) → scatter pay (keep it ~1% of RTP) → scatter count per reel (moves trigger rate, not just RTP). **Never** tune with `Math.random`; re-run `npm run sim` after each change and commit `public/reports/rtp-latest.json`. Full procedure: `tasks/T05-math-spin-rtp.md`.

Scatter pay contribution can be computed analytically for the report:
`P(k scatters) = C(5,k) p^k (1-p)^(5-k)`, `p = 4/48`.

---

## 6. Presentation spec

### 6.1 Stage and layout

```
STAGE     1280 × 720 (design space), letterboxed, DPR-capped at 2
BOARD     x=224 y=132, 5 cols × 3 rows, cell 160×148, gap 8, radius 18
          → inner size 832 × 460, bottom edge 592
HUD       control bar y=612..700; top status strip y=24..96
SYMBOL    132 × 132 displayed, centered in the cell
```

Letterbox: `scale = min(w/1280, h/720)`, root scaled and centered; background fills the whole canvas (never letterboxed black). `prefers-reduced-motion` → turbo timings by default and no bounce/particles.

### 6.2 Animation timings (base / turbo)

| Event | Base | Turbo |
|---|---|---|
| Reel start stagger | 80 ms × col | 40 ms × col |
| Reel spin duration | 900 ms + 120 ms × col | 320 ms + 45 ms × col |
| Landing bounce | 220 ms `backOut` | none |
| Anticipation (2 scatters on first 4 reels) | last reel +600 ms + glow | +250 ms |
| Win line cycle | 550 ms per line, cap 4.5 s | 220 ms per line |
| Balance count-up | 450 ms | 150 ms |
| Big win overlay | 2600 ms, skippable by tap | 1200 ms |
| Free spins intro | 1800 ms | 900 ms |

### 6.3 Reel motion (normative math)

Reels show `strip[(p + row) mod 48]` for rows 0..2, where `p` is the window start.
During a spin, content moves **down**, so `p` decreases:

```
travelCells = ((startStop - endStop + L) % L) + L * EXTRA_LOOPS   // EXTRA_LOOPS = 3
             // ensure travelCells >= L*2 + 5 by adding L if needed
pFloat = startStop - travelCells * eased(t)        // eased(1) = 1
base = floor(pFloat); frac = pFloat - base
for j in 0..3: sprite[j].texture = tex(strip[(base + j) mod L])
               sprite[j].y = (j - frac) * CELL_H
```

At `t = 1`: `frac = 0`, `base = endStop` → rows are exactly `endStop, +1, +2`, matching `grid`. 4 sprites, the 4th is clipped by the mask. Pool is allocated once; no per-frame object creation.

### 6.4 Win presentation

1. Landing settle + win chime.
2. Dim non-winning symbols to alpha 0.45 (single container tint pass, not per-sprite loops every frame).
3. Cycle lines (max 4 visible line highlights); each shows glow behind positions + the line's coin value near reel 5.
4. After cycling, undim, count up the win into `WIN`, flash, and credit balance (credit happens in session at spin resolve; the HUD tween is cosmetic).
5. `>= 20×` bet → BigWin overlay with tier (20/50/100×) and skip-on-tap.

### 6.5 HUD and controls

- Buttons: rounded rect, 2 states + disabled, pointer `pointerdown` (not `click`), hover only on pointer devices.
- Spin is disabled while `state !== idle`, `uiBlocked`, or `balance < bet`.
- Turbo toggle persists; autoplay 25/50/100 opens a small confirm popover, stops on: feature trigger, win ≥ 20× bet, balance < bet, user press, tab hidden.
- Keyboard: `Space` spin, `T` turbo, `A` autoplay, `Esc` close overlay, `D` debug panel.
- Accessibility: canvas has `aria-label`; a visually hidden `aria-live="polite"` DOM node announces "Spin 1, bet 2.00, win 0.00" and feature triggers. Buttons are also reachable via keyboard shortcuts (documented in the paytable modal).
- Sound toggle persists; audio is synthesized (WebAudio), never autoplays before a user gesture.

### 6.6 Paytable modal

Two pages (Pays / Rules), arrow-toggled, **no free scroll** (deliberate scope cut). Shows symbol pays, scatter pays, line pattern 20-line diagram, FS rules, keyboard shortcuts. Opens via `I`/info button, closes via `Esc`/close.

### 6.7 Debug (dev + `?debug=1`)

Top-right panel: FPS, current FSM state, seed, spin index, RTP from `public/reports/rtp-latest.json`, texture count, buttons: `+1000 credits`, `force feature`, `reset session`. Hidden in production build unless `?debug=1`.

---

## 7. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | ≥ 55 fps average on a 2019 MacBook Air, 1440×900; zero per-frame allocations in `ReelView.update` and `TweenManager.update` (no `.map/.filter/spread` in hot paths) |
| Memory | Stable texture count over 300 spins; all tweens/listeners/tickers removed on `GameScreen.destroy()` |
| Startup | Interactive < 1.5 s local; no network calls except same-origin assets |
| Robustness | No unhandled promise rejections; `Assets` failure falls back to procedural background; corrupted localStorage resets to defaults |
| Code | `strict` TS, no `any` in `src/` (except one documented `eslint-disable` if unavoidable), no `!` non-null assertions in `view/`, files < 400 lines |
| A11y | keyboard-complete spin loop, live-region announcements, reduced motion, WCAG-AA contrast on text |
| Git | one commit per task, conventional commits, message body explains the why |

---

## 8. Testing strategy

| Level | What | Tool |
|---|---|---|
| Unit (pure) | RNG determinism/range, strip integrity, payline table, wild/scatter rules, payout arithmetic, caps, FS counters | Vitest |
| Unit (systems) | tween lifecycle/easing/repeat/kill, FSM transitions, scroll math, autoplay stop policy | Vitest |
| Statistical | RTP band over 200k seeded spins, hit frequency, trigger rate, base/feature split | Vitest (seeded → deterministic) |
| CLI | 2M-spin report with CI + volatility + max win | `scripts/simulate.ts` |
| Smoke (optional) | app boots, canvas present, no console errors, screenshot | Playwright |

Gate: `npm run check` = `typecheck && lint && test && build`. CI runs exactly that.

---

## 9. Acceptance — "demo done"

- [ ] `npm ci && npm run dev` opens the game; first spin works without console errors.
- [ ] 100 autoplay spins complete unattended; no drift in balance math vs. simulator expectations.
- [ ] Free spins can be triggered naturally **and** via debug; retrigger works; counter is correct.
- [ ] `npm run sim -- --spins 2000000` prints RTP in 94.0–96.5%, writes `public/reports/rtp-latest.json`.
- [ ] `npm run check` green; CI green; test count ≥ 55.
- [ ] Reload restores balance/bet/mute; `?seed=` reproduces the same sequence of outcomes.
- [ ] Resize from 1920×1080 to 390×844 keeps the board fully visible and playable.
- [ ] README + demo script + AI workflow doc committed; 5-minute demo rehearsed twice.

---

## 10. Risks & mitigations

| Risk | Mitigation |
|---|---|
| RTP misses target on first try | Tuning knobs table (§5.7); simulator is fast (2M spins < 10 s); commit report |
| Cheap model uses Pixi v7 API | `AGENTS.md` cheat sheet + `T01` smoke test that renders a sprite |
| Reel visuals snap at stop | The scroll formula in §6.3 is normative; unit-test `scroll.ts`; visual check in T08 |
| Art looks amateurish | Palette + geometry spec in T07; constrained "gem tile" style; no freehand bezier |
| Scope explosion before interview | `TASKS.md` cut list: M0–M2 is the demo, M3 is optional |
| Animation/state races | Outcome computed before animation; all transitions through FSM |
| localStorage schema drift | versioned key `sargassum:v1:session`, validate on load, reset on error |

---

## 11. Decisions (short ADRs)

| # | Decision | Why | Cost |
|---|---|---|---|
| 1 | Own tween engine, not GSAP | interview asks about tweening systems; zero deps; 200 LOC | must write/test it |
| 2 | Procedural Canvas2D art, not licensed assets | offline, zero licensing risk, art is diffuse to the demo's point | less "AAA" look |
| 3 | Spine concepts via a mini skeletal rig, not Spine runtime | Spine runtime licensing + no .skel assets; a bone/timeline rig demonstrates the same concepts | not file-compatible with Spine |
| 4 | 20 fixed lines, no ways-pays | standard, easy to verify, matches IGT-style expectations | less flashy math |
| 5 | Money in micro-credits | integer math, no float drift, sim and UI agree | one helper |
| 6 | Outcome-first then animate | real slot architecture, kills races, replayable seeds | slightly less "streaming" feel |
| 7 | No server | scope; RNG/wallet are interfaces ready to be swapped | must say this in interview |
| 8 | Vitest statistical test seeded | deterministic and fast, no flakes | one seed choice |

---

## 12. Glossary

- **RTP** — return to player, `total win / total bet` over the long run.
- **Hit frequency** — share of spins with any win.
- **Volatility** — spread of outcomes; here reported as std-dev of win/bet.
- **Reel strip** — physical sequence of symbols per reel; the window is 3 consecutive stops.
- **Payline** — fixed path of 5 row positions; pays left-to-right.
- **Wild / Scatter** — substitute symbol / anywhere-pays + feature trigger.
- **Micro-credit** — 1/10 000 credit, integer money unit.
- **Outcome-first** — resolve the full result before playing animation.
