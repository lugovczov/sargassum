import { describe, it, expect } from 'vitest';
import { GameMath } from './GameMath';
import { runSimulation } from '../../../scripts/simReport';
import type { SimOptions } from '../../../scripts/simReport';

const baseOptions: SimOptions = { spins: 200_000, seed: 'ci-rtp', betCoins: 1 };

describe('rtp (seeded, deterministic)', () => {
  it('lands in a sane band with valid auxiliary metrics', () => {
    const r = runSimulation(new GameMath(), baseOptions);
    expect(r.rtp).toBeGreaterThanOrEqual(0.93);
    expect(r.rtp).toBeLessThanOrEqual(0.98);
    expect(r.hitFrequency).toBeGreaterThanOrEqual(0.15);
    expect(r.hitFrequency).toBeLessThanOrEqual(0.45);
    expect(r.rtpCi95).toBeGreaterThan(0);
    expect(r.maxWinMultiple).toBeLessThanOrEqual(5000);
  });

  it('base + feature RTP sum to total RTP', () => {
    const r = runSimulation(new GameMath(), baseOptions);
    expect(r.baseRtp + r.featureRtp).toBeCloseTo(r.rtp, 9);
  });

  it('feature trigger rate is in a realistic band', () => {
    const r = runSimulation(new GameMath(), baseOptions);
    expect(r.featureTriggerRate).toBeGreaterThanOrEqual(0.002);
    expect(r.featureTriggerRate).toBeLessThanOrEqual(0.012);
  });

  it('win buckets sum to spins', () => {
    const r = runSimulation(new GameMath(), baseOptions);
    const sum = r.winBuckets.reduce((s, b) => s + b.count, 0);
    expect(sum).toBe(r.spins);
  });

  it('is deterministic: same options twice yield identical rtp', () => {
    const a = runSimulation(new GameMath(), baseOptions).rtp;
    const b = runSimulation(new GameMath(), baseOptions).rtp;
    expect(b).toBe(a);
  });
});
