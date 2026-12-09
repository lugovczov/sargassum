// src/game/view/ReelView.ts
// One reel column: four-sprite scrolling window, non-scrolling glow layer,
// spin animation with landing bounce, win highlight/dim. Pure presentation
// layer — all numbers come from the injected TweenManager and scroll math.
import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import type { SymbolId } from '../math/types';
import { Tween, TweenManager } from '../../core/tween';
import { Ease } from '../../core/easing';
import { planScroll, scrollFrame, wrapIndex } from './scroll';

export interface ReelViewDeps {
  readonly textures: ReadonlyMap<SymbolId, Texture>;
  readonly glowTexture: Texture;
  readonly strip: readonly SymbolId[];
  readonly tweens: TweenManager;
  readonly cellWidth: number;
  readonly cellHeight: number;
}

const ROW_COUNT = 3;
const SPARE_SPRITE_INDEX = ROW_COUNT;
const BOUNCE_DURATION_MS = 110;
const BOUNCE_DISTANCE_PX = 10;
// The fourth (spare) sprite sits just below the window while it is off-screen;
// only draw it once the scroll has a fractional offset worth showing.
const SPARE_VISIBLE_FRAC_THRESHOLD = 0.001;

type SpinHandle = {
  resolve: () => void;
  main: Tween<{ t: number }>;
  bounce?: Tween<{ y: number }>;
};

export class ReelView extends Container {
  private readonly textures: ReadonlyMap<SymbolId, Texture>;
  private readonly strip: readonly SymbolId[];
  private readonly cellWidth: number;
  private readonly cellHeight: number;
  private readonly tweens: TweenManager;
  private readonly content = new Container();
  private readonly glowLayer = new Container();
  private readonly sprites: Sprite[] = [];
  private readonly glowSprites: Sprite[] = [];
  private currentStopValue = 0;
  private active: SpinHandle | null = null;

  constructor(deps: ReelViewDeps) {
    super();
    this.textures = deps.textures;
    this.strip = deps.strip;
    this.cellWidth = deps.cellWidth;
    this.cellHeight = deps.cellHeight;
    this.tweens = deps.tweens;

    // Glow sits behind the scrolling content and must not move with it.
    this.addChild(this.glowLayer);
    this.addChild(this.content);

    // Cell backplates: opaque centred block so the reel window is visible even
    // before symbols land. No Graphics mask: an unparented mask sits at canvas
    // origin and clips reels at BOARD_X>0 entirely (see smoke.png).
    const plates = new Graphics();
    for (let j = 0; j < ROW_COUNT; j++) {
      plates
        .roundRect(2, j * this.cellHeight + 2, this.cellWidth - 4, this.cellHeight - 4, 12)
        .fill({ color: 0x0b2f3d, alpha: 0.92 })
        .stroke({ width: 2, color: 0x1e6f7a, alpha: 0.9 });
    }
    this.addChildAt(plates, 0); // behind glow+sprites, else opaque plates hide symbols

    for (let j = 0; j < ROW_COUNT + 1; j++) {
      const sprite = new Sprite(this.textureFor(this.symbolAt(wrapIndex(j, this.strip.length))));
      sprite.anchor.set(0, 0);
      this.content.addChild(sprite);
      this.sprites.push(sprite);
    }

    for (let j = 0; j < ROW_COUNT; j++) {
      const glow = new Sprite(deps.glowTexture);
      glow.anchor.set(0.5, 0);
      glow.position.set(this.cellWidth / 2, j * this.cellHeight);
      glow.alpha = 0;
      glow.blendMode = 'add';
      this.glowLayer.addChild(glow);
      this.glowSprites.push(glow);
    }

    this.setStop(0);
  }

  /** Index of the stop currently displayed at the top row. */
  get currentStop(): number {
    return this.currentStopValue;
  }

  /** Instantly shows the window for `stop` (no animation). */
  setStop(stop: number): void {
    this.currentStopValue = stop;
    const stripLength = this.strip.length;
    for (let j = 0; j < ROW_COUNT; j++) {
      const sprite = this.sprites[j];
      if (!sprite) {
        continue;
      }
      sprite.texture = this.textureFor(this.symbolAt(wrapIndex(stop + j, stripLength)));
      sprite.position.set((this.cellWidth - sprite.texture.width) / 2, j * this.cellHeight + 4);
      sprite.alpha = 1;
    }
    const spare = this.sprites[SPARE_SPRITE_INDEX];
    if (spare) {
      spare.visible = false;
    }
    this.content.y = 0;
  }

