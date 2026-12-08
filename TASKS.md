# TASKS.md — implementation plan

Read `SPEC.md` (rules, math, layout) and `AGENTS.md` (process) first.
One task per agent session / commit. Task files are self-contained.

## Index

| # | Task | Milestone | Est. | Depends on | Risk |
|---|---|---|---|---|---|
| [T01](tasks/T01-scaffold.md) | Scaffold: Vite + TS strict + Pixi boot + tooling + CI | M0 | 40 m | — | low |
| [T02](tasks/T02-core-rng-fsm.md) | Core: seeded RNG, FSM, storage, formatting | M0 | 50 m | T01 | low |
| [T03](tasks/T03-tween.md) | Tween engine + easings (own runtime) | M1 | 70 m | T01 | med |
| [T04](tasks/T04-math-evaluator.md) | Math: config, strips, paylines, evaluator | M1 | 90 m | T02 | med |
| [T05](tasks/T05-math-spin-rtp.md) | Math: `GameMath.spin`, simulator CLI, RTP tuning | M1 | 100 m | T04 | **high** |
| [T06](tasks/T06-session.md) | Session: balance, bet, free spins, autoplay policy, persistence | M1 | 80 m | T02, T05 | med |
| [T07](tasks/T07-art-textures.md) | Art: Canvas2D symbol tiles, background (Assets + fallback) | M2 | 80 m | T01 | med |
| [T08](tasks/T08-reels.md) | Reels: `scroll.ts` math, `ReelView`, `ReelSet`, highlights | M2 | 120 m | T03, T07 | **high** |
| [T09](tasks/T09-hud.md) | HUD: buttons, panels, paytable modal, a11y live region | M2 | 90 m | T07 | med |
| [T10](tasks/T10-game-screen.md) | GameScreen: FSM wiring, spin flow, win presentation, big win | M2 | 120 m | T06, T08, T09 | **high** |
| [T11](tasks/T11-mascot-rig.md) | Optional: Spine-like skeletal rig + timeline player (mascot) | M3 | 90 m | T03, T10 | med |
| [T12](tasks/T12-audio.md) | Optional: synthesized audio manager | M3 | 45 m | T10 | low |
| [T13](tasks/T13-perf-docs.md) | Optional: perf pass, smoke test, README, demo docs | M3 | 70 m | T10 | low |

Total core (T01–T10): **~14 h** of agent work. Optional (T11–T13): ~3.5 h.
Realistic wall clock with reviews/fixes: core 1.5–2 evenings.

## Dependency graph

```mermaid
graph TD
  T01 --> T02
  T01 --> T03
  T01 --> T07
  T02 --> T04
  T04 --> T05
  T05 --> T06
  T02 --> T06
  T03 --> T08
  T07 --> T08
  T07 --> T09
  T06 --> T10
  T08 --> T10
  T09 --> T10
  T03 --> T11
  T10 --> T11
  T10 --> T12
  T10 --> T13
```

Parallelizable: `{T02, T03, T07}` after T01; `{T08, T09}` after T07; T06 can start once T05 lands.

## Milestones

| Milestone | Contents | What you can show |
|---|---|---|
| **M0 Skeleton** | T01–T02 | repo, CI, `npm run check`, Pixi canvas rendering, tests |
| **M1 Math core** | T03–T06 | `npm run sim` with RTP report, 60+ tests, no rendering — pure engineering |
| **M2 Playable** | T07–T10 | full game loop, free spins, big win, demo-ready |
| **M3 Polish** | T11–T13 | mascot rig, sound, perf numbers, docs/smoke |

## Cut list (in this order) if time runs out

1. T11 mascot rig, T12 audio → mention as "designed, not built" with interfaces ready.
2. Autoplay confirm popover → keep 3 fixed buttons.
3. Paytable page 2 (rules) → merge rules text into page 1.
4. Big win tiers Mega/Epic → keep one tier.
5. Anticipation on last reel.
6. Playwright smoke (T13) → manual check list.

Never cut: RTP simulator, evaluator tests, seeded RNG, FSM, reel scroll math. Those are the interview.

## Time-boxed plan (interview tomorrow)

| Slot | Work | Outcome |
|---|---|---|
| Evening A (3 h) | T01 → T02 → T03 | tooling green, tween tested |
| Evening A late (2 h) | T04 → T05 | `npm run sim` prints RTP, math is done |
| Morning (3 h) | T06 → T07 → T08 | reels visibly spin and win |
| Morning late (2.5 h) | T09 → T10 | playable demo |
| Final hour | T13 (README + demo script) | rehearsed 5-min demo |
| If ahead | T11 → T12 | wow factor |

Guardrail: **stop adding features 2 hours before the interview.** Rehearse instead. A smaller app you can explain beats a bigger app you cannot debug live.

## Agent prompt template (paste per task)

```
You are implementing one task in this repo.

Read, in order: AGENTS.md, SPEC.md (sections named in the task), tasks/<TASK>.md.
Implement ONLY that task. Do not touch other files.

Process:
1. Restate the task and list files you will create/modify.
2. Write the tests listed in the task; run them (expect failure).
3. Implement until tests pass.
4. Run `npm run check`; fix all failures.
5. Report: changed files, test counts, gate output, deviations, questions.

Constraints: strict TS, no new deps, no Math.random, integer money,
no pixi.js imports in src/core or src/game/math.
```

For cheap models, add: `Quote the task's "Interfaces" block verbatim into the code before implementing.` This measurably reduces signature drift.

## Review checklist (you, after each task)

- [ ] Does the diff stay inside the task's file list?
- [ ] Do the tests actually assert behavior (not just "does not throw")?
- [ ] Any `any`, `!`, `@ts-ignore`, `Math.random`, float money?
- [ ] Public API identical to the task spec?
- [ ] Commit message conventional and scoped?
- [ ] Would I be comfortable explaining this file line-by-line to an interviewer?
