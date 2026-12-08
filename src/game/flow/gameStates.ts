// src/game/flow/gameStates.ts
// Finite-state machine for the game session plus the pure anticipation
// detector. All transitions happen through StateMachine.go(); state is never
// assigned directly.
import type { TransitionMap } from '../../core/fsm';
import type { Grid } from '../math/types';

export type GameState = 'loading' | 'idle' | 'spinning' | 'resolving' | 'featureIntro' | 'bigWin';

/** Legal FSM transitions: loading → idle → spinning → {resolving|idle}, resolving → {featureIntro|bigWin|idle}, featureIntro → {spinning|idle}, bigWin → idle. */
export const GAME_TRANSITIONS: TransitionMap<GameState> = {
  loading: ['idle'],
  idle: ['spinning'],
  spinning: ['resolving', 'featureIntro', 'idle'],
  resolving: ['featureIntro', 'bigWin', 'idle'],
  featureIntro: ['spinning', 'idle'],
  bigWin: ['idle'],
} as const;

/** Two scatters on the first four reels and none on the last → anticipation. */
export function hasAnticipation(grid: Grid): boolean {
  let scatterCount = 0;
  for (let col = 0; col < 4; col++) {
    const column = grid[col];
    if (!column) {
      continue;
    }
    for (let row = 0; row < column.length; row++) {
      if (column[row] === 'SCATTER') {
        scatterCount++;
      }
    }
  }
  const lastColumn = grid[4];
  const lastHasScatter = lastColumn !== undefined && lastColumn.includes('SCATTER');
  return scatterCount === 2 && !lastHasScatter;
}
