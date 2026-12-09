// src/game/session/GameSession.ts
// Owns all mutable game state and money movement: balance, bet, free spins and stats.
// Pure TypeScript: no Pixi, no timers, no UI. The presentation layer only reads state
// and calls spin(); outcomes come from the injected GameMath, so the session is fully
// testable with a stub math and deterministic by (seed, spinIndex).

import type { GameMath, SpinOutcome } from '../math/GameMath';
import type { KeyValueStore } from '../../core/storage';
import { loadJson, saveJson } from '../../core/storage';
import { MICRO_PER_CREDIT } from '../../core/format';
import { BET_COIN_LEVELS, DEFAULT_BET_COINS } from '../math/config';
import { LINE_COUNT } from '../math/types';

export const BIG_WIN_MULTIPLE = 20;
export const DEFAULT_BALANCE_MICRO = 100_000_000; // 10,000.00 credits
export const STORAGE_KEY = 'sargassum:v1:session';

export interface SessionDeps {
  readonly math: GameMath;
  readonly seed: string;
  readonly store?: KeyValueStore;
}

export interface FreeSpinsState {
  readonly remaining: number;
  /** 2 while a feature round is active, otherwise 1. */
  readonly multiplier: 1 | 2;
  readonly totalWinMicro: number;
  readonly spinsPlayed: number;
}

export interface SessionStats {
  readonly spinsPlayed: number;
  readonly totalWageredMicro: number;
  readonly totalWonMicro: number;
  readonly biggestWinMicro: number;
  readonly featuresTriggered: number;
}

interface PersistedSession {
  readonly v: 1;
  readonly balanceMicro: number;
  readonly betCoins: number;
}

function isPersistedSession(raw: unknown): raw is PersistedSession {
  if (raw === null || typeof raw !== 'object') {
    return false;
  }
  const s = raw as PersistedSession;
  return (
    s.v === 1 &&
    Number.isInteger(s.balanceMicro) &&
    s.balanceMicro >= 0 &&
    Number.isInteger(s.betCoins) &&
    BET_COIN_LEVELS.includes(s.betCoins)
  );
}

export class GameSession {
  private readonly math: GameMath;
  private readonly seed_: string;
  private readonly store_: KeyValueStore | undefined;
  private balanceMicro_: number;
  private betCoins_: number;
  private spinIndex_: number;
  private featuresTriggered_: number;
  private freeSpinsRemaining_: number;
  private freeSpinsTotalWinMicro_: number;
  private freeSpinsSpinsPlayed_: number;
  private spinsPlayed_: number;
  private totalWageredMicro_: number;
  private totalWonMicro_: number;
  private biggestWinMicro_: number;
  private forceFeatureNext_: boolean;

  constructor(deps: SessionDeps) {
    this.math = deps.math;
    this.seed_ = deps.seed;
    this.store_ = deps.store;
    const persisted = this.store_
      ? loadJson(this.store_, STORAGE_KEY, isPersistedSession, {
          v: 1,
          balanceMicro: DEFAULT_BALANCE_MICRO,
          betCoins: DEFAULT_BET_COINS,
        })
      : { v: 1, balanceMicro: DEFAULT_BALANCE_MICRO, betCoins: DEFAULT_BET_COINS };
    this.balanceMicro_ = persisted.balanceMicro;
    this.betCoins_ = persisted.betCoins;
    this.spinIndex_ = 0;
    this.featuresTriggered_ = 0;
    this.freeSpinsRemaining_ = 0;
    this.freeSpinsTotalWinMicro_ = 0;
    this.freeSpinsSpinsPlayed_ = 0;
    this.spinsPlayed_ = 0;
    this.totalWageredMicro_ = 0;
    this.totalWonMicro_ = 0;
    this.biggestWinMicro_ = 0;
    this.forceFeatureNext_ = false;
  }

  get balanceMicro(): number {
    return this.balanceMicro_;
  }

  get betCoins(): number {
    return this.betCoins_;
  }

  get totalBetMicro(): number {
    return this.betCoins_ * LINE_COUNT * MICRO_PER_CREDIT;
  }

  get seed(): string {
    return this.seed_;
  }

  get spinIndex(): number {
    return this.spinIndex_;
  }

  get freeSpins(): FreeSpinsState {
    return {
      remaining: this.freeSpinsRemaining_,
      multiplier: this.freeSpinsRemaining_ > 0 ? 2 : 1,
      totalWinMicro: this.freeSpinsTotalWinMicro_,
      spinsPlayed: this.freeSpinsSpinsPlayed_,
    };
  }

  get stats(): SessionStats {
    return {
      spinsPlayed: this.spinsPlayed_,
      totalWageredMicro: this.totalWageredMicro_,
      totalWonMicro: this.totalWonMicro_,
      biggestWinMicro: this.biggestWinMicro_,
      featuresTriggered: this.featuresTriggered_,
    };
  }

