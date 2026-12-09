// src/game/session/GameSession.test.ts
import { describe, expect, it } from 'vitest';
import { GameSession, DEFAULT_BALANCE_MICRO, STORAGE_KEY } from './GameSession';
import { GameMath, type SpinOutcome, type SpinRequest } from '../math/GameMath';
import type { KeyValueStore } from '../../core/storage';
import { BET_COIN_LEVELS, DEFAULT_BET_COINS } from '../math/config';
import { LINE_COUNT } from '../math/types';
import { MICRO_PER_CREDIT } from '../../core/format';

const BET_1_COIN = 1 * LINE_COUNT * MICRO_PER_CREDIT; // 200,000 micro = 20 credits

class MapStore implements KeyValueStore {
  private readonly data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
}

function makeOutcome(overrides: Partial<SpinOutcome> = {}): SpinOutcome {
  const base: SpinOutcome = {
    seed: 's',
    spinIndex: 0,
    stops: Object.freeze([0, 0, 0, 0, 0]),
    grid: Object.freeze([
      Object.freeze(['J', 'J', 'J'] as const),
      Object.freeze(['J', 'J', 'J'] as const),
      Object.freeze(['J', 'J', 'J'] as const),
      Object.freeze(['J', 'J', 'J'] as const),
      Object.freeze(['J', 'J', 'J'] as const),
    ]),
    lineWins: Object.freeze([]),
    scatter: null,
    freeSpinsAwarded: 0,
    multiplier: 1,
    totalWinMicro: 0,
    capped: false,
  };
  return { ...base, ...overrides };
}

class StubMath extends GameMath {
  private readonly requests_: SpinRequest[] = [];
  private current: SpinOutcome;

  constructor(outcome: SpinOutcome) {
    super();
    this.current = outcome;
  }

  override spin(req: SpinRequest): SpinOutcome {
    this.requests_.push(req);
    return { ...this.current, multiplier: req.freeSpinsActive ? 2 : 1 };
  }

  get requests(): readonly SpinRequest[] {
    return this.requests_;
  }

  setOutcome(outcome: SpinOutcome): void {
    this.current = outcome;
  }
}

function buildSession(math: GameMath, seed: string, store?: KeyValueStore): GameSession {
  if (store !== undefined) {
    return new GameSession({ math, seed, store });
  }
  return new GameSession({ math, seed });
}

describe('GameSession money / bet', () => {
  it('base spin debits bet and credits win; wagered and spinsPlayed grow', () => {
    const math = new StubMath(makeOutcome({ totalWinMicro: 500_000 }));
    const session = buildSession(math, 's');
    const start = session.balanceMicro;
    const outcome = session.spin();

    expect(outcome.totalWinMicro).toBe(500_000);
    expect(session.balanceMicro).toBe(start - BET_1_COIN + 500_000);
    expect(session.stats.totalWageredMicro).toBe(BET_1_COIN);
    expect(session.stats.spinsPlayed).toBe(1);
    expect(session.stats.totalWonMicro).toBe(500_000);
    expect(session.stats.biggestWinMicro).toBe(500_000);
  });

  it('spinIndex advances per spin and is passed to math', () => {
    const math = new StubMath(makeOutcome());
    const session = buildSession(math, 's');
    session.spin();
    session.spin();

    expect(session.spinIndex).toBe(2);
    expect(math.requests[0]!.spinIndex).toBe(0);
    expect(math.requests[1]!.spinIndex).toBe(1);
    expect(math.requests[0]!.betMicro).toBe(BET_1_COIN);
    expect(math.requests[0]!.freeSpinsActive).toBe(false);
  });

  it('balance below bet disallows spin and spin() throws', () => {
    const session = buildSession(new StubMath(makeOutcome()), 's');
    session.debugCredit(-session.balanceMicro);
    expect(session.balanceMicro).toBe(0);
    expect(session.canSpin).toBe(false);
    expect(() => session.spin()).toThrow('spin not allowed');
  });

  it('setBet accepts only configured levels and saves', () => {
    const store = new MapStore();
    const session = buildSession(new StubMath(makeOutcome()), 's', store);
    expect(session.setBet(5)).toBe(true);
    expect(session.betCoins).toBe(5);
    expect(session.totalBetMicro).toBe(5 * LINE_COUNT * MICRO_PER_CREDIT);
    expect(JSON.parse(store.getItem(STORAGE_KEY)!).betCoins).toBe(5);

    expect(session.setBet(3)).toBe(false);
    expect(session.betCoins).toBe(5);
    expect(BET_COIN_LEVELS.includes(3)).toBe(false);
  });

  it('debugCredit clamps at zero', () => {
    const session = buildSession(new StubMath(makeOutcome()), 's');
    session.debugCredit(-1e12);
    expect(session.balanceMicro).toBe(0);
    session.debugCredit(100);
    expect(session.balanceMicro).toBe(100);
  });
});

