# Sargassum Fortune

Sargassum Fortune — a slot-style PixiJS 8 game with a certifiable math core.

Pure casino math (reel strips, 20 paylines, wild/substitution, scatter, free spins, big win), a layered architecture, an own tween engine, a Spine-like skeletal rig, and a spec-first AI-assisted workflow. Built as an IGT interview artifact — offline, deterministic, and fully simulated.

## TL;DR for interviewers

- Pure math core with zero Pixi imports — reel strips, payline evaluator, and RTP verified by a 2,000,000-spin Monte-Carlo simulator (`public/reports/rtp-latest.json`).
- Layered architecture: `app/` → `game/view/` → `game/session/` → `game/math/` → `core/`; the view can never corrupt game state.
- Own animation systems: a dependency-free tween engine (delay/repeat/yoyo/kill, delta-clamped) and a Spine-concept skeletal rig (nested bones, keyframed timeline tracks).
- Outcome-first, then animate: the full spin result is resolved before a single pixel moves, killing animation/state races.
- AI-assisted workflow: spec-first task decomposition, tests as the contract, one conventional commit per task, human review at every gate.

## Quick start

Prereqs: Node 22+, npm 10+.

```bash
npm ci              # install dependencies
npm run dev         # play at http://localhost:5173
npm run sim         # Monte-Carlo RTP report (writes public/reports/rtp-latest.json)
npm run check       # typecheck + lint + tests + build (the CI gate)
npm run test:e2e    # optional Playwright smoke test (non-blocking in CI)
```

## Controls

| Action | Mouse | Keyboard |
|---|---|---|
| Spin | SPIN button | `Space` |
| Toggle turbo | Turbo button | `T` |
| Autoplay 25/50/100 | Autoplay buttons | `A` (cycles) |
| Open paytable | INFO button | `I` |
| Close overlay / stop autoplay | close or `Esc` | `Esc` |
| Toggle mute | sound button | — |
| Debug panel | debug button | `D` (only `?debug=1`) |

## Architecture

```mermaid
graph TD
  app[app/ composition root] --> view[game/view/ Pixi, animation, HUD]
  view --> session[game/session/ balance, bet, free spins, autoplay]
  session --> math[game/math/ RNG, strips, evaluator, payouts]
  math --> core[core/ tween, FSM, RNG, storage, format]
```

Dependency arrows only point down. A test fails the build if `game/math/` or `core/` imports `pixi.js`. The view never computes money — it renders a `SpinOutcome` and calls `GameSession`.

**Outcome first, then animate.** `session.spin()` resolves the full result (stops, grid, line wins, scatter, free spins) instantly; animation only replays a known outcome. This is how server-authoritative slots work and removes animation/state races.

## Math

5×3 reels, 20 fixed paylines, 9 symbols + wild + scatter. Pays left-to-right from reel 1; wild substitutes everywhere except scatter; scatter breaks a line and pays anywhere (3+ triggers free spins).

Measured over 2,000,000 seeded spins (`public/reports/rtp-latest.json`, bet 1 coin):

| Metric | Measured | Target |
|---|---|---|
| RTP | 95.3% | 94.0–96.5% |
| Hit frequency (win > 0) | 33.4% | 24–32% |
| Base RTP | 91.2% | ~84–87% |
| Feature RTP | 4.1% | ~8–11% |
| Volatility (std-dev win/bet) | 2.34 | — |
| Max win observed | 117.6× bet | ≤ 5000× cap |
| Feature trigger | 1 in ~457 spins | 1 in 150–260 |

Money is integer micro-credits (`1 credit = 10 000`); floats exist only at the UI edge for display. The tuning method is linear: scale the paytable uniformly (`k = target / measured`) and re-verify over 2M spins — RTP scales linearly with payouts.

Honesty note: this is a portfolio demo, not real money. A production slot needs server-side RNG, GLI-19/BMM certification, and jurisdiction rules; the RNG source and wallet are injectable interfaces here, ready to be swapped.

## Animation systems

**Tween engine** (`src/core/tween.ts`, ~240 lines): no GSAP, no timers. Any object with numeric properties is mutated by `deltaMs` from the ticker. Semantics: delay, repeat (incl. infinite), yoyo, kill, onUpdate/onRepeat/onComplete, delta clamped to [0, 100] ms per frame so a frozen tab can't spiral.

**Skeletal rig** (`src/game/view/MascotRig.ts` + `src/core/timeline.ts`): nested Pixi `Container` bones (jellyfish bell, eyes, tentacle chains), moods idle/anticipate/celebrate, a pure keyframe sampler and playhead with clamp/loop semantics. Spine's runtime is licensed and no `.skel` assets exist for this demo, so the rig demonstrates the same bone/timeline concepts and can be swapped for the real runtime behind the same abstraction.

## Testing

| Level | What |
|---|---|
| Unit (pure) | RNG determinism/range, strip integrity, payline table, wild/scatter rules, payout arithmetic, caps, free-spin counters |
| Unit (systems) | tween lifecycle/easing/repeat/kill, FSM transitions, scroll math, autoplay stop policy |
| Statistical | RTP band over 200,000 seeded spins, hit frequency, trigger rate, base/feature split — deterministic, no flakes |
| CLI | 2,000,000-spin report with confidence interval, volatility, max win |

Tests: **276**, one gate (`npm run check`) = typecheck + lint + tests + build. Any spin is reproducible from `(seed, spinIndex)` via `?seed=`.

## Performance

- Single ticker; `TweenManager.update` and `GameScreen.update` are the only per-frame entry points.
- Sprite pool allocated once; no per-frame allocations in `ReelView.update` or `TweenManager.update` (no `.map`/`.filter`/spread in hot paths).
- `renderer.prepare.upload(screen)` once after init (no first-spin texture hitch).
- Background cached as a static texture after the first frame.
- Target (SPEC §7): avg < 12 ms, p95 < 20 ms per frame at 1440×900; verified via the in-game debug panel's `FrameSampler` (avg/p95 once per second) and a 300-spin autoplay soak confirming constant texture count.

## AI workflow

Spec → task decomposition → one task per agent session → tests as contract → review + gate → commit. Thirteen task files (`tasks/`), one commit each, verbatim interfaces and test lists, human review of every diff. See `docs/ai-workflow.md` for the full run log, metrics, and honest limitations.

## Not in scope

Real money, wallets, server-authoritative RNG, certification (GLI-19/BMM), licensed art/audio/Spine assets, localization, analytics, back office, bonus buy, jackpots, tournaments, multiplayer. Art is generated procedurally at runtime; audio is synthesized.

## License / disclaimer

Portfolio demo. No real-money gambling. Not a certified RNG.
