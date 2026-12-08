// src/game/view/hud/hudModel.ts
// Pure HUD view model: turns raw game state into display strings. No Pixi, no
// side effects, no game-state mutation. Money stays integer micro-credits and
// is formatted only at this UI edge.
import { formatCredits, MICRO_PER_CREDIT } from '../../../core/format';

export interface HudModelInput {
  readonly balanceMicro: number;
  readonly betCoins: number;
  readonly winMicro: number;
  readonly spinEnabled: boolean;
  readonly spinning: boolean;
  readonly freeSpinsRemaining: number;
  readonly autoplayRemaining: number;
  readonly turbo: boolean;
}

export interface HudModel {
  readonly balanceText: string; // "1,250.00"
  readonly betText: string; // "1.00 x 20"
  readonly totalBetText: string; // "20.00"
  readonly winText: string; // "0.00"
  readonly spinLabel: string; // "SPIN" | "SPINNING" | "FREE SPIN"
  readonly freeSpinsText: string | null; // "FREE SPINS 7 · x2"
  readonly autoplayText: string | null; // "AUTOPLAY 24 LEFT"
  readonly turboActive: boolean;
}

const MIDDLE_DOT = '\u00b7';

/**
 * Builds a fresh HudModel from the input. Always returns a new object so
 * callers may safely mutate the result without affecting later calls.
 */
export function buildHudModel(input: HudModelInput): HudModel {
  const betMicro = input.betCoins * MICRO_PER_CREDIT;
  return {
    balanceText: formatCredits(input.balanceMicro),
    betText: `${formatCredits(betMicro)} x 20`,
    totalBetText: formatCredits(betMicro * 20),
    winText: formatCredits(input.winMicro),
    spinLabel:
      input.freeSpinsRemaining > 0 && !input.spinning
        ? 'FREE SPIN'
        : input.spinning
          ? 'SPINNING'
          : 'SPIN',
    freeSpinsText:
      input.freeSpinsRemaining === 0
        ? null
        : `FREE SPINS ${input.freeSpinsRemaining} ${MIDDLE_DOT} x2`,
    autoplayText:
      input.autoplayRemaining === 0 ? null : `AUTOPLAY ${input.autoplayRemaining} LEFT`,
    turboActive: input.turbo,
  };
}