describe('GameSession free spins', () => {
  it('debugForceFeature starts a feature; first free spin does not debit', () => {
    const math = new StubMath(makeOutcome({ freeSpinsAwarded: 15 }));
    const session = buildSession(math, 's');
    const start = session.balanceMicro;
    session.debugForceFeature();

    const trigger = session.spin();
    expect(trigger.freeSpinsAwarded).toBe(15);
    expect(session.freeSpins.remaining).toBe(15);
    expect(session.freeSpins.multiplier).toBe(2);
    expect(session.stats.featuresTriggered).toBe(1);

    math.setOutcome(makeOutcome({ freeSpinsAwarded: 0 }));
    const freeSpin = session.spin();
    expect(freeSpin.multiplier).toBe(2);
    expect(freeSpin.totalWinMicro).toBe(0);
    expect(session.freeSpins.remaining).toBe(14);
    expect(session.balanceMicro).toBe(start - BET_1_COIN); // trigger debited, free spin did not
    expect(math.requests[math.requests.length - 1]!.freeSpinsActive).toBe(true);
  });

  it('last free spin keeps multiplier 2, then base play resumes and debits', () => {
    const math = new StubMath(makeOutcome({ freeSpinsAwarded: 10 }));
    const session = buildSession(math, 's');
    session.debugForceFeature();
    session.spin(); // remaining = 10
    expect(session.freeSpins.remaining).toBe(10);

    math.setOutcome(makeOutcome({ freeSpinsAwarded: 0 }));
    for (let i = 0; i < 9; i += 1) {
      session.spin(); // 10 -> 1
    }
    expect(session.freeSpins.remaining).toBe(1);
    expect(session.freeSpins.multiplier).toBe(2);

    const start = session.balanceMicro;
    const last = session.spin(); // 1 -> 0, multiplier still 2, no debit
    expect(last.multiplier).toBe(2);
    expect(session.freeSpins.remaining).toBe(0);
    expect(session.freeSpins.multiplier).toBe(1);
    expect(session.balanceMicro).toBe(start);

    const base = session.spin(); // base spin debits
    expect(session.balanceMicro).toBe(start - BET_1_COIN + base.totalWinMicro);
    expect(session.canSpin).toBe(true);
  });

  it('canSpin stays true during free spins even with zero balance', () => {
    const math = new StubMath(makeOutcome({ freeSpinsAwarded: 5, totalWinMicro: 0 }));
    const session = buildSession(math, 's');
    session.debugForceFeature();
    session.spin(); // remaining = 5
    session.debugCredit(-session.balanceMicro); // balance 0 while still in feature
    expect(session.freeSpins.remaining).toBe(5);
    expect(session.canSpin).toBe(true);

    math.setOutcome(makeOutcome({ freeSpinsAwarded: 0, totalWinMicro: 0 }));
    session.spin();
    expect(session.freeSpins.remaining).toBe(4);
    expect(session.balanceMicro).toBe(0);
  });

  it('freeSpins.totalWinMicro accumulates only free-spin wins', () => {
    const math = new StubMath(makeOutcome({ totalWinMicro: 100_000, freeSpinsAwarded: 10 }));
    const session = buildSession(math, 's');
    session.debugForceFeature();
    session.spin();
    expect(session.freeSpins.totalWinMicro).toBe(0); // trigger win is a base win

    math.setOutcome(makeOutcome({ totalWinMicro: 200_000, freeSpinsAwarded: 0 }));
    session.spin();
    expect(session.freeSpins.totalWinMicro).toBe(200_000);
    expect(session.stats.totalWonMicro).toBe(100_000 + 200_000);
  });

  it('retrigger grows remaining by 5; featuresTriggered counts base triggers only', () => {
    const math = new StubMath(makeOutcome({ freeSpinsAwarded: 10 }));
    const session = buildSession(math, 's');
    session.debugForceFeature();
    session.spin(); // base trigger
    expect(session.stats.featuresTriggered).toBe(1);

    math.setOutcome(makeOutcome({ freeSpinsAwarded: 10 }));
    const retrig = session.spin(); // free spin: 10 -> 9 -> 14
    expect(session.freeSpins.remaining).toBe(14);
    expect(retrig.multiplier).toBe(2);
    expect(session.stats.featuresTriggered).toBe(1); // retriggers are not new features
  });

  it('debugForceFeature throws when no feature awards within the attempt cap', () => {
    const session = buildSession(new StubMath(makeOutcome({ freeSpinsAwarded: 0 })), 's');
    session.debugForceFeature();
    expect(() => session.spin()).toThrow('force feature failed');
  });
});

