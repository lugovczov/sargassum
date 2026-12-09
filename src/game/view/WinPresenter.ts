// src/game/view/WinPresenter.ts
// Win presentation: dim non-winning symbols, cycle the winning line highlights
// (at most four at a time), then roll the win counter up. Driven by the shared
// TweenManager, so the game ticker advances the animation; resolves when done
// or when cancel() is called (teardown / skip).
import { Ease } from '../../core/easing';
import { Tween, TweenManager } from '../../core/tween';
import type { SpinOutcome } from '../math/GameMath';
import type { Position } from '../math/types';
import type { ReelSet } from './ReelSet';
import type { Hud } from './hud/Hud';
import { presentationTiming } from './presentationTiming';

/** At most this many line highlights are cycled; the rest are shown at once. */
const MAX_CYCLE_LINES = 4;

/**
 * Win presentation: dims non-winning symbols, cycles the winning line highlights,
 * then rolls the win counter up. Driven by the shared TweenManager; resolves
 * when done or when cancel() is called.
 */
export class WinPresenter {
  private readonly reels: ReelSet;
  private readonly hud: Hud;
  private readonly tweens: TweenManager;
  private cancelled = false;
  /** Resolves the in-flight `present()` awaits when cancel() is called. */
  private cancelTrigger: (() => void) | null = null;
  private readonly activeTweens: Tween<object>[] = [];

  constructor(deps: { readonly reels: ReelSet; readonly hud: Hud; readonly tweens: TweenManager }) {
    this.reels = deps.reels;
    this.hud = deps.hud;
    this.tweens = deps.tweens;
  }

  /**
   * Dims, cycles winning lines, rolls up the total. Resolves when done or
   * cancelled.
   */
  present(outcome: SpinOutcome, options: { turbo: boolean; reducedMotion: boolean }): Promise<void> {
    this.cancelled = false;
    let cancelResolve: (() => void) | null = null;
    const cancelSignal = new Promise<void>((resolve) => {
      cancelResolve = resolve;
    });
    this.cancelTrigger = cancelResolve;

    const timing = presentationTiming(options.turbo, options.reducedMotion);
    const winPositions: Position[] = [];
    for (const line of outcome.lineWins) {
      winPositions.push(...line.positions);
    }
    if (outcome.scatter !== null) {
      winPositions.push(...outcome.scatter.positions);
    }
    // Dim everything except the winning positions (single pass).
    this.reels.dimExcept(winPositions.length > 0 ? winPositions : null);

    const run = async (): Promise<void> => {
      try {
        const lines = outcome.lineWins.slice(0, MAX_CYCLE_LINES);
        for (const line of lines) {
          if (this.cancelled) {
            break;
          }
          await Promise.race([this.cycleLine(line, timing.lineCycleMs), cancelSignal]);
          if (this.cancelled) {
            break;
          }
        }
        if (!this.cancelled) {
          this.reels.highlight(null);
          this.reels.dimExcept(null);
          // Leave drawn paylines visible after settling (cleared on next spin)
          // so the player can see exactly which symbols matched.
          this.reels.showWinLines(outcome.lineWins.map((l) => l.positions), outcome.lineWins.map((l) => l.lineIndex));
          if (outcome.totalWinMicro > 0) {
            if (timing.balanceRollMs > 0) {
              this.hud.setWin(0);
              await Promise.race([this.rollWin(outcome.totalWinMicro, timing.balanceRollMs), cancelSignal]);
            } else {
              this.hud.setWin(outcome.totalWinMicro);
            }
          }
        }
      } finally {
        if (this.cancelled) {
          this.reels.highlight(null);
          this.reels.dimExcept(null);
        }
        this.cancelTrigger = null;
      }
    };
    return run();
  }

  /** Resolves pending waits, clears highlights, restores dim. */
  cancel(): void {    this.cancelled = true;
    this.cancelTrigger?.();
    this.cancelTrigger = null;
    for (const tween of this.activeTweens) {
      tween.kill();
    }
    this.activeTweens.length = 0;
    this.reels.highlight(null);
    this.reels.dimExcept(null);
    this.reels.clearWinLines();
  }

  destroy(): void {
    this.cancel();
  }

  private cycleLine(line: { readonly positions: readonly Position[] }, durationMs: number): Promise<void> {
    if (durationMs <= 0) {
      // Reduced motion: flash the line; final show-all redraws every line.
      this.reels.highlight(line.positions);
      this.reels.showWinLines([line.positions]);
      this.reels.highlight(null);
      this.reels.clearWinLines();
      return Promise.resolve();
    }
    this.reels.highlight(line.positions);
    this.reels.showWinLines([line.positions]);
    return new Promise<void>((resolve) => {
      const tween = this.tweens.add(
        new Tween({ t: 0 }, { t: 1 }, {
          durationMs,
          onComplete: () => {
            this.reels.highlight(null);
            this.reels.clearWinLines();
            resolve();
          },
        })
      );
      this.activeTweens.push(tween);
    });
  }

  private rollWin(toMicro: number, durationMs: number): Promise<void> {
    const proxy = { v: 0 };
    return new Promise<void>((resolve) => {
      const tween = this.tweens.add(
        new Tween(proxy, { v: toMicro }, {
          durationMs,
          easing: Ease.quadOut,
          onUpdate: () => this.hud.setWin(Math.round(proxy.v)),
          onComplete: () => {
            this.hud.setWin(toMicro);
            resolve();
          },
        })
      );
      this.activeTweens.push(tween);
    });
  }
}
