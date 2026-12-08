# Interview demo — 5-minute script, talking points, Q&A

> Goal: in five minutes prove three things — you understand casino math, you can structure a Pixi game, and you can drive AI agents without losing control of the code.

---

## 0. Pre-interview checklist (do this an hour before)

- [ ] `npm ci && npm run check` on the laptop, on battery, with Wi-Fi off (demo must be offline).
- [ ] `npm run build && npm run preview` running at `http://localhost:4173`.
- [ ] Open tabs: the game, `public/reports/rtp-latest.json`, the repo tree (`SPEC.md`, `tasks/`, `src/game/math`).
- [ ] A known-good seed: test `/?seed=demo-1&debug=1` and note whether it shows a feature within ~5 spins; if not, pick another seed and write it on a sticky note.
- [ ] Close Slack/mail/notifications. Full screen the browser.
- [ ] `docs/screenshot.png` exists as a fallback if the demo dies.
- [ ] Read `SPEC.md §5.5` and §6.3 once — those are the two whiteboard questions.

---

## 1. Script (timings are targets, not rules)

### 0:00–0:25 — Hook

> "This is a slot-style game in PixiJS 8 and TypeScript. The interesting part isn't the visuals — it's that the math core is pure, simulated, and reproducible, and that the presentation can't corrupt game state. I built it spec-first with AI agents, and I can walk through either layer."

Show the game idle. Point at the debug badge: seed, spin index, RTP.

### 0:25–1:10 — Spin, win, and the state machine

- Press **SPIN**. Talk while the reels run: "Outcome is computed before a single pixel moves — like a server-authoritative slot. Reels only replay a known result, so there are no animation/state races."
- On the win: "Win lines are evaluated left-to-right with wild substitution; the highlight cycle is driven by the same `LineWin` objects the math produced."
- Show **turbo** and **autoplay 25** briefly: "Autoplay is a policy object, not a pile of timers — it stops on feature, big win, or insufficient funds."

### 1:10–1:45 — Paytable and rules

- Open **INFO** (or `I`). "Pays are generated from the same config the evaluator uses — no duplicated numbers, so the paytable can't lie."
- Point at the 20-line diagram and the wild/scatter rules. Close with `Esc`.

### 1:45–2:40 — Free spins (debug force)

- Open debug (`D`), press **force feature**, then spin.
- Let the intro play: "10 free spins, 2× multiplier, retrigger +5 capped at 50 remaining. The FSM has an explicit `featureIntro → spinning` edge, so the feature can't be entered mid-resolve."
- During free spins: "Bet is locked, debits stop, wins accumulate; the session owns the counters, the UI only reads them."

### 2:40–3:30 — The math proof

- Run `npm run sim -- --spins 2000000` (or show the committed report to save time). Quote real numbers:

```
RTP <measured>%   hit frequency <measured>%
base RTP <measured>% + feature RTP <measured>%
volatility <measured>   max win <measured>x   feature 1 in <measured>
```

- Then: "The evaluator is pure, the RNG is seeded per spin — `(seed, spinIndex)` reproduces any outcome exactly. `?seed=demo-1` replays this session. The statistical test in CI runs 200k spins and fails if RTP leaves the band."
- One line on honesty: "Production needs server-side RNG, GLI-19/BMM certification, and jurisdiction rules; I stubbed the seams: RNG source and wallet are injectable."

### 3:30–4:30 — Architecture and animation systems

- Show the tree: `core/`, `game/math/`, `game/session/`, `game/view/`, `app/`.
- "Dependency arrows only point down. A test fails the build if `math/` or `core/` imports Pixi."
- "Two systems I wrote rather than installed: the tween engine — delay/repeat/yoyo/kill, delta clamped per frame — and a Spine-like rig: nested bone containers plus keyframed timeline tracks. Spine's runtime is licensed and the assets are proprietary, so I implemented the model to show I understand it; swapping in the real runtime is an asset-pipeline change, not an architecture change."
- Show `src/core/tween.ts` and `src/core/timeline.ts` for 10 seconds each — enough to prove they exist and are small.

### 4:30–5:00 — AI workflow and close

> "Thirteen task files, one commit each, verbatim interfaces and test lists, one gate: typecheck, lint, tests, build. Cheap models do the typing; I own the spec, the review, the math tuning, and the feel. The failures are documented too — for example, cheap models kept emitting Pixi v7 API until I pinned a cheat sheet. That's the workflow I'd use on your codebase: spec, small tasks, tests as the contract, human review."

Then stop talking and ask a question (see §4).

---

## 2. Whiteboard answers (be ready to derive, not recite)

**Payline evaluation**

```
for col 0..4: if symbol is SCATTER → stop
              if symbol is WILD  → continue (substitute)
              else base = first non-wild; stop on mismatch
count consecutive columns from reel 1; pay base[count]
all-wild run pays the WILD table; scatter never substitutes.
```

**Why line and scatter pays are linear in RTP**

