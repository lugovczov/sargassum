// src/game/view/hud/Hud.ts
import { Container, Graphics, Text } from 'pixi.js';
import { Tween, TweenManager } from '../../../core/tween';
import { Ease } from '../../../core/easing';
import { formatCredits } from '../../../core/format';
import { BET_COIN_LEVELS } from '../../math/config';
import { buildHudModel, type HudModel, type HudModelInput } from './hudModel';
import { Button } from './Button';
import { PaytableModal } from './PaytableModal';
import { COLORS, FONTS } from './uiTheme';

export interface HudCallbacks {
  readonly onSpin: () => void;
  readonly onBetChange: (coins: number) => void;
  readonly onTurboToggle: () => void;
  readonly onAutoplay: (count: 0 | 25 | 50 | 100) => void;
  readonly onSoundToggle: () => void;
  readonly onInfoOpen: () => void;
}

export interface HudState extends HudModelInput {
  readonly fps: number;
  readonly muted: boolean;
}

const PANEL_ALPHA = 0.92;
const PANEL_STROKE_ALPHA = 0.6;
const BAR_ALPHA = 0.97;

/**
 * The control surface: status panels, buttons, win roll-up and paytable
 * modal. Pure presentation — it only formats (via buildHudModel) and emits
 * callbacks; it never mutates game state.
 */
export class Hud extends Container {
  private readonly callbacks: HudCallbacks;
  private readonly tweens: TweenManager | null;
  private lastModel: HudModel | null = null;
  private state: HudState | null = null;
  private winTween: Tween<{ v: number }> | null = null;

  private readonly balanceValue: Text;
  private readonly winValue: Text;
  private readonly betValue: Text;
  private readonly fsBadgeBg: Graphics;
  private readonly fsValue: Text;
  private readonly fpsText: Text;
  private readonly spinButton: Button;
  private readonly betMinus: Button;
  private readonly betPlus: Button;
  private readonly turboButton: Button;
  private readonly autoButton: Button;
  private readonly soundButton: Button;
  private readonly modal_: PaytableModal;

