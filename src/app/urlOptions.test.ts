// src/app/urlOptions.test.ts
import { describe, expect, it } from 'vitest';
import { readUrlOptions } from './urlOptions';

describe('readUrlOptions', () => {
  it('empty search yields nulls and false', () => {
    expect(readUrlOptions('')).toEqual({ seed: null, betCoins: null, turbo: false, debug: false });
    expect(readUrlOptions('?')).toEqual({ seed: null, betCoins: null, turbo: false, debug: false });
  });

  it('parses seed, bet, turbo and debug', () => {
    expect(readUrlOptions('?seed=abc&bet=5&turbo=1&debug=1')).toEqual({
      seed: 'abc',
      betCoins: 5,
      turbo: true,
      debug: true,
    });
  });

  it('ignores bet levels that are not configured', () => {
    expect(readUrlOptions('?bet=3').betCoins).toBeNull();
    expect(readUrlOptions('?bet=-1').betCoins).toBeNull();
    expect(readUrlOptions('?bet=abc').betCoins).toBeNull();
  });

  it('turbo=0 is false, unknown params are ignored', () => {
    expect(readUrlOptions('?turbo=0&foo=bar').turbo).toBe(false);
    expect(readUrlOptions('?turbo=1&debug=1&bogus=1').debug).toBe(true);
  });

  it('treats a leading ? as optional and decodes values', () => {
    expect(readUrlOptions('seed=abc%20def&bet=2').seed).toBe('abc def');
    expect(readUrlOptions('seed=abc%20def&bet=2').betCoins).toBe(2);
  });
});
