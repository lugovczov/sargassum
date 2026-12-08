import { describe, expect, it } from 'vitest';
import { SYMBOL_ART, type SymbolArtSpec } from './symbolArt';
import type { SymbolId } from '../../math/types';

const SYMBOLS: readonly SymbolId[] = [
  'WILD', 'SCATTER', 'PEARL', 'STARFISH', 'SHELL', 'CORAL', 'A', 'K', 'Q', 'J',
];

const COLOR = /^#[0-9a-f]{6}$/i;

const RANKS: readonly SymbolId[] = ['A', 'K', 'Q', 'J'];

describe('symbolArt', () => {
  it('every SymbolId has a spec with the exact key set', () => {
    const baseKeys = ['accent', 'base', 'deep', 'glow', 'icon', 'id'];
    for (const id of SYMBOLS) {
      const spec = SYMBOL_ART[id];
      expect(spec).toBeDefined();
      const expected = RANKS.includes(id)
        ? [...baseKeys, 'glyph']
        : baseKeys;
      expect(Object.keys(spec).sort()).toEqual(expected.sort());
    }
  });

  it('all colors are hex strings and base != deep', () => {
    for (const id of SYMBOLS) {
      const spec = SYMBOL_ART[id] as SymbolArtSpec;
      expect(COLOR.test(spec.base)).toBe(true);
      expect(COLOR.test(spec.deep)).toBe(true);
      expect(COLOR.test(spec.accent)).toBe(true);
      expect(COLOR.test(spec.glow)).toBe(true);
      expect(spec.base).not.toBe(spec.deep);
    }
  });

  it('rank symbols have a glyph; non-rank symbols do not', () => {
    for (const id of SYMBOLS) {
      const spec = SYMBOL_ART[id] as SymbolArtSpec;
      if (RANKS.includes(id)) {
        expect(typeof spec.glyph).toBe('string');
        expect((spec.glyph ?? '').length).toBeGreaterThan(0);
      } else {
        expect(spec.glyph).toBeUndefined();
      }
    }
  });

  it('WILD uses coin icon and SCATTER uses chest icon', () => {
    expect(SYMBOL_ART.WILD.icon).toBe('coin');
    expect(SYMBOL_ART.SCATTER.icon).toBe('chest');
  });

  it('each icon maps to one of the allowed SymbolIcon values', () => {
    const allowed: readonly string[] = [
      'coin', 'chest', 'pearl', 'starfish', 'shell', 'coral', 'rank',
    ];
    for (const id of SYMBOLS) {
      expect(allowed).toContain(SYMBOL_ART[id].icon);
    }
  });
});
