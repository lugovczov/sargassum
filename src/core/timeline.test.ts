// src/core/timeline.test.ts
import { describe, expect, it } from 'vitest';
import { Ease } from './easing';
import {
  sampleTrack,
  sampleTimeline,
  type TimelineDef,
  type Track,
  TimelinePlayer,
} from './timeline';

const track: Track = {
  bone: 'b1',
  property: 'rotation',
  keys: [
    { timeMs: 0, value: 0 },
    { timeMs: 100, value: 10 },
  ],
};

const multiTrack: TimelineDef = {
  name: 'multi',
  durationMs: 100,
  loop: false,
  tracks: [
    { bone: 'b1', property: 'x', keys: [{ timeMs: 0, value: 1 }, { timeMs: 100, value: 2 }] },
    { bone: 'b2', property: 'y', keys: [{ timeMs: 0, value: 3 }, { timeMs: 100, value: 4 }] },
  ],
};

const playerDef = (durationMs: number, loop: boolean): TimelineDef => ({
  name: 'player',
  durationMs,
  loop,
  tracks: [{ bone: 'b1', property: 'rotation', keys: [{ timeMs: 0, value: 0 }, { timeMs: durationMs, value: 100 }] }],
});

describe('sampleTrack', () => {
  it('interpolates linearly between keys', () => {
    expect(sampleTrack(track, 50)).toBe(5);
    expect(sampleTrack(track, 25)).toBe(2.5);
  });

  it('clamps to the first value before the range', () => {
    expect(sampleTrack(track, -50)).toBe(0);
    expect(sampleTrack(track, 0)).toBe(0);
  });

  it('clamps to the last value after the range', () => {
    expect(sampleTrack(track, 100)).toBe(10);
    expect(sampleTrack(track, 200)).toBe(10);
  });

  it('returns the single key value at any time', () => {
    const single: Track = { bone: 'b1', property: 'x', keys: [{ timeMs: 5, value: 7 }] };
    expect(sampleTrack(single, 0)).toBe(7);
    expect(sampleTrack(single, 100)).toBe(7);
  });

  it('honors the left key easing (quadIn at midpoint -> 2.5 for a 0->10 track)', () => {
    const eased: Track = {
      bone: 'b1',
      property: 'rotation',
      keys: [
        { timeMs: 0, value: 0, easing: Ease.quadIn },
        { timeMs: 100, value: 10 },
      ],
    };
    expect(sampleTrack(eased, 50)).toBeCloseTo(2.5, 6);
  });

  it('is continuous at exact key times', () => {
    const three: Track = {
      bone: 'b1',
      property: 'x',
      keys: [
        { timeMs: 0, value: 0 },
        { timeMs: 50, value: 100 },
        { timeMs: 100, value: 0 },
      ],
    };
    expect(sampleTrack(three, 50)).toBe(100);
    expect(sampleTrack(three, 25)).toBe(50);
    expect(sampleTrack(three, 75)).toBe(50);
  });
});

describe('sampleTimeline', () => {
  it('samples every track independently and preserves track order', () => {
    const samples = sampleTimeline(multiTrack, 50);
    expect(samples).toEqual([
      { bone: 'b1', property: 'x', value: 1.5 },
      { bone: 'b2', property: 'y', value: 3.5 },
    ]);
  });

  it('clamps every track before and after the range', () => {
    const before = sampleTimeline(multiTrack, -10);
    const after = sampleTimeline(multiTrack, 200);
    expect(before).toEqual([
      { bone: 'b1', property: 'x', value: 1 },
      { bone: 'b2', property: 'y', value: 3 },
    ]);
    expect(after).toEqual([
      { bone: 'b1', property: 'x', value: 2 },
      { bone: 'b2', property: 'y', value: 4 },
    ]);
  });
});

