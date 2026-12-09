// src/game/flow/gameStates.test.ts
// Pure tests: FSM transition table and anticipation detection. No Pixi.
import { describe, expect, it } from 'vitest';
import { GAME_TRANSITIONS, type GameState, hasAnticipation } from './gameStates';
import type { Grid } from '../math/types';

function column(...symbols: readonly string[]): readonly string[] {
  return Object.freeze([...symbols]);
}

function grid(columns: readonly (readonly string[])[]): Grid {
  return Object.freeze([...columns].map((c) => Object.freeze([...c]))) as Grid;
}

describe('GAME_TRANSITIONS', () => {
  it('contains every normative edge', () => {
    const edges: [GameState, GameState][] = [
      ['loading', 'idle'],
      ['idle', 'spinning'],
      ['spinning', 'resolving'],
      ['spinning', 'featureIntro'],
      ['spinning', 'idle'],
      ['resolving', 'featureIntro'],
      ['resolving', 'bigWin'],
      ['resolving', 'idle'],
      ['featureIntro', 'spinning'],
      ['featureIntro', 'idle'],
      ['bigWin', 'idle'],
    ];
    for (const [from, to] of edges) {
      expect(GAME_TRANSITIONS[from]).toContain(to);
    }
  });

  it('rejects representative illegal edges', () => {
    expect(GAME_TRANSITIONS.idle).not.toContain('resolving');
    expect(GAME_TRANSITIONS.bigWin).not.toContain('spinning');
    expect(GAME_TRANSITIONS.spinning).not.toContain('bigWin');
    expect(GAME_TRANSITIONS.loading).not.toContain('spinning');
    expect(GAME_TRANSITIONS.resolving).not.toContain('spinning');
  });

  it('reaches every state from loading', () => {
    const seen = new Set<GameState>(['loading']);
    let frontier: GameState[] = ['loading'];
    while (frontier.length > 0) {
      const next: GameState[] = [];
      for (const state of frontier) {
        for (const target of GAME_TRANSITIONS[state]) {
          if (!seen.has(target)) {
            seen.add(target);
            next.push(target);
          }
        }
      }
      frontier = next;
    }
    expect(seen).toEqual(new Set<GameState>([
      'loading', 'idle', 'spinning', 'resolving', 'featureIntro', 'bigWin',
    ]));
  });
});

describe('hasAnticipation', () => {
  it('is true with exactly two scatters on the first four reels and none on the last', () => {
    const g: Grid = grid([
      column('SCATTER', 'J', 'J'),
      column('J', 'SCATTER', 'J'),
      column('J', 'J', 'J'),
      column('J', 'J', 'J'),
      column('J', 'J', 'J'),
    ]);
    expect(hasAnticipation(g)).toBe(true);
  });

  it('is false when the last reel also carries a scatter', () => {
    const g: Grid = grid([
      column('SCATTER', 'J', 'J'),
      column('J', 'SCATTER', 'J'),
      column('J', 'J', 'J'),
      column('J', 'J', 'J'),
      column('SCATTER', 'J', 'J'),
    ]);
    expect(hasAnticipation(g)).toBe(false);
  });

  it('is false with three scatters total (reels 1, 3 and 5)', () => {
    const g: Grid = grid([
      column('SCATTER', 'J', 'J'),
      column('J', 'J', 'J'),
      column('SCATTER', 'J', 'J'),
      column('J', 'J', 'J'),
      column('SCATTER', 'J', 'J'),
    ]);
    expect(hasAnticipation(g)).toBe(false);
  });

  it('is false with only one scatter on the first four reels', () => {
    const g: Grid = grid([
      column('SCATTER', 'J', 'J'),
      column('J', 'J', 'J'),
      column('J', 'J', 'J'),
      column('J', 'J', 'J'),
      column('J', 'J', 'J'),
    ]);
    expect(hasAnticipation(g)).toBe(false);
  });
});
