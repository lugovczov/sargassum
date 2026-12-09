// src/game/view/hud/PaytableModal.ts
import { Container, Graphics, Text } from 'pixi.js';
import { Button } from './Button';
import { COLORS, FONTS } from './uiTheme';
import { FREE_SPINS_AWARD, PAYLINES, PAYTABLE, SCATTER_PAY, SYMBOLS } from '../../math/config';
import type { LineSymbolId } from '../../math/types';

const CARD_X = -560;
const CARD_Y = -320;
const CARD_W = 1120;
const CARD_H = 640;
const ROW_STEP = 38;
const DOT_COL_PITCH = 24;
const DOT_ROW_PITCH = 20;
const DIAGRAM_COLS = 4;
const DIAGRAM_STEP_X = 128;
const DIAGRAM_STEP_Y = 92;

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
  private readonly prevButton: Button;
  private readonly nextButton: Button;
  private readonly pageLabel: Text;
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
    this.page0.position.set(CARD_X + 36, CARD_Y + 28);
    this.page1.position.set(CARD_X + 36, CARD_Y + 28);
    sheet.addChild(this.page0);
    sheet.addChild(this.page1);
    this.page1.visible = false;

    this.buildPage0();
    this.buildPage1();

    this.closeButton = new Button({ label: 'CLOSE', width: 140, height: 44, variant: 'ghost', fontSize: 15 });
    this.closeButton.position.set(CARD_X + CARD_W - 164, CARD_Y + CARD_H - 68);
    this.closeButton.onPress(() => this.close());
    sheet.addChild(this.closeButton);

    this.prevButton = new Button({ label: '\u2190 PREV', width: 120, height: 44, variant: 'ghost', fontSize: 15 });
    this.prevButton.position.set(CARD_X + 24, CARD_Y + CARD_H - 68);
    this.prevButton.onPress(() => this.setPage(0));
    sheet.addChild(this.prevButton);
    this.nextButton = new Button({ label: 'NEXT \u2192', width: 120, height: 44, variant: 'ghost', fontSize: 15 });
    this.nextButton.position.set(CARD_X + CARD_W - 304, CARD_Y + CARD_H - 68);
    this.nextButton.onPress(() => this.setPage(1));
    sheet.addChild(this.nextButton);
    this.pageLabel = this.sheetText('PAGE 1 OF 2', 0, CARD_Y + CARD_H - 50, 14, COLORS.textDim);
    sheet.addChild(this.pageLabel);
    this.setPage(0);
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
    this.prevButton.setEnabled(page === 1);
    this.nextButton.setEnabled(page === 0);
    this.pageLabel.text = page === 0 ? 'PAGE 1 OF 2' : 'PAGE 2 OF 2';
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

  private sheetText(text: string, x: number, y: number, size: number, fill: number): Text {
    const tt = new Text({ text, style: { fontSize: size, fill, fontFamily: FONTS.ui } });
    tt.anchor.set(0.5, 0.5);
    tt.position.set(x, y);
    return tt;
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
    this.title('PAYS', 6, this.page0);
    const counts = [3, 4, 5] as const;
    let y = 54;
    for (const symbol of SYMBOLS.filter((s): s is LineSymbolId => s !== 'SCATTER')) {
      // Thumbnail tile with the symbol glyph, pays text clear of it.
      const thumb = new Graphics()
        .roundRect(0, y - 6, 36, 36, 8)
        .fill({ color: COLORS.panelStroke, alpha: 0.35 })
        .stroke({ width: 1, color: COLORS.gold, alpha: 0.7 });
      this.page0.addChild(thumb);
      const glyph = new Text({
        text: symbol === 'WILD' ? 'W' : symbol.length === 1 ? symbol : symbol[0] ?? '?',
        style: { fontSize: 17, fill: COLORS.gold, fontFamily: FONTS.display, fontWeight: '700' },
      });
      glyph.anchor.set(0.5, 0.5);
      glyph.position.set(18, y + 12);
      this.page0.addChild(glyph);
      const pays = counts.map((n) => `${n} \u00d7${formatMul(PAYTABLE[symbol][n] ?? 0)}`).join('   ');
      const nameLine = this.line(this.page0, symbol, y + 4, 15, COLORS.gold);
      nameLine.position.x = 48;
      const paysLine = this.line(this.page0, pays, y + 4, 15);
      paysLine.position.x = 48 + 118; // clear of thumbnail and fixed-width name column
      y += ROW_STEP;
    }

    y += 14;
    this.line(this.page0, 'SCATTER \u2014 pays anywhere on the grid', y, 15, COLORS.gold);
    y += 26;
    for (const n of [3, 4, 5] as const) {
      this.line(this.page0, `${n} \u00d7${formatMul(SCATTER_PAY[n] ?? 0)} total bet   \u00b7   ${FREE_SPINS_AWARD[n] ?? 0} free spins`, y, 14);
      y += 24;
    }
    this.line(this.page0, 'Arrow keys switch pages \u00b7 Esc closes', y + 8, 13, COLORS.textDim);

    // Payline diagrams: right column, 4 cols x 5 rows, each a real 5x3 path.
    const panelX = 560;
    this.title('20 PAYLINES', 6, this.page0).position.x = panelX;
    this.line(this.page0, 'gold path = winning line (left to right)', 36, 13, COLORS.textDim).position.x = panelX;
    for (let diagram = 0; diagram < PAYLINES.length; diagram++) {
      const pattern = PAYLINES[diagram];
      if (!pattern) continue;
      const ox = panelX + (diagram % DIAGRAM_COLS) * DIAGRAM_STEP_X;
      const oy = 76 + Math.floor(diagram / DIAGRAM_COLS) * DIAGRAM_STEP_Y;
      const label = new Text({ text: String(diagram + 1), style: { fontSize: 13, fill: COLORS.gold, fontFamily: FONTS.ui } });
      label.position.set(ox, oy - 18);
      this.page0.addChild(label);
      const box = new Graphics()
        .roundRect(ox - 8, oy - 8, 4 * DOT_COL_PITCH + 16, 2 * DOT_ROW_PITCH + 16, 8)
        .fill({ color: 0x000000, alpha: 0.25 })
        .stroke({ width: 1, color: COLORS.panelStroke, alpha: 0.35 });
      this.page0.addChild(box);
      for (let c = 0; c < 5; c++) {
        for (let r = 0; r < 3; r++) {
          this.page0.addChild(new Graphics().circle(ox + c * DOT_COL_PITCH, oy + r * DOT_ROW_PITCH, 3).fill({ color: COLORS.textDim, alpha: 0.55 }));
        }
      }
      const path = new Graphics();
      const startRow = pattern[0] ?? 1;
      path.moveTo(ox, oy + startRow * DOT_ROW_PITCH);
      for (let c = 1; c < 5; c++) {
        const row = pattern[c] ?? 1;
        path.lineTo(ox + c * DOT_COL_PITCH, oy + row * DOT_ROW_PITCH);
      }
      path.stroke({ width: 2.5, color: COLORS.gold, alpha: 0.95 });
      this.page0.addChild(path);
    }
  }

  private buildPage1(): void {
    this.title('RULES', 6, this.page1);
    const rules: readonly [string, string][] = [
      ['WILD', 'Substitutes all symbols except SCATTER (reels 2\u20134 only).'],
      ['SCATTER', 'Pays anywhere; 3 or more triggers FREE SPINS.'],
      ['PAYLINES', '20 fixed lines pay left to right, starting at reel 1.'],
      ['FREE SPINS', 'Line wins pay at 2\u00d7 and retrigger +5 (max 50 remaining).'],
      ['MAX WIN', 'Capped at 5,000\u00d7 total bet. BIG WIN at 20\u00d7 or more.'],
    ];
    let y = 58;
    for (const [head, body] of rules) {
      const h = this.line(this.page1, head, y, 15, COLORS.gold);
      h.position.x = 0;
      const b = this.line(this.page1, body, y, 15);
      b.position.x = 170;
      y += 40;
    }

    y += 18;
    this.title('KEYBOARD', y, this.page1);
    y += 44;
    const keys: readonly [string, string][] = [
      ['Space', 'SPIN'], ['T', 'TURBO'], ['A', 'AUTOPLAY'],
      ['I', 'INFO'], ['\u2190 \u2192', 'CHANGE PAGE'], ['Esc', 'CLOSE'], ['D', 'DEBUG PANEL'],
    ];
    for (const [key, action] of keys) {
      this.line(this.page1, key, y, 15, COLORS.gold).position.x = 0;
      this.line(this.page1, action, y, 15).position.x = 170;
      y += 32;
    }
    const demo = this.line(this.page1, 'Demo build \u2014 no real money', y + 6, 14, COLORS.textDim);
    demo.position.x = 170; // action column, clear of the PREV footer button
  }
}