describe('TimelinePlayer validation', () => {
  it('throws on empty keys', () => {
    expect(() => {
      new TimelinePlayer({
        name: 'bad',
        durationMs: 100,
        loop: false,
        tracks: [{ bone: 'b1', property: 'x', keys: [] }],
      });
    }).toThrow(RangeError);
  });

  it('throws on unsorted keys', () => {
    expect(() => {
      new TimelinePlayer({
        name: 'bad',
        durationMs: 100,
        loop: false,
        tracks: [{ bone: 'b1', property: 'x', keys: [{ timeMs: 50, value: 1 }, { timeMs: 0, value: 0 }] }],
      });
    }).toThrow(RangeError);
  });

  it('throws on duplicate key times', () => {
    expect(() => {
      new TimelinePlayer({
        name: 'bad',
        durationMs: 100,
        loop: false,
        tracks: [{ bone: 'b1', property: 'x', keys: [{ timeMs: 0, value: 0 }, { timeMs: 0, value: 1 }] }],
      });
    }).toThrow(RangeError);
  });

  it('throws on non-positive durationMs', () => {
    expect(() => new TimelinePlayer({ name: 'bad', durationMs: 0, loop: false, tracks: [] })).toThrow(RangeError);
    expect(() => new TimelinePlayer({ name: 'bad', durationMs: -10, loop: false, tracks: [] })).toThrow(RangeError);
    expect(() => new TimelinePlayer({ name: 'bad', durationMs: NaN, loop: false, tracks: [] })).toThrow(RangeError);
  });
});

describe('TimelinePlayer', () => {
  it('runs a non-loop timeline to completion, then returns false', () => {
    const player = new TimelinePlayer(playerDef(100, false));
    const applied: number[] = [];
    expect(player.update(50, (bone, property, value) => {
      applied.push(value);
      expect(bone).toBe('b1');
      expect(property).toBe('rotation');
    })).toBe(true);
    expect(player.finished).toBe(false);
    expect(player.timeMs).toBe(50);
    expect(applied).toEqual([50]);

    expect(player.update(50, (_bone, _property, value) => applied.push(value))).toBe(false);
    expect(player.finished).toBe(true);
    expect(player.timeMs).toBe(100);
    expect(applied).toEqual([50, 100]);

    // Finished timelines keep applying the final pose and stay finished.
    expect(player.update(100, (_bone, _property, value) => applied.push(value))).toBe(false);
    expect(player.finished).toBe(true);
    expect(applied).toEqual([50, 100, 100]);
  });

  it('wraps a looping timeline (3100 ms on a 3000 ms timeline -> 100)', () => {
    const player = new TimelinePlayer(playerDef(3000, true));
    const seen: number[] = [];
    expect(player.update(3100, (_bone, _property, value) => seen.push(value))).toBe(true);
    expect(player.timeMs).toBe(100);
    expect(player.finished).toBe(false);
    expect(seen[0]).toBeCloseTo(10 / 3, 6);

    expect(player.update(6000, (_bone, _property, value) => seen.push(value))).toBe(true);
    expect(player.timeMs).toBe(100);
    expect(player.finished).toBe(false);
  });

  it('play jumps to the given time (clamped)', () => {
    const player = new TimelinePlayer(playerDef(1000, false));
    player.play(500);
    expect(player.timeMs).toBe(500);
    expect(player.finished).toBe(false);

    let sampled = 0;
    player.update(0, () => sampled++);
    expect(sampled).toBe(1);

    player.play(2000);
    expect(player.timeMs).toBe(1000);
    expect(player.finished).toBe(true);

    player.play();
    expect(player.timeMs).toBe(0);
    expect(player.finished).toBe(false);
  });

  it('update(0) emits the current sample without advancing', () => {
    const player = new TimelinePlayer(playerDef(1000, false));
    player.play(250);
    const values: number[] = [];
    player.update(0, (_bone, _property, value) => values.push(value));
    expect(values).toEqual([25]);
    expect(player.timeMs).toBe(250);
    expect(player.finished).toBe(false);
  });

  it('applies exactly one value per track per update, in track order', () => {
    const player = new TimelinePlayer(multiTrack);
    const calls: string[] = [];
    player.update(100, (bone, property, value) => calls.push(`${bone}.${property}=${value}`));
    expect(calls).toEqual(['b1.x=2', 'b2.y=4']);
  });
});