`RTP = Σ P(win) × payout`. Scaling every payout by `k` scales RTP by `k` and leaves probabilities (and hit frequency) unchanged. That is the tuning method: measure, `k = 0.95 / measured`, scale the paytable, re-measure over 2M spins.

**Reel scroll**

The window start `p` decreases while content moves down; at progress 1, `p = endStop`, so the visible window is `strip[endStop..endStop+2]`, identical to the math grid. That identity is the anti-snap guarantee.

**FSM**

`idle → spinning → {resolving, featureIntro, idle}`, `resolving → {featureIntro, bigWin, idle}`, `bigWin → idle`. Illegal transitions return false and log; nothing sets state directly.

**Money**

Integer micro-credits (`1 credit = 10 000`). Floats are for display only. `payMul100` keeps decimal multipliers integral.

---

## 3. Likely questions, short answers

| Question | Answer spine |
|---|---|
| Why PixiJS and not DOM/Canvas/Phaser? | WebGL batching for many sprites, masks, filters; v8 has a clean scene graph and async init; Phaser is a full framework and would hide the parts I want to show. |
| WebGL vs WebGPU in v8? | v8 supports both; WebGPU is still maturing across browsers, so `preference: 'webgl'` for a reliable demo. |
| Why 20 fixed lines, not ways-pays? | Standard IGT-style math, easy to explain and verify; ways-pays changes cost model and paytable design, not architecture. |
| Why reel strips instead of weighted random symbols? | Authentic: symbol frequency comes from physical strip composition, which is what the math model and the visuals share. |
| How do you know RTP is right? | Monte-Carlo over 2M spins, seeded so CI is deterministic; report includes RTP, CI, hit frequency, volatility, feature share, max win. |
| What is volatility here and why does it matter? | Std-dev of win/bet; it drives session length and player experience. Reported, not guessed. |
| How would you add Spine? | Replace the mini rig with `@esotericsoftware/spine-pixi-v8`, load `.skel`/`.atlas` via Assets, map animation names to FSM states; bone/timeline concepts are already in `core/timeline.ts`. |
| Why not GSAP? | License/size/control; I needed exact kill/repeat/yoyo semantics and delta clamping, and it's 200 lines I can explain. |
| Pixi performance pitfalls? | Draw calls/batching (shared texture source), text re-render cost (diff strings), masks/filters forcing render passes, per-frame allocations, texture leaks, big `Graphics` re-triangulation. |
| How do you prevent animation/state races? | Outcome first; one FSM; every `await` guarded by `disposed`; autoplay is a policy, not timers; teardown kills tweens and listeners. |
| Testing strategy? | Pure math unit tests with exact micro values, statistical RTP test, tween/FSM/scroll unit tests, architecture boundary test, optional Playwright smoke. |
| Localization/RTL? | All strings would move to a catalog; canvas text supports RTL via `Text` direction; layout is anchor-based, so mirrored layout is a container transform. Not in the demo scope. |
| Resume mid-feature? | Deliberately not persisted — you can't safely resume a feature without server state; we persist balance/bet only. |
| Server-authoritative design? | Outcome computed server-side, client replays; RNG/wallet are interfaces here; seeds are per-spin for auditability. |
| Scale to 100 games? | Shared engine packages: `core/` + `math/` as libraries, per-game config + view; asset pipeline and CI per game. |
| Code review culture? | Small task-sized commits, tests as contracts, review checklist (diff scope, test quality, money/randomness rules). |
| AI ethics/limits? | AI drafts, human owns design, math, review, and the demo narrative; documented failures; no generated art/audio licensing issues. |
| Why IGT / why casino? | High engineering bar (math correctness, certification, long-lived titles), real-time graphics, and measurable player impact; I like domains where "almost correct" is not acceptable. |

---

## 4. Questions to ask them (pick two)

- What does the client stack look like today — Pixi version, Spine runtime, tween library, server RNG?
- How does a game get from prototype to certification — who owns the math model and the par sheet?
- How is code reviewed across game teams, and what does onboarding a new title look like?
- Where does the team feel the most pain: tooling, performance on low-end devices, or math iteration speed?
- What would a strong first 90 days look like for this role?

---

## 5. If the demo breaks live

1. Keep talking; do not debug silently.
2. Reload with the known-good seed (`/?seed=demo-1&debug=1`).
3. If rendering is broken, open `public/reports/rtp-latest.json` and the test output — the math story stands without the canvas.
4. If the laptop dies, use `docs/screenshot.png` and the GitHub repo pages.
5. Never claim something works that you have not run in the last hour.

---

## 6. Numbers to memorize (fill from the final report)

| Metric | Value |
|---|---|
| RTP (2M spins) | `<measured>` |
| Hit frequency | `<measured>` |
| Base / feature RTP split | `<measured>` / `<measured>` |
| Volatility (std-dev win/bet) | `<measured>` |
| Max win observed | `<measured>` × bet |
| Feature trigger | 1 in `<measured>` |
| Tests / commits | `<measured>` / `<measured>` |
| Perf (avg / p95 frame) | `<measured>` / `<measured>` ms |

Update this table after T13 and re-read it the morning of the interview.