  /**
   * Animates from `currentStop` to `stop`; resolves after the bounce.
   * `onStop` fires once the reel has settled (after bounce, or immediately
   * without bounce). Cancel safety: a later spinTo kills this tween and
   * resolves this promise without firing `onStop`.
   */
  spinTo(stop: number, options: { durationMs: number; delayMs: number; bounce: boolean; onStop?: () => void }): Promise<void> {
    if (this.active) {
      this.active.main.kill();
      if (this.active.bounce) {
        this.active.bounce.kill();
      }
      this.active.resolve();
      this.active = null;
    }

    const stripLength = this.strip.length;
    const plan = planScroll({
      startStop: this.currentStopValue,
      endStop: stop,
      stripLength,
      durationMs: options.durationMs,
    });

    return new Promise<void>((resolve) => {
      const progressProxy = { t: 0 };
      const main = this.tweens.add(
        new Tween<{ t: number }>(progressProxy, { t: 1 }, {
          durationMs: plan.durationMs,
          delayMs: options.delayMs,
          easing: Ease.cubicOut,
          onUpdate: (progress) => {
            const { base, frac } = scrollFrame(plan, this.currentStopValue, stripLength, progress);
            for (let j = 0; j < this.sprites.length; j++) {
              const sprite = this.sprites[j];
              if (!sprite) {
                continue;
              }
              sprite.texture = this.textureFor(this.symbolAt(wrapIndex(base + j, stripLength)));
              sprite.position.set((this.cellWidth - sprite.texture.width) / 2, (j - frac) * this.cellHeight + 4);
              sprite.visible = j < ROW_COUNT || frac > SPARE_VISIBLE_FRAC_THRESHOLD;
            }
          },
          onComplete: () => {
            this.currentStopValue = stop;
            this.setStop(stop);
            if (options.bounce) {
              const yProxy = { y: 0 };
              const bounce = this.tweens.add(
                new Tween<{ y: number }>(yProxy, { y: BOUNCE_DISTANCE_PX }, {
                  durationMs: BOUNCE_DURATION_MS,
                  repeat: 1,
                  yoyo: true,
                  easing: Ease.quadOut,
                  onUpdate: (y) => {
                    this.content.y = y;
                  },
              onComplete: () => {
                this.active = null;
                options.onStop?.();
                resolve();
              },
            })
          );
          this.active = { resolve, main, bounce };
        } else {
          this.active = null;
          options.onStop?.();
          resolve();
        }
          },
        })
      );
      this.active = { resolve, main };
    });
  }

  /** Shows a glow behind the given rows (null clears). */
  highlight(rows: readonly number[] | null): void {
    for (let j = 0; j < ROW_COUNT; j++) {
      const glow = this.glowSprites[j];
      if (!glow) {
        continue;
      }
      glow.alpha = rows !== null && rows.indexOf(j) >= 0 ? 0.55 : 0;
    }
  }

  /** Dims non-highlighted cells when `rows` is provided; null restores alpha. */
  dimTo(rows: readonly number[] | null): void {
    for (let j = 0; j < ROW_COUNT; j++) {
      const sprite = this.sprites[j];
      if (!sprite) {
        continue;
      }
      sprite.alpha = rows !== null && rows.indexOf(j) >= 0 ? 1 : 0.45;
    }
  }

  override destroy(): void {
    if (this.active) {
      this.active.main.kill();
      if (this.active.bounce) {
        this.active.bounce.kill();
      }
      this.active.resolve();
      this.active = null;
    }
    super.destroy({ children: true, texture: false, textureSource: false });
  }

  private textureFor(symbol: SymbolId): Texture {
    const texture = this.textures.get(symbol);
    if (!texture) {
      throw new Error(`ReelView: missing texture for symbol ${symbol}`);
    }
    return texture;
  }

  private symbolAt(index: number): SymbolId {
    const symbol = this.strip[index];
    if (symbol === undefined) {
      throw new Error(`ReelView: strip missing symbol at index ${index}`);
    }
    return symbol;
  }
}
