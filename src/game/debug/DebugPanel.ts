// src/game/debug/DebugPanel.ts
// Debug overlay (dev + ?debug=1): FPS, FSM state, seed, spin index and RTP
// from reports/rtp-latest.json, plus credit / force-feature / reset cheats.
// The report fetch is best-effort: a missing report shows "no report".
import { Container, Graphics, Text } from 'pixi.js';
import { Button } from '../view/hud/Button';

const PANEL_W = 320;
const PANEL_H = 250;

export interface DebugPanelOptions {
  readonly onAddCredits: () => void;
  readonly onForceFeature: () => void;
  readonly onReset: () => void;
}

export interface DebugStats {
  readonly fps: number;
  readonly state: string;
  readonly seed: string;
  readonly spinIndex: number;
}

/** Debug overlay (dev + ?debug=1): FPS, FSM state, seed, spin index, RTP report and cheats. */
export class DebugPanel extends Container {
  private readonly onAddCredits: () => void;
  private readonly onForceFeature: () => void;
  private readonly onReset: () => void;
  private readonly fpsText: Text;
  private readonly stateText: Text;
  private readonly seedText: Text;
  private readonly spinText: Text;
  private readonly rtpText: Text;
  private reportRtp: number | null = null;
  private reportLoaded = false;

  constructor(options: DebugPanelOptions) {
    super({ label: 'debug-panel' });
    this.visible = false;
    this.eventMode = 'static';
    this.onAddCredits = options.onAddCredits;
    this.onForceFeature = options.onForceFeature;
    this.onReset = options.onReset;

    const backdrop = new Graphics()
      .rect(0, 0, PANEL_W, PANEL_H)
      .fill({ color: 0x000000, alpha: 0.75 })
      .stroke({ width: 1, color: 0x3fd0c9, alpha: 0.6 });
    this.addChild(backdrop);

    const line = (text: string, y: number): Text => {
      const t = new Text({ text, style: { fontSize: 14, fill: 0xffffff, fontFamily: 'monospace' } });
      t.position.set(12, y);
      this.addChild(t);
      return t;
    };

    this.fpsText = line('FPS 0', 12);
    this.stateText = line('STATE idle', 32);
    this.seedText = line('SEED -', 52);
    this.spinText = line('SPIN 0', 72);
    this.rtpText = line('RTP -', 92);

    const button = (label: string, y: number, onPress: () => void): Button => {
      const b = new Button({ label, width: 92, height: 28, variant: 'ghost', fontSize: 12 });
      b.position.set(12, y);
      b.onPress(onPress);
      this.addChild(b);
      return b;
    };

    button('+1000 credits', 116, () => this.onAddCredits());
    button('force feature', 148, () => this.onForceFeature());
    button('reset session', 180, () => this.onReset());
  }

  /** Loads reports/rtp-latest.json once; failure is non-fatal ("no report"). */
  async loadReport(): Promise<void> {
    if (this.reportLoaded) {
      return;
    }
    this.reportLoaded = true;
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}reports/rtp-latest.json`);
      if (!response.ok) {
        throw new Error(`report fetch failed: ${response.status}`);
      }
      const json = (await response.json()) as { readonly rtp?: unknown };
      const rtp = typeof json.rtp === 'number' ? json.rtp : null;
      this.reportRtp = rtp;
    } catch {
      // Non-fatal: the panel keeps showing "no report".
      this.reportRtp = null;
    }
    this.setRtpText();
  }

  /** Updates the FPS/state/seed/spin readout (diffed against the last text). */
  setStats(stats: { readonly fps: number; readonly state: string; readonly seed: string; readonly spinIndex: number }): void {
    const set = (target: Text, value: string): void => {
      if (target.text !== value) {
        target.text = value;
      }
    };
    set(this.fpsText, `FPS ${Math.round(stats.fps)}`);
    set(this.stateText, `STATE ${stats.state}`);
    set(this.seedText, `SEED ${stats.seed}`);
    set(this.spinText, `SPIN ${stats.spinIndex}`);
    this.setRtpText();
  }

  /** Shows or hides the panel. */
  toggle(): void {
    this.visible = !this.visible;
  }

  get visiblePanel(): boolean {
    return this.visible;
  }

  override destroy(): void {
    super.destroy({ children: true, texture: false, textureSource: false });
  }

  private setRtpText(): void {
    this.rtpText.text =
      this.reportRtp === null ? 'RTP no report' : `RTP ${(this.reportRtp * 100).toFixed(1)}%`;
  }
}
