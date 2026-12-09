// src/core/tween.test.ts
import { describe, expect, it } from 'vitest';
import { Ease } from './easing';
import { Tween, TweenManager } from './tween';

describe('Tween', () => {
  it('completes exactly at durationMs; x reaches the target; done; onComplete once', () => {
    const t = { x: 0 };
    let completes = 0;
    const tween = new Tween(t, { x: 100 }, { durationMs: 100, onComplete: () => completes++ });
    expect(tween.update(100)).toBe(false);
    expect(t.x).toBe(100);
    expect(tween.done).toBe(true);
    expect(completes).toBe(1);
  });

  it('update returns false after completion; further updates mutate nothing', () => {
    const t = { x: 0 };
    const tween = new Tween(t, { x: 100 }, { durationMs: 100 });
    expect(tween.update(100)).toBe(false);
    expect(tween.update(1000)).toBe(false);
    expect(tween.update(0)).toBe(false);
    expect(t.x).toBe(100);
    expect(tween.done).toBe(true);
  });

  it('captures from values on the first update, not at construction', () => {
    const t = { x: 0 };
    const tween = new Tween(t, { x: 100 }, { durationMs: 100 });
    t.x = 50; // layout pass happens after construction
    tween.update(100);
    expect(t.x).toBe(100);
  });

  it('delay: nothing moves before delayMs, then animates', () => {
    const t = { x: 0 };
    const tween = new Tween(t, { x: 100 }, { durationMs: 100, delayMs: 50, easing: Ease.quadOut });
    tween.update(40);
    expect(t.x).toBe(0);
    tween.update(100);
    expect(t.x).toBeCloseTo(99, 6); // 90 ms elapsed -> quadOut(0.9) = 0.99
    expect(tween.done).toBe(false);
    tween.update(100);
    expect(t.x).toBe(100);
    expect(tween.done).toBe(true);
  });

  it('repeat: 2 runs three iterations and onRepeat fires with 1, 2', () => {
    const t = { x: 0 };
    const repeats: number[] = [];
    let completes = 0;
    const tween = new Tween(t, { x: 100 }, {
      durationMs: 10,
      repeat: 2,
      onRepeat: (iteration) => repeats.push(iteration),
      onComplete: () => completes++,
    });
    expect(tween.update(1000)).toBe(false);
    expect(t.x).toBe(100);
    expect(repeats).toEqual([1, 2]);
    expect(completes).toBe(1);
    expect(tween.done).toBe(true);
  });

  it('yoyo: alpha ends at its start value; progress goes 0->1->0', () => {
    const t = { alpha: 1 };
    const progress: number[] = [];
    const tween = new Tween(t, { alpha: 0 }, {
      durationMs: 100,
      repeat: 1,
      yoyo: true,
      onUpdate: (p) => progress.push(p),
    });
    expect(tween.update(40)).toBe(true);
    expect(tween.update(40)).toBe(true);
    expect(tween.update(40)).toBe(true); // iter 0 ends, iter 1 runs 20 ms
    expect(tween.update(100)).toBe(false); // iter 1 ends
    expect(t.alpha).toBe(1);
    expect(tween.done).toBe(true);
    expect(progress).toContain(1);
    expect(progress[progress.length - 1]).toBe(0);
  });

  it('repeat: -1 never completes; kill() stops callbacks', () => {
    const t = { x: 0 };
    let completes = 0;
    let updates = 0;
    const tween = new Tween(t, { x: 100 }, {
      durationMs: 100,
      repeat: -1,
      onUpdate: () => updates++,
      onComplete: () => completes++,
    });
    expect(tween.update(100)).toBe(true);
    expect(tween.update(100)).toBe(true);
    expect(tween.done).toBe(false);
    expect(completes).toBe(0);
    expect(updates).toBe(2);
    tween.kill();
    expect(tween.update(100)).toBe(false);
    expect(completes).toBe(0);
  });

  it('kill() inside onUpdate prevents onComplete and further mutation', () => {
    const t = { x: 0 };
    let completes = 0;
    const tween = new Tween(t, { x: 100 }, {
      durationMs: 100,
      onUpdate: (p) => {
        if (p > 0.5) {
          tween.kill();
        }
      },
      onComplete: () => completes++,
    });
    expect(tween.update(60)).toBe(false);
    expect(t.x).toBeCloseTo(84, 6); // quadOut(0.6) = 0.84
    expect(completes).toBe(0);
    expect(tween.update(1000)).toBe(false);
    expect(t.x).toBeCloseTo(84, 6);
    expect(completes).toBe(0);
  });

  it('huge delta completes the tween in one call and clamps to the final value', () => {
    const t = { x: 0 };
    const tween = new Tween(t, { x: 250 }, { durationMs: 50 });
    expect(tween.update(5000)).toBe(false);
    expect(t.x).toBe(250);
    expect(tween.done).toBe(true);
  });
});

describe('TweenManager', () => {
  it('finished tweens are removed (size === 0)', () => {
    const m = new TweenManager();
    const t = { x: 0 };
    m.add(new Tween(t, { x: 1 }, { durationMs: 10 }));
    m.update(10);
    expect(m.size).toBe(0);
  });

  it('killAll(target) only kills matching tweens', () => {
    const m = new TweenManager();
    const a = { x: 0 };
    const b = { x: 0 };
    m.add(new Tween(a, { x: 100 }, { durationMs: 100 }));
    m.add(new Tween(b, { x: 100 }, { durationMs: 100 }));
    m.killAll(a);
    m.update(100); // deltaMs clamps to 100 ms per call; both tweens advance one iteration
    expect(m.size).toBe(0);
    expect(a.x).toBe(0); // killed: never animated
    expect(b.x).toBe(100);
  });

  it('killAll() clears all tweens', () => {
    const m = new TweenManager();
    m.add(new Tween({ x: 0 }, { x: 1 }, { durationMs: 1000 }));
    m.killAll();
    m.update(0);
    expect(m.size).toBe(0);
  });

  it('a tween added from onComplete runs on the next update', () => {
    const m = new TweenManager();
    const a = { x: 0 };
    const b = { x: 0 };
    const first = new Tween(a, { x: 1 }, {
      durationMs: 10,
      onComplete: () => m.add(new Tween(b, { x: 2 }, { durationMs: 10 })),
    });
    m.add(first);
    m.update(10);
    expect(m.size).toBe(1);
    expect(b.x).toBe(0);
    m.update(10);
    expect(m.size).toBe(0);
    expect(b.x).toBe(2);
  });

  it('update(0) does not change progress', () => {
    const m = new TweenManager();
    const t = { x: 0 };
    let seen = 0;
    m.add(new Tween(t, { x: 100 }, {
      durationMs: 100,
      onUpdate: () => seen++,
    }));
    m.update(0);
    m.update(0);
    expect(t.x).toBe(0);
    expect(seen).toBe(0);
    expect(m.size).toBe(1);
  });
});