  constructor(callbacks: HudCallbacks, tweens?: TweenManager) {
    super({ label: 'hud' });
    this.callbacks = callbacks;
    this.tweens = tweens ?? null;

    this.addChild(this.addText('Sargassum Fortune', 40, 38, 30, COLORS.gold, 0, FONTS.display));

    const balancePanel = this.panel(948, 24, 292, 64);
    this.addChild(balancePanel);
    this.addChild(this.caption('BALANCE', 964, 38, 12, COLORS.textDim));
    this.balanceValue = this.addText('', 964, 58, 24, COLORS.text);

    const winPanel = this.panel(520, 24, 240, 64);
    this.addChild(winPanel);
    this.addChild(this.caption('WIN', 640, 38, 12, COLORS.textDim, 0.5));
    this.winValue = this.addText('', 640, 58, 24, COLORS.gold, 0.5);

    this.fsBadgeBg = new Graphics()
      .roundRect(490, 86, 300, 36, 18)
      .fill({ color: COLORS.panel, alpha: PANEL_ALPHA })
      .stroke({ width: 2, color: COLORS.teal, alpha: 0.8 });
    this.fsBadgeBg.visible = false;
    this.addChild(this.fsBadgeBg);
    this.fsValue = this.addText('', 640, 104, 16, COLORS.teal, 0.5);

    const bar = this.panel(24, 606, 1232, 96, 20, BAR_ALPHA);
    this.addChild(bar);

    // Bet stepper: buttons flank the amount with clear gaps; bar centre y=654.
    this.betMinus = new Button({ label: '\u2212', width: 48, height: 52, variant: 'ghost', fontSize: 22 });
    this.betMinus.position.set(44, 628);
    this.addChild(this.betMinus);
    this.betPlus = new Button({ label: '+', width: 48, height: 52, variant: 'ghost', fontSize: 22 });
    this.betPlus.position.set(216, 628);
    this.addChild(this.betPlus);
    this.betValue = this.addText('', 154, 654, 20, COLORS.text, 0.5);
    this.betValue.anchor.set(0.5, 0.5); // vertically centred on the bar, not hung below y=654

    this.spinButton = new Button({ label: 'SPIN', width: 220, height: 72, variant: 'primary' });
    this.spinButton.position.set(530, 618);
    this.addChild(this.spinButton);

    // Right cluster inside the bar (24..1256): 4x80 + 3x10 gaps, right edge 1240.
    this.turboButton = new Button({ label: 'TURBO', width: 80, height: 64, variant: 'toggle', fontSize: 13 });
    this.turboButton.position.set(890, 622);
    this.addChild(this.turboButton);
    this.autoButton = new Button({ label: 'AUTO', width: 80, height: 64, variant: 'ghost', fontSize: 13 });
    this.autoButton.position.set(980, 622);
    this.addChild(this.autoButton);
    const infoButton = new Button({ label: 'INFO', width: 80, height: 64, variant: 'ghost', fontSize: 13 });
    infoButton.position.set(1070, 622);
    this.addChild(infoButton);
    this.soundButton = new Button({ label: 'SOUND', width: 80, height: 64, variant: 'ghost', fontSize: 13 });
    this.soundButton.position.set(1160, 622);
    this.addChild(this.soundButton);

    this.fpsText = this.addText('FPS 0', 1240, 20, 12, COLORS.textDim);
    this.fpsText.anchor.set(1, 0);
    this.fpsText.position.set(1240, 20);
    this.fpsText.visible = false;

    this.modal_ = new PaytableModal({ onClose: () => this.modal_.close() });
    this.addChild(this.modal_);

    infoButton.onPress(() => this.modal_.open());
    this.spinButton.onPress(() => this.callbacks.onSpin());
    this.betMinus.onPress(() => this.requestBetChange(-1));
    this.betPlus.onPress(() => this.requestBetChange(1));
    this.turboButton.onPress(() => this.callbacks.onTurboToggle());
    this.autoButton.onPress(() => this.requestAutoplayCycle());
    this.soundButton.onPress(() => this.callbacks.onSoundToggle());
  }

  /** The paytable modal owned by this HUD; exposed so the shell can gate input on it. */
  get modal(): PaytableModal {
    return this.modal_;
  }

  private panel(x: number, y: number, w: number, h: number, radius = 18, alpha = PANEL_ALPHA): Graphics {
    return new Graphics()
      .roundRect(x, y, w, h, radius)
      .fill({ color: COLORS.panel, alpha })
      .stroke({ width: 1, color: COLORS.panelStroke, alpha: PANEL_STROKE_ALPHA });
  }

  private caption(text: string, x: number, y: number, size: number, fill: number, anchorX = 0): Text {
    const t = new Text({ text, style: { fontSize: size, fill, fontFamily: FONTS.ui } });
    t.anchor.set(anchorX, 0);
    t.position.set(x, y);
    return t;
  }

  private addText(text: string, x: number, y: number, size: number, fill: number, anchorX = 0, fontFamily?: string): Text {
    const t = new Text({ text, style: { fontSize: size, fill, fontFamily: fontFamily ?? FONTS.ui } });
    t.anchor.set(anchorX, 0);
    t.position.set(x, y);
    this.addChild(t);
    return t;
  }

  private requestBetChange(dir: number): void {
    const s = this.state;
    if (!s) {
      return;
    }
    const i = BET_COIN_LEVELS.indexOf(s.betCoins);
    if (i < 0) {
      return;
    }
    const j = i + dir;
    if (j < 0 || j >= BET_COIN_LEVELS.length) {
      return;
    }
    const level = BET_COIN_LEVELS[j];
    if (level === undefined) {
      return;
    }
    this.callbacks.onBetChange(level);
  }

