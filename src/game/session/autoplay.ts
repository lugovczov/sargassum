// src/game/session/autoplay.ts
// Policy for autoplay runs: decides when to stop after each spin. Owns no timers,
// no UI and no game state. The GameScreen feeds each spin result in and stops when
// afterSpin returns a non-null reason.

import { BIG_WIN_MULTIPLE } from './GameSession';

export const AUTOPLAY_COUNTS = [25, 50, 100] as const;
export type AutoplayStopReason =
  | 'completed'
  | 'feature'
  | 'big-win'
  | 'insufficient-funds'
  | 'user'
  | 'hidden';

export interface AfterSpinInput {
  readonly winMicro: number;
  readonly betMicro: number;
  readonly featureTriggered: boolean;
  readonly balanceMicro: number;
  readonly hidden: boolean;
}

/**
 * Runs N spins; decides when to stop. `afterSpin` always decrements remaining first,
 * then applies the stop-precedence order: hidden > feature > big-win >
 * insufficient-funds > completed. After a stop, further calls return the stored
 * reason and do not change counters.
 */
export class AutoplayController {
  private readonly total_: number;
  private remaining_: number;
  private stopped: AutoplayStopReason | null = null;

  constructor(total: number) {
    if (!Number.isInteger(total) || total < 1) {
      throw new RangeError('autoplay total must be an integer >= 1');
    }
    this.total_ = total;
    this.remaining_ = total;
  }

  get total(): number {
    return this.total_;
  }

  get remaining(): number {
    return this.remaining_;
  }

  /** True while the run has not stopped and spins remain. */
  get active(): boolean {
    return this.stopped === null && this.remaining_ > 0;
  }

  get stopReason(): AutoplayStopReason | null {
    return this.stopped;
  }

  /** Call after every autoplay spin; returns a stop reason when the run ended. */
  afterSpin(input: AfterSpinInput): AutoplayStopReason | null {
    if (this.stopped !== null) {
      return this.stopped;
    }

    this.remaining_ -= 1;

    if (input.hidden) {
      return (this.stopped = 'hidden');
    }
    if (input.featureTriggered) {
      return (this.stopped = 'feature');
    }
    if (input.winMicro >= BIG_WIN_MULTIPLE * input.betMicro) {
      return (this.stopped = 'big-win');
    }
    if (input.balanceMicro < input.betMicro) {
      return (this.stopped = 'insufficient-funds');
    }
    if (this.remaining_ === 0) {
      return (this.stopped = 'completed');
    }
    return null;
  }

  /** Manual stop (button, Esc, teardown). Idempotent; the first reason wins. */
  stop(reason: AutoplayStopReason): void {
    if (this.stopped === null) {
      this.stopped = reason;
    }
  }
}
