// src/game/view/ReelSet.ts
// Five ReelView columns driven by the scroll math; staggers reel starts and
// groups win positions by column for highlight/dim. Presentation only — no
// game-state imports.
import { Container, Graphics, type Texture } from 'pixi.js';
import type { Position, SymbolId } from '../math/types';
import type { TweenManager } from '../../core/tween';
import { planReelTiming } from './scroll';
import { ReelView } from './ReelView';

export interface ReelSetDeps {
  readonly textures: ReadonlyMap<SymbolId, Texture>;
  readonly glowTexture: Texture;
  readonly strips: readonly (readonly SymbolId[])[];
  readonly tweens: TweenManager;
  readonly cellWidth: number;
  readonly cellHeight: number;
  readonly gap: number;
  readonly boardWidth: number;
  readonly boardHeight: number;
}

export class ReelSet extends Container {
  private readonly reels: ReelView[] = [];
  private readonly boardWidthValue: number;
  private readonly boardHeightValue: number;

  constructor(deps: ReelSetDeps) {
    super();
    this.boardWidthValue = deps.boardWidth;
    this.boardHeightValue = deps.boardHeight;

    // Centred board panel behind all columns (the casino reel window).
    const panel = new Graphics()
      .roundRect(-14, -14, deps.boardWidth + 28, deps.boardHeight + 28, 20)
      .fill({ color: 0x07202e, alpha: 0.88 })
      .stroke({ width: 3, color: 0x2fa8a0, alpha: 0.95 });
    this.addChild(panel);

    for (let col = 0; col < deps.strips.length; col++) {
      const strip = deps.strips[col];
      if (!strip) {
        throw new Error(`ReelSet: missing strip for column ${col}`);
      }
      const reel = new ReelView({
        textures: deps.textures,
        glowTexture: deps.glowTexture,
        strip,
        tweens: deps.tweens,
        cellWidth: deps.cellWidth,
        cellHeight: deps.cellHeight,
      });
      reel.position.set(col * (deps.cellWidth + deps.gap), 0);
      this.addChild(reel);
      this.reels.push(reel);
    }
  }

  /** Instantly shows the given stops (initial state, teardown, replay). */
  setStops(stops: readonly number[]): void {
    if (stops.length !== this.reels.length) {
      throw new Error(`ReelSet: expected ${this.reels.length} stops, got ${stops.length}`);
    }
    for (let col = 0; col < this.reels.length; col++) {
      const reel = this.reels[col];
      if (!reel) {
        throw new Error(`ReelSet: missing reel at column ${col}`);
      }
      const stop = stops[col];
      if (stop === undefined) {
        throw new Error(`ReelSet: missing stop at index ${col}`);
      }
      reel.setStop(stop);
    }
  }

  /**
   * Spins all reels to `stops`; resolves when the last reel settles.
   * Reel starts are staggered by planReelTiming; turbo reels do not bounce.
   */
  spin(stops: readonly number[], options: { turbo: boolean; anticipation?: boolean; onReelStop?: (col: number) => void }): Promise<void> {
    const promises: Promise<void>[] = [];
    for (let col = 0; col < this.reels.length; col++) {
      const reel = this.reels[col];
      if (!reel) {
        throw new Error(`ReelSet: missing reel at column ${col}`);
      }
      const stop = stops[col];
      if (stop === undefined) {
        throw new Error(`ReelSet: missing stop at index ${col}`);
      }
      const timing = planReelTiming(col, options);
      promises.push(
        reel.spinTo(stop, {
          durationMs: timing.durationMs,
          delayMs: timing.delayMs,
          bounce: !options.turbo,
          onStop: () => options.onReelStop?.(col),
        })
      );
    }
    return Promise.all(promises).then(() => {
      // All reels settled.
    });
  }

  /** Glows cells; pass null to clear. */
  highlight(positions: readonly Position[] | null): void {
    const byCol = this.groupByColumn(positions);
    for (let col = 0; col < this.reels.length; col++) {
      const reel = this.reels[col];
      if (!reel) {
        throw new Error(`ReelSet: missing reel at column ${col}`);
      }
      reel.highlight(byCol.get(col) ?? null);
    }
  }

  /** Dims everything except `positions`; pass null to restore. */
  dimExcept(positions: readonly Position[] | null): void {
    const byCol = this.groupByColumn(positions);
    for (let col = 0; col < this.reels.length; col++) {
      const reel = this.reels[col];
      if (!reel) {
        throw new Error(`ReelSet: missing reel at column ${col}`);
      }
      reel.dimTo(byCol.get(col) ?? null);
    }
  }

  get boardWidth(): number {
    return this.boardWidthValue;
  }

  get boardHeight(): number {
    return this.boardHeightValue;
  }

  override destroy(): void {
    for (const reel of this.reels) {
      reel.destroy();
    }
    super.destroy({ children: true, texture: false, textureSource: false });
  }

  private groupByColumn(positions: readonly Position[] | null): Map<number, number[]> {
    const byCol = new Map<number, number[]>();
    if (positions !== null) {
      for (const position of positions) {
        const rows = byCol.get(position.col);
        if (rows) {
          rows.push(position.row);
        } else {
          byCol.set(position.col, [position.row]);
        }
      }
    }
    return byCol;
  }
}
