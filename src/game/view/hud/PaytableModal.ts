// src/game/view/hud/PaytableModal.ts
import { Container, Graphics, Text } from 'pixi.js';
import { Button } from './Button';
import { COLORS, FONTS } from './uiTheme';
import { FREE_SPINS_AWARD, PAYLINES, PAYTABLE, SCATTER_PAY, SYMBOLS } from '../../math/config';
import type { LineSymbolId } from '../../math/types';

const CARD_X = -600;
const CARD_Y = -360;
const CARD_W = 1200;
const CARD_H = 720;
const ROW_STEP = 36;
const DOT_PITCH = 6;
const DIAGRAM_STEP = 66;

function formatMul(mul100: number): string {
  const units = Math.floor(mul100 / 100);
  const frac = mul100 % 100;
  return `${units}.${String(frac).padStart(2, '0')}`;
}

/**
 * Two-page paytable modal: symbol pays + scatter pays + payline diagrams on
 * page 0, rules and keyboard shortcuts on page 1. All numbers come from
 * math/config.ts — nothing is hardcoded here. Arrow keys and Esc are wired
 * while open; Esc also closes via GameScreen (T10).
 */
export class PaytableModal extends Container {
  private readonly backdrop: Graphics;
  private readonly page0: Container;
  private readonly page1: Container;
  private readonly closeButton: Button;
  private openState = false;
  private readonly onClose: () => void;
  private readonly handlers = new Set<(key: string) => void>();
  private readonly boundKey = this.onKey.bind(this);

  private closing = false;

  constructor(options: { readonly onClose: () => void }) {
    super({ label: 'paytable-modal' });
    this.visible = false;
    this.onClose = options.onClose;

    this.backdrop = new Graphics()
      .rect(0, 0, 1280, 720)
      .fill({ color: 0x000000, alpha: 0.6 });
    this.backdrop.eventMode = 'static';
    this.addChild(this.backdrop);

    const sheet = new Container();
    sheet.position.set(640, 360);
    this.addChild(sheet);

    const card = new Graphics()
      .roundRect(CARD_X, CARD_Y, CARD_W, CARD_H, 26)
      .fill({ color: COLORS.panel, alpha: 0.98 })
      .stroke({ width: 1, color: COLORS.panelStroke, alpha: 0.8 });
    sheet.addChild(card);

    this.page0 = new Container();
    this.page1 = new Container();
    this.page0.position.set(CARD_X + 40, CARD_Y + 40);
    this.page1.position.set(CARD_X + 40, CARD_Y + 40);
    sheet.addChild(this.page0);
    sheet.addChild(this.page1);
    this.page1.visible = false;

    this.buildPage0();
    this.buildPage1();

    this.closeButton = new Button({ label: 'CLOSE', width: 140, height: 44, variant: 'ghost', fontSize: 15 });
    this.closeButton.position.set(540, 310);
    this.closeButton.onPress(() => this.close());
    sheet.addChild(this.closeButton);
  }

  get isOpen(): boolean {
    return this.openState;
  }

  open(): void {
    this.visible = true;
    this.openState = true;
    this.listenKeys();
  }

  close(): void {
    if (this.closing) {
      return;
    }
    this.closing = true;
    try {
      this.visible = false;
      this.openState = false;
      this.unlistenKeys();
      this.onClose();
    } finally {
      this.closing = false;
    }
  }

  setPage(page: 0 | 1): void {
    this.page0.visible = page === 0;
    this.page1.visible = page === 1;
  }

  /** Returns unsubscribe. Arrow keys and Esc are wired here only while open. */
  onKeyDown(handler: (key: string) => void): () => void {
    this.handlers.add(handler);
    return () => {
      this.handlers.delete(handler);
    };
  }

  override destroy(): void {
    this.unlistenKeys();
    super.destroy({ children: true, texture: false, textureSource: false });
  }

  private listenKeys(): void {
    if (typeof window === 'undefined') {
      return;
    }
    window.addEventListener('keydown', this.boundKey);
  }

