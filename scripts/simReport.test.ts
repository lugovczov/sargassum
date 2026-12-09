import { describe, it, expect } from 'vitest';
import { GameMath } from '../src/game/math/GameMath';
import { runSimulation, type SimOptions } from './simReport';

describe('simReport', () => {
  const opts = (spins: number): SimOptions => ({ spins, seed: 'sims', betCoins: 1 });

  it('betMicro equals betCoins * 20 * 10_000', () => {
    const r = runSimulation(new GameMath(), opts(10_000));
    expect(r.betMicro).toBe(1 * 20 * 10_000);
  });

  it('rtpCi95 shrinks when spins increase (same seed)', () => {
    const small = runSimulation(new GameMath(), opts(10_000)).rtpCi95;
    const large = runSimulation(new GameMath(), opts(40_000)).rtpCi95;
    expect(small).toBeGreaterThan(large);
  });

  it('every bucket label is present exactly once', () => {
    const r = runSimulation(new GameMath(), opts(10_000));
    const labels = r.winBuckets.map((b) => b.label);
    expect(labels).toHaveLength(new Set(labels).size);
    expect(r.winBuckets.length).toBe(10);
  });
});
