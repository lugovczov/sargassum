// src/game/view/presentationTiming.ts
// Durations for win presentation, feature intro and big-win overlays.
// Base / turbo values come from SPEC 6.2; reduced motion zeroes every
// duration except the autoplay delay and the line-cycle cap.
const BASE: PresentationTiming = {
  lineCycleMs: 550,
  lineCycleCapMs: 4500,
  balanceRollMs: 450,
  featureIntroMs: 1800,
  bigWinMs: 2600,
  autoplayDelayMs: 700,
};

const TURBO: PresentationTiming = {
  lineCycleMs: 220,
  lineCycleCapMs: 1800,
  balanceRollMs: 150,
  featureIntroMs: 900,
  bigWinMs: 1200,
  autoplayDelayMs: 250,
};

export interface PresentationTiming {
  readonly lineCycleMs: number;
  readonly lineCycleCapMs: number;
  readonly balanceRollMs: number;
  readonly featureIntroMs: number;
  readonly bigWinMs: number;
  readonly autoplayDelayMs: number;
}

/** Line-cycle/cap, balance roll-up, feature-intro, big-win and autoplay-delay durations. */
export function presentationTiming(turbo: boolean, reducedMotion: boolean): PresentationTiming {
  const base = turbo ? TURBO : BASE;
  if (reducedMotion) {
    return {
      lineCycleMs: 0,
      lineCycleCapMs: base.lineCycleCapMs,
      balanceRollMs: 0,
      featureIntroMs: 0,
      bigWinMs: 0,
      autoplayDelayMs: base.autoplayDelayMs,
    };
  }
  return base;
}