  private requestAutoplayCycle(): void {
    const s = this.state;
    if (!s) {
      return;
    }
    let next: 0 | 25 | 50 | 100;
    if (s.autoplayRemaining === 0) {
      next = 25;
    } else if (s.autoplayRemaining === 25) {
      next = 50;
    } else if (s.autoplayRemaining === 50) {
      next = 100;
    } else {
      next = 0;
    }
    this.callbacks.onAutoplay(next);
  }

  /**
   * Diffs strings before assigning Text.text so idle frames don't churn the renderer.
   */
  update(state: HudState): void {
    this.state = state;
    const model = buildHudModel(state);
    const last = this.lastModel;
    const set = (target: Text, value: string): void => {
      if (target.text !== value) {
        target.text = value;
      }
    };

    if (!last) {
      set(this.balanceValue, model.balanceText);
      set(this.winValue, model.winText);
      set(this.betValue, model.betText);
      this.spinButton.setLabel(model.spinLabel);
      this.fsValue.text = model.freeSpinsText ?? '';
    } else {
      if (model.balanceText !== last.balanceText) {
        this.balanceValue.text = model.balanceText;
      }
      if (model.winText !== last.winText) {
        this.winValue.text = model.winText;
      }
      if (model.betText !== last.betText) {
        this.betValue.text = model.betText;
      }
      if (model.spinLabel !== last.spinLabel) {
        this.spinButton.setLabel(model.spinLabel);
      }
      if (model.freeSpinsText !== last.freeSpinsText) {
        this.fsValue.text = model.freeSpinsText ?? '';
      }
    }

    this.spinButton.setEnabled(state.spinEnabled);
    const levelIndex = BET_COIN_LEVELS.indexOf(state.betCoins);
    this.betMinus.setEnabled(levelIndex > 0);
    this.betPlus.setEnabled(levelIndex >= 0 && levelIndex < BET_COIN_LEVELS.length - 1);

    this.turboButton.setActive(state.turbo);
    this.autoButton.setActive(state.autoplayRemaining > 0);
    this.soundButton.setActive(state.muted);

    const fsShow = state.freeSpinsRemaining > 0;
    if (this.fsBadgeBg.visible !== fsShow) {
      this.fsBadgeBg.visible = fsShow;
    }
    if (fsShow) {
      this.fsValue.text = model.freeSpinsText ?? '';
    }

    const fps = `FPS ${Math.round(state.fps)}`;
    if (this.fpsText.text !== fps) {
      this.fpsText.text = fps;
    }
    this.fpsText.visible = state.fps > 0;

    this.lastModel = model;
  }

  /** Rolls the WIN readout from `fromMicro` to `toMicro`. Resolves when the tween ends. With no TweenManager the value is set immediately. */
  rollWin(fromMicro: number, toMicro: number, durationMs: number): Promise<void> {
    if (!this.tweens) {
      this.setWin(toMicro);
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      const proxy = { v: fromMicro };
      const tweens = this.tweens;
      if (!tweens) {
        // Unreachable: guarded above, but keeps the closure null-safe.
        this.setWin(toMicro);
        resolve();
        return;
      }
      this.winTween?.kill();
      this.winTween = tweens.add(new Tween<{ v: number }>(proxy, { v: toMicro }, {
        durationMs,
        easing: Ease.quadOut,
        onUpdate: () => this.setWin(Math.round(proxy.v)),
        onComplete: () => {
          this.setWin(toMicro);
          this.winTween = null;
          resolve();
        },
      }));
    });
  }

  setWin(micro: number): void {
    this.winValue.text = formatCredits(micro);
  }

  /** Writes to the DOM live region (#a11y-status) when present. Never throws in Node/tests. */
  announce(text: string): void {
    if (typeof document === 'undefined') {
      return;
    }
    const el = document.getElementById('a11y-status');
    if (el) {
      el.textContent = text;
    }
  }

  override destroy(): void {
    this.winTween?.kill();
    this.winTween = null;
    super.destroy({ children: true, texture: false, textureSource: false });
  }
}
