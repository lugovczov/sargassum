// src/audio/soundSpec.test.ts
// Pure contract tests for soundSpec: no AudioContext, no window, no randomness.
import { describe, expect, it } from 'vitest';
import { soundSpec, type SoundKind } from './soundSpec';

const KINDS: SoundKind[] = ['click', 'reelStop', 'win', 'bigWin', 'feature', 'scatter'];

describe('soundSpec', () => {
  it('every kind returns a complete, valid spec', () => {
    for (const kind of KINDS) {
      const spec = soundSpec(kind);
      expect(spec.durationMs).toBeGreaterThan(0);
      expect(spec.gain).toBeGreaterThan(0);
      expect(spec.gain).toBeLessThanOrEqual(1);
      expect(spec.freqStart).toBeGreaterThan(0);
      expect(spec.freqEnd).toBeGreaterThan(0);
      expect(['sine', 'triangle', 'square', 'sawtooth', 'noise']).toContain(spec.wave);
      expect(spec.attackMs).toBeGreaterThanOrEqual(0);
    }
  });

  it('reelStop differs for variants 0..4 and is clamped', () => {
    const specs = [0, 1, 2, 3, 4].map((v) => soundSpec('reelStop', v).freqStart);
    expect(new Set(specs).size).toBe(5);
    expect(soundSpec('reelStop', 99)).toEqual(soundSpec('reelStop', 4));
    expect(soundSpec('reelStop', -1)).toEqual(soundSpec('reelStop', 0));
  });

  it('kinds without variants ignore the variant argument', () => {
    const invariantKinds: SoundKind[] = ['click', 'scatter', 'feature', 'bigWin'];
    for (const kind of invariantKinds) {
      expect(soundSpec(kind)).toEqual(soundSpec(kind, 3));
      expect(soundSpec(kind, 0)).toEqual(soundSpec(kind, 3));
    }
  });

  it('reelStop and win vary with variant', () => {
    expect(soundSpec('reelStop', 0)).not.toEqual(soundSpec('reelStop', 4));
    expect(soundSpec('win', 0)).not.toEqual(soundSpec('win', 4));
  });

  it('spot-checks exact table values', () => {
    expect(soundSpec('click')).toEqual({
      wave: 'square', freqStart: 520, freqEnd: 380, durationMs: 60, gain: 0.10, attackMs: 4,
    });
    expect(soundSpec('scatter')).toEqual({
      wave: 'sine', freqStart: 740, freqEnd: 1180, durationMs: 180, gain: 0.16, attackMs: 8,
    });
    expect(soundSpec('bigWin')).toEqual({
      wave: 'sawtooth', freqStart: 220, freqEnd: 880, durationMs: 900, gain: 0.16, attackMs: 60,
    });
    const win2 = soundSpec('win', 2);
    expect(win2.freqStart).toBe(520 + 120 * 2);
    expect(win2.freqEnd).toBe(780 + 120 * 2);
  });
});
