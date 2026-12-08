import { describe, expect, it } from 'vitest';
import { DESIGN, fitStage } from './layout';

interface FitCase {
  viewWidth: number;
  viewHeight: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

const CASES: FitCase[] = [
  { viewWidth: 1280, viewHeight: 720, scale: 1, offsetX: 0, offsetY: 0 },
  { viewWidth: 1920, viewHeight: 1080, scale: 1.5, offsetX: 0, offsetY: 0 },
  { viewWidth: 2560, viewHeight: 1080, scale: 1.5, offsetX: 320, offsetY: 0 },
  { viewWidth: 390, viewHeight: 844, scale: 0.3046875, offsetX: 0, offsetY: 312.3125 },
  { viewWidth: 0, viewHeight: 0, scale: 1, offsetX: 0, offsetY: 0 },
];

describe('fitStage', () => {
  it.each(CASES)('fits the viewport with contain + center', (c) => {
    const fit = fitStage(c.viewWidth, c.viewHeight);
    expect(fit.scale).toBeGreaterThan(0);
    expect(fit.scale).toBeCloseTo(c.scale);
    expect(fit.offsetX).toBeCloseTo(c.offsetX);
    expect(fit.offsetY).toBeCloseTo(c.offsetY);
  });

  it('exports the design size', () => {
    expect(DESIGN).toEqual({ width: 1280, height: 720 });
  });

  it('keeps a uniform scale on wide viewports', () => {
    const fit = fitStage(2000, 720);
    expect(fit.scale).toBeCloseTo(1);
    expect(fit.offsetX).toBeCloseTo(360);
    expect(fit.offsetY).toBeCloseTo(0);
  });
});
