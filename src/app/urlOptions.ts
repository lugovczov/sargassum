// src/app/urlOptions.ts
// URL search parameters for the composition root: seed, bet level, turbo,
// debug. Invalid bets (not in BET_COIN_LEVELS) are ignored silently.
import { BET_COIN_LEVELS } from '../game/math/config';

export interface UrlOptions {
  readonly seed: string | null;
  readonly betCoins: number | null;
  readonly turbo: boolean;
  readonly debug: boolean;
}

/** Reads seed, bet level, turbo and debug from a URL search string. Invalid bets are ignored. */
export function readUrlOptions(search: string): UrlOptions {
  const raw = search.startsWith('?') ? search.slice(1) : search;
  const params = new URLSearchParams(raw); // URL-decodes values

  const seed = params.get('seed') ?? null;

  let betCoins: number | null = null;
  const betParam = params.get('bet');
  if (betParam !== null) {
    const bet = Number(betParam);
    if (Number.isInteger(bet) && BET_COIN_LEVELS.includes(bet)) {
      betCoins = bet;
    }
  }

  return {
    seed,
    betCoins,
    turbo: params.get('turbo') === '1',
    debug: params.get('debug') === '1',
  };
}
