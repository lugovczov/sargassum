// src/game/view/BigWinOverlay.ts
// Big / mega / epic win overlay: tier label, win amount, timed auto-resolve
// and tap-to-skip. No timers — the resolve deadline is tracked against
// performance.now() via an animation-frame loop, which the page's lifecycle
// owns; GameScreen drives nothing here.
import { Container, Graphics, Text } from 'pixi.js';
import { formatCredits } from '../../core/format';
import type { WinTier } from './winTiers';

const TIER_LABEL: Record<Exclude<WinTier, 'none'>, string> = {
  big: 'BIG WIN',
  mega: 'MEGA WIN',
  epic: 'EPIC WIN',
};

const BASE_DURATION_MS = 2600;
const TURBO_DURATION_MS = 1200;

/** Big / mega / epic win overlay: tier label, win amount, timed auto-resolve and tap-to-skip. */
export class BigWinOverlay extends Container {
  private readonly backdrop: Graphics;
  private readonly panel: Graphics;
  private readonly tierText: Text;
  private readonly winText: Text;
  private settled = false;
  private settle = () => {};
  private ready: Promise<void> = Promise.resolve();
  private frameId: number | null = null;
  private deadline = 0;

  constructor() {
    super({ label: 'big-win-overlay' });
    this.visible = false;
    this.eventMode = 'static';

    this.backdrop = new Graphics()
      .rect(0, 0, 1280, 720)
      .fill({ color: 0x000000, alpha: 0.7 });
    this.addChild(this.backdrop);

    this.panel = new Graphics()
      .roundRect(140, 260, 1000, 200, 24)
      .fill({ color: 0x0b1a24, alpha: 0.95 })
      .stroke({ width: 2, color: 0xffe9b0, alpha: 0.9 });
    this.addChild(this.panel);

    this.tierText = new Text({
      text: '',
      style: { fontFamily: 'Georgia, serif', fontSize: 56, fill: 0xffe9b0, fontWeight: '700' },
    });
    this.tierText.anchor.set(0.5);
    this.tierText.position.set(640, 320);
    this.panel.addChild(this.tierText);

    this.winText = new Text({
      text: '',
      style: { fontFamily: 'Georgia, serif', fontSize: 40, fill: 0xffffff },
    });
    this.winText.anchor.set(0.5);
    this.winText.position.set(640, 390);
    this.panel.addChild(this.winText);

    this.on('pointertap', () => this.skip());
  }

  /**
   * Shows the overlay. Resolves after the animation, or immediately when
   * tapped/skipped.
   */
  show(tier: Exclude<WinTier, 'none'>, winMicro: number, options: { turbo: boolean }): Promise<void> {
    this.settled = false;
    this.ready = new Promise<void>((resolve) => {
      this.settle = resolve;
    });
    this.tierText.text = TIER_LABEL[tier];
    this.winText.text = formatCredits(winMicro);
    this.deadline = this.nowMs() + (options.turbo ? TURBO_DURATION_MS : BASE_DURATION_MS);
    this.visible = true;
    this.startLoop();
    return this.ready;
  }

  /** Hides the overlay and settles any in-flight show() promise. */
  hide(): void {
    this.visible = false;
    this.stopLoop();
    // Settle any in-flight show() so callers (teardown) are never left hanging.
    if (!this.settled) {
      this.settled = true;
      this.settle();
    }
  }

  override destroy(): void {
    this.hide();
    super.destroy({ children: true, texture: false, textureSource: false });
  }

  private skip(): void {
    if (this.settled) {
      return;
    }
    this.settled = true;
    this.settle();
    this.hide();
  }

  private startLoop(): void {
    this.stopLoop();
    this.tick();
  }

  private tick(): void {
    this.frameId = null;
    if (this.settled) {
      return;
    }
    if (this.nowMs() >= this.deadline) {
      this.settled = true;
      this.settle();
      this.hide();
      return;
    }
    if (typeof requestAnimationFrame !== 'undefined') {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private stopLoop(): void {
    if (this.frameId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.frameId);
    }
    this.frameId = null;
  }

  private nowMs(): number {
    return typeof performance !== 'undefined' ? performance.now() : 0;
  }
}
