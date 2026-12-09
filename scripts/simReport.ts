import { GameMath } from '../src/game/math/GameMath';
import { LINE_COUNT } from '../src/game/math/types';

const MICRO_PER_CREDIT = 10_000;

/** Bucket edges are win/bet multiples; label is the user-facing key. */
const BUCKET_LABELS: readonly string[] = [
  '0x',
  '0.01-0.5x',
  '0.5-1x',
  '1-2x',
  '2-5x',
  '5-10x',
  '10-20x',
  '20-50x',
  '50-100x',
  '100x+',
];

export interface SimOptions {
  readonly spins: number;
  readonly seed: string;
  /** Credits per line, one of BET_COIN_LEVELS. */
  readonly betCoins: number;
}

export interface SimReport {
  readonly generatedAt: string;
  readonly seed: string;
  readonly spins: number;
  readonly betCoins: number;
  readonly betMicro: number;
  readonly rtp: number;
  readonly rtpCi95: number;
  readonly hitFrequency: number;
  readonly baseRtp: number;
  readonly featureRtp: number;
  readonly volatility: number;
  readonly maxWinMultiple: number;
  readonly featureTriggerRate: number;
  readonly retriggerCount: number;
  readonly avgFeatureWinMultiple: number;
  readonly winBuckets: readonly { readonly label: string; readonly count: number }[];
  readonly durationMs: number;
}

function bucketLabel(winMultiple: number): string {
  if (winMultiple === 0) {
    return BUCKET_LABELS[0]!;
  }
  if (winMultiple <= 0.5) {
    return BUCKET_LABELS[1]!;
  }
  if (winMultiple <= 1) {
    return BUCKET_LABELS[2]!;
  }
  if (winMultiple <= 2) {
    return BUCKET_LABELS[3]!;
  }
  if (winMultiple <= 5) {
    return BUCKET_LABELS[4]!;
  }
  if (winMultiple <= 10) {
    return BUCKET_LABELS[5]!;
  }
  if (winMultiple <= 20) {
    return BUCKET_LABELS[6]!;
  }
  if (winMultiple <= 50) {
    return BUCKET_LABELS[7]!;
  }
  if (winMultiple <= 100) {
    return BUCKET_LABELS[8]!;
  }
  return BUCKET_LABELS[9]!;
}

/**
 * Monte-Carlo simulation of the slot.
 *
 * RTP is computed over coin-in: each paid round bets `betMicro`, free spins are
 * free, so `rtp = totalWin / (rounds * betMicro)`. `spins` counts every spin
 * (base + free), so base and feature RTP are comparable and `baseRtp +
 * featureRtp === rtp`. Free spins follow real-slot accounting: +5 on retrigger,
 * capped at 50 remaining.
 */
export function runSimulation(math: GameMath, options: SimOptions): SimReport {
  const start = performance.now();
  const betMicro = options.betCoins * LINE_COUNT * MICRO_PER_CREDIT;
  const seed = options.seed;
  const targetSpins = options.spins;

  let spins = 0; // total spins played, base + free
  let rounds = 0; // paid (base) rounds only

  let totalWin = 0;
  let baseWin = 0;
  let featureWin = 0;

  let featureRounds = 0;
  let retriggerCount = 0;

  let featureWinMultipleSum = 0;
  let triggeredRounds = 0;

  let spinsWithWin = 0;
  let sumX = 0;
  let sumX2 = 0;
  let maxWinMultiple = 0;

  const buckets = BUCKET_LABELS.map((label) => ({ label, count: 0 }));

  const recordSpin = (winMicro: number): void => {
    const x = winMicro / betMicro;
    sumX += x;
    sumX2 += x * x;
    if (x > 0) {
      spinsWithWin++;
    }
    if (x > maxWinMultiple) {
      maxWinMultiple = x;
    }
    buckets.find((b) => b.label === bucketLabel(x))!.count++;
  };

  while (spins < targetSpins) {
    rounds++;
    const base = math.spin({
      seed,
      spinIndex: spins,
      betMicro,
      freeSpinsActive: false,
    });
    recordSpin(base.totalWinMicro);
    spins++;
    totalWin += base.totalWinMicro;
    baseWin += base.totalWinMicro;

    let roundFeatureWin = 0;

    let remaining = base.freeSpinsAwarded;
    if (remaining > 0) {
      featureRounds++;
    }
    while (remaining > 0 && spins < targetSpins) {
      const fs = math.spin({
        seed,
        spinIndex: spins,
        betMicro,
        freeSpinsActive: true,
      });
      recordSpin(fs.totalWinMicro);
      spins++;
      remaining--;
      totalWin += fs.totalWinMicro;
      featureWin += fs.totalWinMicro;
      roundFeatureWin += fs.totalWinMicro;
      if (fs.freeSpinsAwarded > 0) {
        const added = Math.min(5, 50 - remaining);
        remaining += added;
        if (added > 0) {
          retriggerCount++;
        }
      }
    }

    if (roundFeatureWin > 0) {
      featureWinMultipleSum += roundFeatureWin / betMicro;
      triggeredRounds++;
    }
  }

  const totalBet = rounds * betMicro;
  const rtp = totalBet > 0 ? totalWin / totalBet : 0;
  const baseRtp = totalBet > 0 ? baseWin / totalBet : 0;
  const featureRtp = totalBet > 0 ? featureWin / totalBet : 0;

  const meanX = sumX / spins;
  const variance = sumX2 / spins - meanX * meanX;
  const stdDev = Math.sqrt(variance > 0 ? variance : 0);
  const volatility = stdDev;
  const rtpCi95 = spins > 1 ? (1.96 * stdDev) / Math.sqrt(spins) : 0;

  const hitFrequency = spins > 0 ? spinsWithWin / spins : 0;
  const featureTriggerRate = rounds > 0 ? featureRounds / rounds : 0;
  const avgFeatureWinMultiple =
    triggeredRounds > 0 ? featureWinMultipleSum / triggeredRounds : 0;

  return {
    generatedAt: new Date().toISOString(),
    seed,
    spins: targetSpins,
    betCoins: options.betCoins,
    betMicro,
    rtp,
    rtpCi95,
    hitFrequency,
    baseRtp,
    featureRtp,
    volatility,
    maxWinMultiple,
    featureTriggerRate,
    retriggerCount,
    avgFeatureWinMultiple,
    winBuckets: Object.freeze(buckets.map((b) => Object.freeze(b))),
    durationMs: performance.now() - start,
  };
}