  /** True when a spin can be requested: in a free-spin round, or balance covers the bet. */
  get canSpin(): boolean {
    return this.freeSpinsRemaining_ > 0 || this.balanceMicro_ >= this.totalBetMicro;
  }

  /** Accepts only configured bet levels; rejected during free spins. Persists on success. */
  setBet(coins: number): boolean {
    if (this.freeSpinsRemaining_ > 0) {
      return false;
    }
    if (!BET_COIN_LEVELS.includes(coins)) {
      return false;
    }
    this.betCoins_ = coins;
    this.save();
    return true;
  }

  /**
   * Debits the bet (base game only), resolves the outcome via the injected math,
   * credits the win and advances feature state. Throws when a spin is not allowed.
   */
  spin(): SpinOutcome {
    if (!this.canSpin) {
      throw new Error('spin not allowed');
    }

    const inFreeSpins = this.freeSpinsRemaining_ > 0;
    if (inFreeSpins) {
      this.freeSpinsRemaining_ -= 1;
    } else {
      this.balanceMicro_ -= this.totalBetMicro;
    }

    let outcome: SpinOutcome;
    if (this.forceFeatureNext_) {
      // Debug cheat: keep drawing outcomes (advancing spinIndex) until one awards
      // free spins, then apply that outcome's money/stats once. Discarded draws
      // do not touch balance or stats. Perturbs determinism; debug-only.
      this.forceFeatureNext_ = false;
      let attempts = 0;
      for (;;) {
        if (attempts >= 5000) {
          throw new Error('force feature failed');
        }
        attempts += 1;
        const trial = this.math.spin({
          seed: this.seed_,
          spinIndex: this.spinIndex_,
          betMicro: this.totalBetMicro,
          freeSpinsActive: inFreeSpins,
        });
        this.spinIndex_ += 1;
        if (trial.freeSpinsAwarded > 0) {
          outcome = trial;
          break;
        }
      }
    } else {
      outcome = this.math.spin({
        seed: this.seed_,
        spinIndex: this.spinIndex_,
        betMicro: this.totalBetMicro,
        freeSpinsActive: inFreeSpins,
      });
      this.spinIndex_ += 1;
    }

    if (!inFreeSpins) {
      this.totalWageredMicro_ += this.totalBetMicro;
    }
    this.balanceMicro_ += outcome.totalWinMicro;
    this.totalWonMicro_ += outcome.totalWinMicro;
    this.biggestWinMicro_ = Math.max(this.biggestWinMicro_, outcome.totalWinMicro);
    this.spinsPlayed_ += 1;

    if (outcome.freeSpinsAwarded > 0) {
      if (inFreeSpins) {
        // Retrigger: add spins on top of the current (already decremented) count.
        this.freeSpinsRemaining_ = Math.min(50, this.freeSpinsRemaining_ + 5);
      } else {
        // Base-game trigger: the trigger spin's win is a normal base win; only
        // wins earned while the feature is active accumulate into freeSpinsTotalWinMicro_.
        this.freeSpinsRemaining_ = outcome.freeSpinsAwarded;
        this.featuresTriggered_ += 1;
      }
    }

    if (inFreeSpins) {
      // Every free-spin win accumulates into the feature total, not just retriggers.
      this.freeSpinsSpinsPlayed_ += 1;
      this.freeSpinsTotalWinMicro_ += outcome.totalWinMicro;
    }

    this.save();
    return outcome;
  }

  /** Clears stats and free spins, restores balance (default) and default bet. */
  reset(balanceMicro: number = DEFAULT_BALANCE_MICRO): void {
    this.balanceMicro_ = balanceMicro;
    this.betCoins_ = DEFAULT_BET_COINS;
    this.spinIndex_ = 0;
    this.featuresTriggered_ = 0;
    this.freeSpinsRemaining_ = 0;
    this.freeSpinsTotalWinMicro_ = 0;
    this.freeSpinsSpinsPlayed_ = 0;
    this.spinsPlayed_ = 0;
    this.totalWageredMicro_ = 0;
    this.totalWonMicro_ = 0;
    this.biggestWinMicro_ = 0;
    this.forceFeatureNext_ = false;
    this.save();
  }

  /** Debug/cheat: adds credits; negative values never go below zero. */
  debugCredit(micro: number): void {
    this.balanceMicro_ = Math.max(0, this.balanceMicro_ + micro);
    this.save();
  }

  /** Debug/cheat: makes the next spin obtain outcomes until free spins are awarded. */
  debugForceFeature(): void {
    this.forceFeatureNext_ = true;
  }

  /** Persists balance + bet only (never mid-feature state). No-op without a store. */
  save(): void {
    if (!this.store_) {
      return;
    }
    saveJson(this.store_, STORAGE_KEY, {
      v: 1,
      balanceMicro: this.balanceMicro_,
      betCoins: this.betCoins_,
    });
  }
}
