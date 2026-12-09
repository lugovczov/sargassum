import { mkdirSync, writeFileSync } from 'node:fs';
import { runSimulation } from './simReport';
import { GameMath } from '../src/game/math/GameMath';
import { BET_COIN_LEVELS } from '../src/game/math/config';

const DEFAULT_SPINS = 200_000;
const DEFAULT_SEED = 'sargassum-sim';
const DEFAULT_BET = 1;
const DEFAULT_OUT = 'public/reports/rtp-latest.json';
const MIN_SPINS = 1_000;
const RTP_MIN = 0.94;
const RTP_MAX = 0.965;

interface CliArgs {
  spins: number;
  seed: string;
  bet: number;
  out: string;
  quiet: boolean;
}

function parseArgs(argv: readonly string[]): CliArgs {
  const args: CliArgs = {
    spins: DEFAULT_SPINS,
    seed: DEFAULT_SEED,
    bet: DEFAULT_BET,
    out: DEFAULT_OUT,
    quiet: false,
  };

  let i = 2;
  while (i < argv.length) {
    const token = argv[i]!;
    const value = argv[i + 1];
    switch (token) {
      case '--spins':
        args.spins = Number(value);
        i += 2;
        break;
      case '--seed':
        args.seed = String(value ?? '');
        i += 2;
        break;
      case '--bet':
        args.bet = Number(value);
        i += 2;
        break;
      case '--out':
        args.out = String(value ?? '');
        i += 2;
        break;
      case '--quiet':
        args.quiet = true;
        i += 1;
        break;
      default:
        i += 1;
    }
  }
  return args;
}

function formatCredits(micro: number): string {
  return (micro / 10_000).toFixed(2);
}

function formatMultiple(winMicro: number, betMicro: number): string {
  return (winMicro / betMicro).toFixed(1);
}

function main(argv: readonly string[]): number {
  const args = parseArgs(argv);

  if (!Number.isInteger(args.spins) || args.spins < MIN_SPINS) {
    console.error(`--spins must be an integer >= ${MIN_SPINS}, got ${args.spins}`);
    return 1;
  }
  if (!BET_COIN_LEVELS.includes(args.bet)) {
    console.error(`--bet must be one of [${BET_COIN_LEVELS.join(', ')}], got ${args.bet}`);
    return 1;
  }

  const math = new GameMath();
  const report = runSimulation(math, {
    spins: args.spins,
    seed: args.seed,
    betCoins: args.bet,
  });

  if (!args.quiet) {
    process.stdout.write(
      `Sargassum Fortune - RTP simulation
spins ${report.spins} | seed ${report.seed} | bet ${formatCredits(report.betMicro)} credits x 20 lines

RTP            ${(report.rtp * 100).toFixed(2)}%  (95% CI +/-${(report.rtpCi95 * 100).toFixed(2)}pp)
hit frequency  ${(report.hitFrequency * 100).toFixed(1)}%
base RTP       ${(report.baseRtp * 100).toFixed(1)}%   feature RTP ${(report.featureRtp * 100).toFixed(1)}%
volatility     ${report.volatility.toFixed(2)} (stddev of win/bet)
max win        ${formatMultiple(report.maxWinMultiple * report.betMicro, report.betMicro)}x
feature        1 in ${Math.max(1, Math.round(1 / report.featureTriggerRate))} rounds | avg ${report.avgFeatureWinMultiple.toFixed(1)}x bet | retriggers ${report.retriggerCount}

report -> ${args.out}
`,
    );
  }

  const ok = report.rtp >= RTP_MIN && report.rtp <= RTP_MAX;
  if (!ok) {
    console.error(
      `RTP gate failed: ${(report.rtp * 100).toFixed(2)}% is outside [${(RTP_MIN * 100).toFixed(2)}%, ${(RTP_MAX * 100).toFixed(2)}%]`,
    );
    return 1;
  }

  const dir = args.out.split('/').slice(0, -1).join('/');
  if (dir) {
    mkdirSync(dir, { recursive: true });
  }
  writeFileSync(args.out, JSON.stringify(report, null, 2) + '\n');

  return 0;
}

process.exitCode = main(process.argv);

export { main, parseArgs };
