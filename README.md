# Sargassum Fortune

A slot-style web game demo built with **PixiJS 8 + TypeScript**, designed as an interview artifact:
pure casino math (reel strips, paylines, RTP simulation), a layered architecture, an own tween engine,
a Spine-like skeletal rig, and a spec-first AI-assisted workflow.

> Status: **specification complete, implementation not started.** See `TASKS.md` for the build plan.

## What is here

| File | What it is |
|---|---|
| [`SPEC.md`](SPEC.md) | product + architecture + math + presentation spec (single source of truth) |
| [`TASKS.md`](TASKS.md) | task index, dependency graph, milestones, time budget, cut list |
| [`tasks/`](tasks) | 13 self-contained implementation tasks (goal, interfaces, tests, acceptance) |
| [`AGENTS.md`](AGENTS.md) | rules for AI coding agents: gates, conventions, PixiJS v8 cheat sheet |
| [`docs/ai-workflow.md`](docs/ai-workflow.md) | how the app is built with cheap models without losing control |
| [`docs/interview-demo.md`](docs/interview-demo.md) | 5-minute demo script, whiteboard answers, likely Q&A |

## Planned commands

```bash
npm ci
npm run dev        # play
npm run sim        # Monte-Carlo RTP report
npm run check      # typecheck + lint + tests + build
```

## Scope

Demo only: 5x3 reels, 20 paylines, wild/scatter, free spins, big win, turbo, autoplay, seeded replay.
No real money, no server RNG, no certification, no licensed art/Spine assets.
