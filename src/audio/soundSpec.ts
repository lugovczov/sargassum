// src/audio/soundSpec.ts
// Synthesized sound parameters per kind. Pure: no Pixi, no window, no
// randomness. `variant` is clamped to 0..4 and only `reelStop` and `win` use it.

export type SoundKind = 'click' | 'reelStop' | 'win' | 'bigWin' | 'feature' | 'scatter';

export interface SoundSpec {
  readonly wave: 'sine' | 'triangle' | 'square' | 'sawtooth' | 'noise';
  readonly freqStart: number;
  readonly freqEnd: number;
  readonly durationMs: number;
  readonly gain: number;
  readonly attackMs: number;
}

/** Per-kind parameters; `reelStop` and `win` accept a variant index 0..4. */
export function soundSpec(kind: SoundKind, variant?: number): SoundSpec {
  const v = variant === undefined ? 0 : Math.max(0, Math.min(4, variant));

  switch (kind) {
    case 'click':
      return { wave: 'square', freqStart: 520, freqEnd: 380, durationMs: 60, gain: 0.10, attackMs: 4 };
    case 'reelStop':
      return { wave: 'triangle', freqStart: 180 + 30 * v, freqEnd: 120, durationMs: 110, gain: 0.14, attackMs: 3 };
    case 'scatter':
      return { wave: 'sine', freqStart: 740, freqEnd: 1180, durationMs: 180, gain: 0.16, attackMs: 8 };
    case 'win':
      return { wave: 'sine', freqStart: 520 + 120 * v, freqEnd: 780 + 120 * v, durationMs: 220, gain: 0.18, attackMs: 10 };
    case 'feature':
      return { wave: 'triangle', freqStart: 300, freqEnd: 900, durationMs: 700, gain: 0.20, attackMs: 40 };
    case 'bigWin':
      return { wave: 'sawtooth', freqStart: 220, freqEnd: 880, durationMs: 900, gain: 0.16, attackMs: 60 };
  }
}
