import type { SymbolId } from './types';
import { REEL_COUNT } from './types';
import { REEL_COUNTS, SYMBOLS } from './config';
import { Rng } from '../../core/rng';

export const STRIP_SEED = 'SARGASSUM_STRIPS_V1';

/** Deterministic strips: counts expanded in SYMBOLS order, Fisher-Yates per reel. */
export function buildReelStrips(): readonly (readonly SymbolId[])[] {
  const strips: SymbolId[][] = [];
  for (let reel = 0; reel < REEL_COUNT; reel++) {
    const counts = REEL_COUNTS[reel];
    if (!counts) {
      throw new RangeError(`buildReelStrips: missing counts for reel ${reel}`);
    }
    const expanded: SymbolId[] = [];
    for (const sym of SYMBOLS) {
      const n = counts[sym];
      for (let i = 0; i < n; i++) {
        expanded.push(sym);
      }
    }
    const rng = new Rng(`${STRIP_SEED}:REEL_${reel + 1}`);
    // Fisher–Yates (Durstenfeld), walking backwards so draws are stable.
    for (let i = expanded.length - 1; i > 0; i--) {
      const j = rng.nextInt(i + 1);
      const tmp = expanded[i]!;
      expanded[i] = expanded[j]!;
      expanded[j] = tmp;
    }
    strips.push(expanded);
  }
  return Object.freeze(strips.map((s) => Object.freeze(s)));
}

/** Symbol at a wrapped strip position. Throws on empty strip. */
export function stripIndexAt(strip: readonly SymbolId[], stop: number, row: number): SymbolId {
  if (strip.length === 0) {
    throw new RangeError('stripIndexAt: empty strip');
  }
  const pos = ((stop + row) % strip.length + strip.length) % strip.length;
  const s = strip[pos];
  if (s === undefined) {
    throw new RangeError('stripIndexAt: index out of range');
  }
  return s;
}

/** Top/middle/bottom symbols for a stop, top first. */
export function stripWindow(strip: readonly SymbolId[], stop: number): readonly [SymbolId, SymbolId, SymbolId] {
  return [stripIndexAt(strip, stop, 0), stripIndexAt(strip, stop, 1), stripIndexAt(strip, stop, 2)];
}
