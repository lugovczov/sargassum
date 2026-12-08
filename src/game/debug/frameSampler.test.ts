import { describe, it, expect } from 'vitest';
import { FrameSampler } from './frameSampler';

describe('FrameSampler', () => {
  it('empty → zeros', () => {
    const s = new FrameSampler();
    expect(s.stats()).toEqual({ avgMs: 0, p95Ms: 0, fps: 0, samples: 0 });
  });

  it('ignores non-finite and negative deltas', () => {
    const s = new FrameSampler();
    s.push(10);
    s.push(NaN);
    s.push(Infinity);
    s.push(-Infinity);
    s.push(-5);
    s.push(20);
    const st = s.stats();
    expect(st.samples).toBe(2);
    expect(st.avgMs).toBe(15);
    expect(st.p95Ms).toBe(20);
    expect(st.fps).toBeCloseTo(1000 / 15, 2);
  });

  it('constant 16.67 → fps ≈ 60, avg ≈ 16.67', () => {
    const s = new FrameSampler();
    for (let i = 0; i < 100; i++) {
      s.push(16.67);
    }
    const st = s.stats();
    expect(st.avgMs).toBeCloseTo(16.67, 1);
    expect(st.fps).toBeCloseTo(60, 1);
    expect(st.p95Ms).toBeCloseTo(16.67, 1);
    expect(st.samples).toBe(100);
  });

  it('p95 of a known series (nearest-rank)', () => {
    const s = new FrameSampler();
    for (let i = 1; i <= 20; i++) {
      s.push(i);
    }
    // count 20: ceil(0.95 * 20) = 19, 0-based index 18 → value 19
    expect(s.stats().p95Ms).toBe(19);
  });

  it('capacity eviction keeps the newest samples', () => {
    const s = new FrameSampler(5);
    for (let i = 1; i <= 8; i++) {
      s.push(i);
    }
    const st = s.stats();
    expect(st.samples).toBe(5);
    // holds 4,5,6,7,8 → avg 6
    expect(st.avgMs).toBe(6);
    expect(st.p95Ms).toBe(8);
  });

  it('reset clears all samples', () => {
    const s = new FrameSampler();
    s.push(10);
    s.push(20);
    s.reset();
    expect(s.stats()).toEqual({ avgMs: 0, p95Ms: 0, fps: 0, samples: 0 });
  });

  it('p95 with a partially filled buffer', () => {
    const s = new FrameSampler(120);
    for (let i = 1; i <= 10; i++) {
      s.push(i);
    }
    // count 10: ceil(0.95 * 10) = 10, index 9 → value 10
    expect(s.stats().p95Ms).toBe(10);
  });

  it('constructor rejects non-positive capacity', () => {
    expect(() => new FrameSampler(0)).toThrow(RangeError);
    expect(() => new FrameSampler(-3)).toThrow(RangeError);
    expect(() => new FrameSampler(NaN)).toThrow(RangeError);
  });
});