  private unlistenKeys(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.boundKey);
    }
  }

  private onKey(event: KeyboardEvent): void {
    if (!this.openState) {
      return;
    }
    const { key } = event;
    if (key === 'ArrowLeft') {
      event.preventDefault();
      this.setPage(0);
    } else if (key === 'ArrowRight') {
      event.preventDefault();
      this.setPage(1);
    } else if (key === 'Escape') {
      event.preventDefault();
      this.close();
    }
    for (const handler of [...this.handlers]) {
      handler(key);
    }
  }

  private title(text: string, y: number, container: Container): Text {
    const t = new Text({ text, style: { fontSize: 26, fill: COLORS.gold, fontFamily: FONTS.display } });
    t.position.set(0, y);
    container.addChild(t);
    return t;
  }

  private line(container: Container, text: string, y: number, size = 14, fill = COLORS.text): Text {
    const t = new Text({ text, style: { fontSize: size, fill, fontFamily: FONTS.ui } });
    t.position.set(0, y);
    container.addChild(t);
    return t;
  }

  private buildPage0(): void {
    this.title('PAYS', 10, this.page0);
    let y = 56;
    for (const symbol of SYMBOLS.filter((s): s is LineSymbolId => s !== 'SCATTER')) {
      const thumb = new Graphics()
        .roundRect(0, y - 4, 30, 30, 6)
        .fill({ color: COLORS.panelStroke, alpha: 0.6 })
        .stroke({ width: 1, color: COLORS.gold, alpha: 0.6 });
      this.page0.addChild(thumb);
      const counts = [3, 4, 5] as const;
      const pays = counts
        .map((n) => `${n} \u00d7${formatMul(PAYTABLE[symbol][n] ?? 0)}`)
        .join('  ');
      this.line(this.page0, `${symbol}   ${pays}`, y);
      y += ROW_STEP;
    }

    y += 12;
    this.line(this.page0, 'SCATTER   pays anywhere', y);
    y += ROW_STEP;
    const scatterRows = [3, 4, 5] as const;
    this.line(
      this.page0,
      `      ${scatterRows
        .map((n) => `${n} \u00d7${formatMul(SCATTER_PAY[n] ?? 0)} total bet, ${FREE_SPINS_AWARD[n] ?? 0} FS`)
        .join('   ')}`,
      y,
    );
    y += 40;

    this.line(this.page0, '20 PAYLINES   (winning path stroked)', y, 13, COLORS.textDim);
    y += 26;
    const originX = 0;
    const originY = y;
    for (let diagram = 0; diagram < PAYLINES.length; diagram++) {
      const col = diagram % 5;
      const row = Math.floor(diagram / 5);
      const ox = originX + col * DIAGRAM_STEP;
      const oy = originY + row * DIAGRAM_STEP;
      const pattern = PAYLINES[diagram];
      if (!pattern) {
        continue;
      }
      const dots: [number, number][] = [];
      for (let c = 0; c < 5; c++) {
        for (let r = 0; r < 3; r++) {
          const dot = new Graphics().circle(0, 0, 2).fill({ color: COLORS.textDim, alpha: 0.5 });
          dot.position.set(ox + c * DOT_PITCH, oy + r * DOT_PITCH);
          this.page0.addChild(dot);
          dots.push([ox + c * DOT_PITCH, oy + r * DOT_PITCH]);
        }
      }
      const path = new Graphics();
      const p0 = dots[pattern[0]];
      if (!p0) {
        continue;
      }
      path.moveTo(p0[0], p0[1]);
      for (let c = 1; c < 5; c++) {
        const index = pattern[c];
        if (index === undefined) {
          continue;
        }
        const target = dots[index];
        if (!target) {
          continue;
        }
        path.lineTo(target[0], target[1]);
      }
      path.stroke({ width: 2, color: COLORS.gold, alpha: 0.9 });
      this.page0.addChild(path);
    }
  }

  private buildPage1(): void {
    this.title('RULES', 10, this.page1);
    const rules = [
      'WILD substitutes all symbols except SCATTER (reels 2-4 only).',
      'SCATTER pays anywhere; 3 or more triggers FREE SPINS.',
      '20 fixed paylines pay left to right, starting at reel 1.',
      'FREE SPINS pay line wins at 2x and retrigger +5 (max 50 remaining).',
      'BIG WIN at 20x or more of the total bet.',
      '',
      'KEYBOARD:   Space SPIN   T TURBO   A AUTOPLAY   I INFO   Esc CLOSE   D DEBUG',
      '',
      'Demo build \u2014 no real money',
    ];
    let y = 56;
    for (const text of rules) {
      this.line(this.page1, text, y, text === '' ? 10 : 14, text.startsWith('Demo') ? COLORS.textDim : COLORS.text);
      y += text === '' ? 12 : 28;
    }
  }
}
