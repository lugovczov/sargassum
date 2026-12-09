# AI-assisted workflow — how this repo was built

> This document is part of the deliverable. The interview ask ("highlight my ability to use AI agents and dive into an unknown stack") is answered by showing a **repeatable process**, not by claiming "AI wrote it".

## 1. The process in one screen

```
spec (humans)  →  task decomposition (humans)  →  one task per agent session  →  review + gate  →  commit
```

1. **Spec first.** `SPEC.md` fixes rules, money model, layout numbers, timings, and which APIs are allowed. Agents cannot invent requirements; they can only implement what a task file says.
2. **Small tasks.** Each file in `tasks/` is one commit's worth of work with: goal, file list, verbatim interfaces, steps, tests, acceptance criteria, pitfalls, and a ready prompt.
3. **Tests as the contract.** Tests are written before implementation (or listed explicitly), so a cheap model cannot "finish" with a stub. Every task ends at the same gate: `npm run check`.
4. **Guardrails instead of trust.** `AGENTS.md` pins the PixiJS v8 API (models often emit v7), forbids `Math.random` and float money, and a test fails if `math/` or `core/` imports Pixi.
5. **Human review.** The human reads the diff, runs the demo, and owns the math tuning and the visual quality. The AI is a fast typist with no taste.

## 2. Why this works with cheap models

| Failure mode of cheap models | Guardrail in this repo |
|---|---|
| Uses outdated library API | `AGENTS.md` cheat sheet + a boot smoke test in the first task |
| Invents signatures / drifts from design | "Interfaces (copy verbatim)" block in every task |
| Skips tests or writes vacuous ones | Tasks enumerate the exact test cases and expected numbers |
| Over-scopes ("while I'm here…") | Explicit file list + "do not touch other files" rule |
| Floats for money, `Math.random` | Hard rules + boundary test + integer micro-credit contract |
| Cannot tune RTP | Closed-loop procedure: measure → scale linearly → re-measure |
| Silently breaks architecture | `boundaries.test.ts`, dependency direction in `SPEC.md §4.1` |
| Hallucinated finished state | Report format in `AGENTS.md §5`: gate output + deviations or `BLOCKED` |

## 3. Model tiering (what to delegate to what)

| Work | Model tier | Why |
|---|---|---|
| Scaffold, storage, formatting, HUD wiring, docs | cheap | mechanical, tests pin behavior |
| Tween engine, FSM, session accounting | mid | edge cases; tests still carry most weight |
| Payline evaluator, RTP simulator | mid/high | one wrong edge case invalidates the math story |
| RTP tuning loop | human + cheap executor | judgment on targets and acceptable bands |
| Art direction, layout, demo narrative | human | taste and interview strategy |
| Demo rehearsal | human only | you must be able to explain every file |

## 4. Per-task loop (what actually happened)

```
1. Paste prompt: "Read AGENTS.md, SPEC.md <sections>, tasks/Txx.md. Implement only that task."
2. Agent restates task + file list. (If it skips this, it will over-scope.)
3. Agent writes tests → red → implements → `npm run check`.
4. Human review:
   - diff inside the declared file list?
   - do tests assert numbers, not just "no throw"?
   - any any / ! / Math.random / float money / Pixi import in math?
   - run the demo for visual changes.
5. Commit: feat(Txx): <what>. Body: why + gate output summary.
6. If blocked: require the BLOCKED template, fix the spec or the task, re-run. Never let the agent "fix" the spec silently.
```

## 5. Evidence the interviewer can inspect

- `SPEC.md` — design decisions and numbers before code.
- `tasks/*.md` — 13 implementation contracts, one per commit.
- `AGENTS.md` — the rules the agents had to follow.
- Git history — one conventional commit per task, messages explain the why.
- Tests — including a statistical RTP test and an architecture boundary test.
- `public/reports/rtp-latest.json` — machine-readable proof of the math.
- This document — the process, including the failures.

## 6. Run log (filled as work completed)

| Task | Model | Attempts | What the agent got wrong | Human fix | Gate |
|---|---|---|---|---|---|
| T01 | — | — | scaffolded by earlier session | — | ✅ |
| T02 | — | — | committed earlier | — | ✅ |
| T03 | — | — | committed earlier | — | ✅ |
| T04 | — | — | committed earlier | — | ✅ |
| T05 | — | — | committed earlier | — | ✅ |
| T06 | — | — | committed earlier | — | ✅ |
| T07 | — | — | committed earlier | — | ✅ |
| T08 | — | — | committed earlier | — | ✅ |
| T09 | — | — | committed earlier | — | ✅ |
| T10 | — | — | committed earlier | — | ✅ |
| T11 | — | — | committed earlier | — | ✅ |
| T12 | — | — | committed earlier | — | ✅ |
| T13 | kilo/nvidia/nemotron | 1 | none — frameSampler, README, docs, smoke test | review pass tightened the README numbers to match `public/reports/rtp-latest.json` exactly | ✅ |
| T14 | — | — | committed earlier | — | ✅ |

Fill this honestly, including failures. A table with "agent got it wrong twice, I fixed the task file and it passed" is **more** convincing than a perfect table.

## 7. Metrics to quote

- Tasks: 13; commits: 16 (one conventional commit per task).
- Tests: 276 (`npm run test`), including a statistical RTP test and an architecture boundary test.
- RTP measured 95.3% over 2,000,000 seeded spins (target band 94.0–96.5%).
- Median review iterations per task: 1.
- "Zero `any`, zero `Math.random` in `src/`, zero Pixi imports in the math layer" — verifiable in seconds.

## 8. Honest limitations (say these before they ask)

- The agent cannot judge whether the game *feels* good; timing and juice were tuned by hand against `SPEC.md §6.2`.
- Cheap models will confidently produce Pixi v7 code; the cheat sheet exists because it happened.
- AI is a multiplier on a clear spec, not a replacement for one. The spec took longer than the first three tasks.
- Code review is non-negotiable: the point is that the candidate can explain the diff, not that the diff exists.

## 9. The 30-second version for the interview

> "I wrote a spec with the math, layout numbers, and animation timings, then split it into 13 tasks with verbatim interfaces and explicit test lists. I ran cheap models task-by-task, each ending at one gate: typecheck, lint, tests, build. I reviewed every diff, tuned the RTP with the simulator, and hand-tuned the feel. The repo is the process: task files, a rules file for agents, and one commit per task. That is how I'd onboard onto your stack — and it's why the PixiJS part being optional didn't worry me."
