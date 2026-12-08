# T14 — Run app, open in browser, show fully workable app

**Milestone:** M2 · **Est:** 60 min · **Depends on:** T01–T11 · **Risk:** med (runtime bugs only surface in the browser)

## Goal

Start `npm run dev`, open the game in a browser, and verify it is fully workable end-to-end: first spin works without console errors, wins highlight and credit, free spins trigger and retrigger, big-win overlay shows and skips, autoplay runs unattended, keyboard works, resize keeps the board playable, `?seed=` reproduces outcomes, and `npm run sim` certifies RTP. If errors or bugs appear, fix them gradually and re-verify, until `npm run check` is green and the app is demo-ready.

## Read first

`SPEC.md` §4.3 (runtime flow), §4.4 (states), §5.6 (spin outcome), §6 (presentation), §7 (NFRs), §9 (acceptance); `AGENTS.md` §2 (commands), §4 (done); `TASKS.md` cut list (T12/T13 optional, already cut).

## Files to touch

Only files discovered to be buggy during browser verification. Expected: none, or small fixes in `src/main.ts`, `src/game/GameScreen.ts`, `src/game/view/Hud.ts`, `src/app/urlOptions.ts`. No new features; no new dependencies.

## Acceptance (from SPEC §9)

- [ ] `npm ci && npm run dev` opens the game; first spin works without console errors.
- [ ] 100 autoplay spins complete unattended; no balance drift vs. simulator expectations.
- [ ] Free spins trigger naturally and via debug; retrigger works; counter correct.
- [ ] `npm run sim -- --spins 2000000` prints RTP in 94.0–96.5%, writes `public/reports/rtp-latest.json`.
- [ ] `npm run check` green; test count ≥ 55 (currently 263).
- [ ] Reload restores balance/bet/mute; `?seed=` reproduces the same sequence.
- [ ] Resize 1920×1080 → 390×844 keeps the board fully visible and playable.

## Steps

1. Run `npm run check`; fix any gate failure before opening the browser.
2. Run `npm run sim -- --spins 2000000`; confirm RTP band and committed report.
3. Start `npm run dev`, open `http://localhost:5173/` (and `/?seed=demo&debug=1`).
4. Manual browser pass:
   - page loads, canvas present, no console errors on first spin;
   - spin → reels animate → win highlight → balance credits;
   - free spins via debug panel → run automatically → retrigger → counter correct → summary;
   - win ≥ 20× bet → big-win overlay → tap/skip → idle;
   - autoplay 25 → runs unattended → stops on feature / big win / low balance;
   - keyboard: Space spin, T turbo, A autoplay, Esc close, D debug;
   - resize window → board stays letterboxed and playable;
   - reload → balance/bet/mute restored; `?seed=` reproduces outcomes.
5. For every console error or visual bug: fix the source, re-run `npm run check`, re-verify in browser. Repeat until clean.
6. Commit: `feat(T14): run app in browser, verify workable demo, fix runtime bugs`.

## Constraints

- Do not add features; only fix bugs found during verification.
- Keep `npm run check` green after every fix.
- One commit; conventional commit subject ≤ 72 chars; body = why, not what.
- No `Math.random`, no floats for money, no Pixi import in `math/` or `core/`.

## Agent prompt

```
Run npm run check (must be green). Run npm run sim -- --spins 2000000.
Start npm run dev and verify the app boots in a browser: first spin, win, free spins via debug, big win, autoplay 25, keyboard, resize, ?seed= reproducibility, localStorage restore.
For every console error or bug: fix source, re-run npm run check, re-verify. Repeat until clean.
Commit feat(T14): ... and paste the check output + manual test log.
```