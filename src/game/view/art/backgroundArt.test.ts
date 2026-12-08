import { describe, expect, it } from 'vitest';
import { paintBackground } from './backgroundArt';

type RecordedCall = { method: string; args: unknown[] };

class FakeContext {
  calls: RecordedCall[] = [];

  private record(method: string, args: unknown[]): void {
    this.calls.push({ method, args });
  }

  createLinearGradient(...args: unknown[]): { addColorStop: () => void } {
    this.record('createLinearGradient', args);
    return { addColorStop: () => undefined };
  }

  createRadialGradient(...args: unknown[]): { addColorStop: () => void } {
    this.record('createRadialGradient', args);
    return { addColorStop: () => undefined };
  }

  fillRect(...args: unknown[]): void {
    this.record('fillRect', args);
  }

  beginPath(...args: unknown[]): void {
    this.record('beginPath', args);
  }

  moveTo(...args: unknown[]): void {
    this.record('moveTo', args);
  }

  lineTo(...args: unknown[]): void {
    this.record('lineTo', args);
  }

  quadraticCurveTo(...args: unknown[]): void {
    this.record('quadraticCurveTo', args);
  }

  arc(...args: unknown[]): void {
    this.record('arc', args);
  }

  ellipse(...args: unknown[]): void {
    this.record('ellipse', args);
  }

  closePath(...args: unknown[]): void {
    this.record('closePath', args);
  }

  fill(...args: unknown[]): void {
    this.record('fill', args);
  }

  stroke(...args: unknown[]): void {
    this.record('stroke', args);
  }

  save(...args: unknown[]): void {
    this.record('save', args);
  }

  restore(...args: unknown[]): void {
    this.record('restore', args);
  }

  translate(...args: unknown[]): void {
    this.record('translate', args);
  }

  rotate(...args: unknown[]): void {
    this.record('rotate', args);
  }

  scale(...args: unknown[]): void {
    this.record('scale', args);
  }

  fillText(...args: unknown[]): void {
    this.record('fillText', args);
  }

  strokeText(...args: unknown[]): void {
    this.record('strokeText', args);
  }
}

function isFiniteNumber(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value);
}

function allNumericArgsFinite(calls: RecordedCall[]): boolean {
  for (const call of calls) {
    for (const arg of call.args) {
      if (Array.isArray(arg)) {
        for (const item of arg) {
          if (typeof item === 'number' && !isFiniteNumber(item)) return false;
        }
      } else if (typeof arg === 'number' && !isFiniteNumber(arg)) {
        return false;
      }
    }
  }
  return true;
}

function callSequence(ctx: FakeContext): string {
  return ctx.calls.map((c) => `${c.method}(${c.args.length})`).join('|');
}

describe('backgroundArt', () => {
  it('makes more than 25 drawing calls', () => {
    const ctx = new FakeContext();
    paintBackground(ctx as unknown as CanvasRenderingContext2D, 1280, 720);
    expect(ctx.calls.length).toBeGreaterThan(25);
  });

  it('every numeric argument is finite', () => {
    const ctx = new FakeContext();
    paintBackground(ctx as unknown as CanvasRenderingContext2D, 1280, 720);
    expect(allNumericArgsFinite(ctx.calls)).toBe(true);
  });

  it('is deterministic: same size produces same call sequence', () => {
    const a = new FakeContext();
    const b = new FakeContext();
    paintBackground(a as unknown as CanvasRenderingContext2D, 1280, 720);
    paintBackground(b as unknown as CanvasRenderingContext2D, 1280, 720);
    expect(callSequence(a)).toBe(callSequence(b));
  });

  it('makes no calls when width or height is <= 0', () => {
    for (const [w, h] of [[0, 720], [1280, 0], [-1, 720], [1280, -1]]) {
      const ctx = new FakeContext();
      paintBackground(ctx as unknown as CanvasRenderingContext2D, w ?? 0, h ?? 0);
      expect(ctx.calls.length).toBe(0);
    }
  });
});
