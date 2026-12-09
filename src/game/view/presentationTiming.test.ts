// src/game/view/presentationTiming.test.ts
import { describe, expect, it } from 'vitest';
import { presentationTiming } from './presentationTiming';

describe('presentationTiming (base)', () => {
  const t = presentationTiming(false, false);
  it('lineCycle 550, cap 4500, balanceRoll 450', () => {
    expect(t.lineCycleMs).toBe(550);
    expect(t.lineCycleCapMs).toBe(4500);
    expect(t.balanceRollMs).toBe(450);
  });
  it('featureIntro 1800, bigWin 2600, autoplayDelay 700', () => {
    expect(t.featureIntroMs).toBe(1800);
    expect(t.bigWinMs).toBe(2600);
    expect(t.autoplayDelayMs).toBe(700);
  });
});

describe('presentationTiming (turbo)', () => {
  const t = presentationTiming(true, false);
  it('lineCycle 220, cap 1800, balanceRoll 150', () => {
    expect(t.lineCycleMs).toBe(220);
    expect(t.lineCycleCapMs).toBe(1800);
    expect(t.balanceRollMs).toBe(150);
  });
  it('featureIntro 900, bigWin 1200, autoplayDelay 250', () => {
    expect(t.featureIntroMs).toBe(900);
    expect(t.bigWinMs).toBe(1200);
    expect(t.autoplayDelayMs).toBe(250);
  });
});

describe('presentationTiming (reduced motion)', () => {
  it('zeroes all durations but keeps autoplay delay and cap', () => {
    const base = presentationTiming(false, true);
    expect(base.lineCycleMs).toBe(0);
    expect(base.lineCycleCapMs).toBe(4500);
    expect(base.balanceRollMs).toBe(0);
    expect(base.featureIntroMs).toBe(0);
    expect(base.bigWinMs).toBe(0);
    expect(base.autoplayDelayMs).toBe(700);

    const turbo = presentationTiming(true, true);
    expect(turbo.lineCycleMs).toBe(0);
    expect(turbo.lineCycleCapMs).toBe(1800);
    expect(turbo.balanceRollMs).toBe(0);
    expect(turbo.featureIntroMs).toBe(0);
    expect(turbo.bigWinMs).toBe(0);
    expect(turbo.autoplayDelayMs).toBe(250);
  });
});
