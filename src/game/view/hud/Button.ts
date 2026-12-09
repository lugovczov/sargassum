// src/game/view/hud/Button.ts
import { Container, Graphics, Rectangle, Text } from 'pixi.js';
import { COLORS, FONTS } from './uiTheme';

export type ButtonVariant = 'primary' | 'ghost' | 'toggle';

export interface ButtonOptions {
  readonly label: string;
  readonly width: number;
  readonly height: number;
  readonly fontSize?: number;
  readonly variant?: ButtonVariant;
}

const RADIUS = 12;
const DEFAULT_FONT_SIZE = 20;
const PRESSED_Y_OFFSET = 2;
const PRESSED_ALPHA = 0.9;
const HOVER_STROKE_WIDTH = 3;
const DISABLED_ALPHA = 0.4;

const VARIANT_FILL: Record<ButtonVariant, number> = {
  primary: COLORS.gold,
  ghost: COLORS.panel,
  toggle: COLORS.teal,
};
const VARIANT_STROKE: Record<ButtonVariant, number> = {
  primary: COLORS.gold,
  ghost: COLORS.panelStroke,
  toggle: COLORS.teal,
};
const VARIANT_TEXT: Record<ButtonVariant, number> = {
  primary: COLORS.bg,
  ghost: COLORS.text,
  toggle: COLORS.bg,
};
/** Active fill for toggles (only meaningful for the 'toggle' variant). */
const ACTIVE_FILL = COLORS.gold;

/**
 * Pixi button with three variants, press visual (y +2, alpha 0.9), disabled
 * state (alpha 0.4, no pointer events), and optional toggle state. Handlers
 * fire on pointerdown; activate() triggers them programmatically (keyboard
 * shortcuts). All listeners are removed in destroy().
 */
export class Button extends Container {
  private readonly bg: Graphics;
  private readonly labelText: Text;
  private readonly buttonWidth: number;
  private readonly buttonHeight: number;
  private readonly variant: ButtonVariant;
  private readonly handlers = new Set<() => void>();
  private readonly boundOnDown = this.onPointerDown.bind(this);
  private readonly boundOnUpOut = this.onPointerUpOut.bind(this);
  private readonly boundOnOut = this.onPointerOut.bind(this);
  private readonly boundOnOver = this.onPointerOver.bind(this);
  private enabled = true;
  private active = false;
  private pressed = false;
  private hovered = false;

  constructor(options: ButtonOptions) {
    super({ label: `button:${options.label}` });

    this.buttonWidth = options.width;
    this.buttonHeight = options.height;
    this.variant = options.variant ?? 'ghost';

    this.eventMode = 'static';
    this.cursor = 'pointer';
    this.hitArea = new Rectangle(0, 0, this.buttonWidth, this.buttonHeight);

    this.bg = new Graphics();
    this.addChild(this.bg);

    this.labelText = new Text({
      text: options.label,
      style: {
        fontSize: options.fontSize ?? DEFAULT_FONT_SIZE,
        fill: VARIANT_TEXT[this.variant],
        fontFamily: FONTS.ui,
      },
    });
    this.labelText.anchor.set(0.5, 0.5);
    this.labelText.position.set(this.buttonWidth / 2, this.buttonHeight / 2);
    this.addChild(this.labelText);

    this.drawBg();

    this.on('pointerdown', this.boundOnDown);
    this.on('pointerup', this.boundOnUpOut);
    this.on('pointerout', this.boundOnOut);
    this.on('pointerover', this.boundOnOver);
  }

  private drawBg(): void {
    this.bg.clear()
      .roundRect(0, 0, this.buttonWidth, this.buttonHeight, RADIUS)
      .fill({
        color: this.active ? ACTIVE_FILL : VARIANT_FILL[this.variant],
        alpha: this.enabled ? 1 : DISABLED_ALPHA,
      })
      .stroke({ width: this.hovered && this.enabled ? HOVER_STROKE_WIDTH : 1, color: VARIANT_STROKE[this.variant], alpha: this.hovered && this.enabled ? 1 : 0.8 });
  }

  /** Enable/disable the button. Disabled buttons draw at alpha 0.4 and never emit. */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      if (this.pressed) { this.pressed = false; this.position.y -= PRESSED_Y_OFFSET; this.bg.alpha = 1; }
      this.hovered = false;
    }
    this.eventMode = enabled ? 'static' : 'none';
    this.alpha = enabled ? 1 : DISABLED_ALPHA;
    this.drawBg();
  }

  /** Visual on/off state for toggles (does not change enabled). */
  setActive(active: boolean): void {
    if (this.active === active) {
      return;
    }
    this.active = active;
    this.drawBg();
  }

  /** Replaces the button's label text. */
  setLabel(text: string): void {
    this.labelText.text = text;
  }

  /** Registers a press handler (fires on pointerdown and activate()); returns unsubscribe. */
  onPress(handler: () => void): () => void {
    this.handlers.add(handler);
    return () => {
      this.handlers.delete(handler);
    };
  }

  /** Programmatic activation (keyboard shortcuts). No-op when disabled. */
  activate(): void {
    if (!this.enabled) {
      return;
    }
    this.fire();
  }

  private onPointerDown(): void {
    if (!this.enabled) {
      return;
    }
    // Guarded by `pressed`: Pixi can fire pointerout + pointerup for one press,
    // and an unguarded -2 on each made buttons drift upward on every click.
    if (!this.pressed) {
      this.pressed = true;
      this.position.y += PRESSED_Y_OFFSET;
      this.bg.alpha = PRESSED_ALPHA;
    }
    this.fire();
  }

  private onPointerUpOut(): void {
    if (this.pressed) {
      this.pressed = false;
      this.position.y -= PRESSED_Y_OFFSET;
      this.bg.alpha = 1;
    }
    this.drawBg();
  }

  private onPointerOut(): void {
    this.hovered = false;
    this.onPointerUpOut();
  }

  private onPointerOver(): void {
    if (!this.enabled || this.hovered) {
      return;
    }
    this.hovered = true; // visual only: thicker/brighter stroke, never moves position
    this.drawBg();
  }

  private fire(): void {
    for (const handler of [...this.handlers]) {
      handler();
    }
  }

  override destroy(): void {
    this.off('pointerdown', this.boundOnDown);
    this.off('pointerup', this.boundOnUpOut);
    this.off('pointerout', this.boundOnOut);
    this.off('pointerover', this.boundOnOver);
    this.handlers.clear();
    super.destroy({ children: true, texture: false, textureSource: false });
  }
}
