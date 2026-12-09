// src/core/format.ts
// Interfaces (verbatim from tasks/T02-core-rng-fsm.md):
//
// export const MICRO_PER_CREDIT = 10_000;
/** Display helper only: micro-credits -> credits (may be fractional). */
// export function microToCredits(micro: number): number;
/** "1234567" micro -> "123.45"; always 2 decimals with en-US grouping. */
// export function formatCredits(micro: number): string;

/** 1 credit = 10_000 micro-credits. Money is integer micro-credits everywhere. */
export const MICRO_PER_CREDIT = 10_000;

/**
 * Display helper only: micro-credits -> credits (may be fractional).
 * Never store or sum the result of this division; money stays integer micro-credits.
 */
export function microToCredits(micro: number): number {
  return micro / MICRO_PER_CREDIT;
}

/**
 * "1234567" micro -> "123.45"; always 2 decimals with en-US grouping.
 * Uses one module-level Intl.NumberFormat instance: this is a hot path in the UI.
 */
const creditFormat = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Display helper: micro-credits -> credits string, e.g. 123_456_700 -> "12,345.67".
 * Negative values keep the sign, e.g. -25_000 -> "-2.50".
 */
export function formatCredits(micro: number): string {
  return creditFormat.format(micro / MICRO_PER_CREDIT);
}