describe('GameSession persistence', () => {
  it('save writes balance and bet only; a new session restores them', () => {
    const store = new MapStore();
    const session = buildSession(new StubMath(makeOutcome()), 's', store);
    session.setBet(10);
    session.debugCredit(500_000);
    session.save();

    const raw = JSON.parse(store.getItem(STORAGE_KEY)!);
    expect(raw).toEqual({ v: 1, balanceMicro: DEFAULT_BALANCE_MICRO + 500_000, betCoins: 10 });

    const restored = buildSession(new StubMath(makeOutcome()), 's2', store);
    expect(restored.balanceMicro).toBe(DEFAULT_BALANCE_MICRO + 500_000);
    expect(restored.betCoins).toBe(10);
    expect(restored.stats.spinsPlayed).toBe(0); // stats never persisted
    expect(restored.freeSpins.remaining).toBe(0);
  });

  it('corrupt storage falls back to defaults without throwing', () => {
    const store = new MapStore();
    store.setItem(STORAGE_KEY, '{not valid json');
    const session = buildSession(new StubMath(makeOutcome()), 's', store);
    expect(session.balanceMicro).toBe(DEFAULT_BALANCE_MICRO);
    expect(session.betCoins).toBe(DEFAULT_BET_COINS);
  });

  it('session without a store saves and sets bet without throwing', () => {
    const session = buildSession(new StubMath(makeOutcome()), 's');
    expect(() => session.save()).not.toThrow();
    expect(() => session.setBet(5)).not.toThrow();
    expect(session.betCoins).toBe(5);
  });

  it('reset restores balance and default bet, clears stats and free spins', () => {
    const store = new MapStore();
    const math = new StubMath(makeOutcome({ totalWinMicro: 1_000_000, freeSpinsAwarded: 10 }));
    const session = buildSession(math, 's', store);
    session.debugForceFeature();
    session.spin();
    math.setOutcome(makeOutcome({ freeSpinsAwarded: 10 }));
    session.spin();

    session.reset(12345);
    expect(session.balanceMicro).toBe(12345);
    expect(session.betCoins).toBe(DEFAULT_BET_COINS);
    expect(session.stats.spinsPlayed).toBe(0);
    expect(session.stats.totalWonMicro).toBe(0);
    expect(session.freeSpins.remaining).toBe(0);
    expect(session.freeSpins.totalWinMicro).toBe(0);
    expect(JSON.parse(store.getItem(STORAGE_KEY)!)).toEqual({
      v: 1,
      balanceMicro: 12345,
      betCoins: DEFAULT_BET_COINS,
    });
  });
});
