// src/game/view/winTiers.ts
// Win tier from total win as a multiple of the total bet: 20x big, 50x mega,
// 100x epic. Integer micro-credit arithmetic only — no float comparisons.
export type WinTier = 'none' | 'big' | 'mega' | 'epic';

/** Tier of `winMicro` relative to `betMicro` (20x / 50x / 100x of total bet). */
export function winTierFor(winMicro: number, betMicro: number): WinTier {
  if (betMicro <= 0 || winMicro <= 0) {
    return 'none';
  }
  if (winMicro >= 100 * betMicro) {
    return 'epic';
  }
  if (winMicro >= 50 * betMicro) {
    return 'mega';
  }
  if (winMicro >= 20 * betMicro) {
    return 'big';
  }
  return 'none';
}
