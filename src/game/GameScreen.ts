// src/game/GameScreen.ts
// One screen object owns the FSM, the spin flow, autoplay scheduling, win
// presentation, the big-win overlay, keyboard input and clean teardown.
// Game logic is resolved by the session first; animation only replays a known
// outcome, which removes animation/state races.
import { Container, Text, type Application } from 'pixi.js';
import { Tween, TweenManager } from '../core/tween';
import { StateMachine } from '../core/fsm';
import { formatCredits } from '../core/format';
import { buildReelStrips } from './math/strips';
import { GAME_TRANSITIONS, type GameState, hasAnticipation } from './flow/gameStates';
import { presentationTiming } from './view/presentationTiming';
import { winTierFor } from './view/winTiers';
import type { BackgroundView } from './view/Background';
import { Hud } from './view/hud/Hud';
import type { SymbolTextures } from './view/SymbolTextures';
import { BigWinOverlay } from './view/BigWinOverlay';
import { DebugPanel } from './debug/DebugPanel';
import { ReelSet } from './view/ReelSet';
import { WinPresenter } from './view/WinPresenter';
import { AutoplayController, type AutoplayStopReason } from './session/autoplay';
import type { GameSession } from './session/GameSession';
import type { AudioManager } from '../audio/AudioManager';
import type { UrlOptions } from '../app/urlOptions';

export { hasAnticipation } from './flow/gameStates';

const BOARD_X = 224;
const BOARD_Y = 132;
const CELL_W = 160;
const CELL_H = 148;
const GAP = 8;
const BOARD_W = 832;
const BOARD_H = 460;

const DEBUG_CREDIT_MICRO = 10_000_000; // 1000 credits

export interface GameScreenDeps {
  readonly app: Application;
  readonly session: GameSession;
  readonly tweens: TweenManager;
  readonly textures: SymbolTextures;
  readonly background: BackgroundView;
  readonly options: UrlOptions;
  readonly audio?: AudioManager;
}

/**
 * The game shell: owns the FSM, spin flow, autoplay scheduling, win
 * presentation, overlays, keyboard input and teardown.
 */
export class GameScreen extends Container {
  private readonly session: GameSession;
  private readonly tweens: TweenManager;
  private readonly textures: SymbolTextures;
  private readonly background: BackgroundView;
  private readonly options: UrlOptions;
  private readonly fsm: StateMachine<GameState>;
  private readonly hud: Hud;
  private readonly bigWin: BigWinOverlay;
  private readonly debug: DebugPanel;
  private readonly audio: AudioManager | null;

  private boundKeydown: (event: KeyboardEvent) => void;
  private boundPointerDown: () => void;
  private disposed = false;
  private spinning = false;
  private turbo = false;
  private reducedMotion = false;
  private autoplay: AutoplayController | null = null;
  private autoplayTimer = 0;
  private lastWinMicro = 0;
  private bigWinVisible = false;
  private fps = 0;
  private frames = 0;
  private frameTime = 0;

  private reelsValue: ReelSet | null = null;
  private featureText: Text | null = null;
  private winPresenterValue: WinPresenter | null = null;
  private readonly waitResolvers = new Set<() => void>();

  constructor(deps: GameScreenDeps) {
    super({ label: 'game-screen' });
    this.session = deps.session;
    this.tweens = deps.tweens;
    this.textures = deps.textures;
    this.background = deps.background;
    this.options = deps.options;
    this.turbo = deps.options.turbo;
    this.audio = deps.audio ?? null;
    this.fsm = new StateMachine<GameState>({ initial: 'loading', transitions: GAME_TRANSITIONS });
    this.hud = new Hud(this.hudCallbacks, this.tweens);
    this.bigWin = new BigWinOverlay();
    this.debug = new DebugPanel({
      onAddCredits: () => this.session.debugCredit(DEBUG_CREDIT_MICRO),
      onForceFeature: () => this.session.debugForceFeature(),
      onReset: () => {
        this.session.reset();
        this.reelsValue?.setStops([0, 8, 16, 24, 32]);
        this.lastWinMicro = 0;
        this.refreshHud();
      },
    });
    this.boundKeydown = (event: KeyboardEvent) => this.onKey(event);
    this.boundPointerDown = () => {
      this.audio?.unlock();
    };
  }

  /** Builds the presentation layer and moves the FSM to idle. */
  async init(): Promise<void> {    this.reducedMotion =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false;

    const strips = buildReelStrips();
    const reels = new ReelSet({
      textures: this.textures.symbols,
      glowTexture: this.textures.glow,
      strips,
      tweens: this.tweens,
      cellWidth: CELL_W,
      cellHeight: CELL_H,
      gap: GAP,
      boardWidth: BOARD_W,
      boardHeight: BOARD_H,
    });
    reels.position.set(BOARD_X, BOARD_Y);
    reels.setStops([0, 8, 16, 24, 32]);
    this.reelsValue = reels;

    this.featureText = new Text({
      text: '',
      style: { fontFamily: 'Georgia, serif', fontSize: 36, fill: 0xffe9b0, fontWeight: '700' },
    });
    this.featureText.anchor.set(0.5);
    this.featureText.position.set(640, 320);
    this.featureText.visible = false;

    this.winPresenterValue = new WinPresenter({ reels, hud: this.hud, tweens: this.tweens });

    this.addChild(
      this.background.container,
      reels,
      this.featureText,
      this.hud,
      this.bigWin,
      this.debug,
    );

    if (this.options.debug) {
      this.debug.visible = true;
    }
    void this.debug.loadReport(); // non-fatal

    this.fsm.go('idle');
    this.refreshHud();

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.boundKeydown);
      window.addEventListener('pointerdown', this.boundPointerDown);
    }
  }

  /** Called from main's ticker; drives autoplay scheduling and debug stats. */
  update(deltaMs: number): void {
    if (this.disposed) {
      return;
    }

    this.frameTime += deltaMs;
    this.frames++;
    if (this.frameTime >= 1000) {
      this.fps = this.frames;
      this.frames = 0;
      this.frameTime = 0;
    }

    this.refreshHud();
    if (this.debug.visible) {
      this.debug.setStats({
        fps: this.fps,
        state: this.fsm.state,
        seed: this.session.seed,
        spinIndex: this.session.spinIndex,
      });
    }

    const timing = presentationTiming(this.turbo, this.reducedMotion);
    if (!this.autoplay?.active || this.fsm.state !== 'idle' || this.uiBlocked) {
      return;
    }
    this.autoplayTimer += deltaMs;
    if (this.autoplayTimer < timing.autoplayDelayMs) {
      return;
    }
    this.autoplayTimer = 0;
    void this.requestSpin();
  }

  /** Spin requested by the HUD, keyboard or autoplay. Silent no-op when blocked. */
  async requestSpin(): Promise<void> {
    if (this.disposed || this.spinning || this.fsm.state !== 'idle' || this.uiBlocked || !this.session.canSpin) {
      return;
    }
    this.spinning = true;
    try {
      await this.playSpin();
    } catch (err) {
      console.warn('spin failed', err);
    } finally {
      this.spinning = false;
    }
  }

  override destroy(): void {
    this.disposed = true;
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.boundKeydown);
      window.removeEventListener('pointerdown', this.boundPointerDown);
    }
    for (const resolve of this.waitResolvers) {
      resolve();
    }
    this.waitResolvers.clear();
    this.winPresenter.cancel();
    this.bigWin.hide();
    this.tweens.killAll();
    this.tweens.clear();
    const children = this.removeChildren();
    for (const child of children) {
      if (child instanceof Container) {
        child.destroy({ children: true, texture: false, textureSource: false });
      }
    }
  }

  /** Balance/bet/win/status readout; called after every state change and spin. */
  private refreshHud(): void {
    this.hud.update({
      balanceMicro: this.session.balanceMicro,
      betCoins: this.session.betCoins,
      winMicro: this.lastWinMicro,
      spinEnabled: this.canSpin(),
      spinning: this.spinning,
      freeSpinsRemaining: this.session.freeSpins.remaining,
      autoplayRemaining: this.autoplay?.remaining ?? 0,
      turbo: this.turbo,
      fps: this.fps,
      muted: this.audio?.muted ?? false,
    });
  }

  private get uiBlocked(): boolean {
    return this.hud.modal.isOpen || this.bigWinVisible;
  }

  private canSpin(): boolean {
    return this.fsm.state === 'idle' && !this.uiBlocked && this.session.canSpin && !this.spinning;
  }

  private get reels(): ReelSet {
    if (this.reelsValue === null) {
      throw new Error('GameScreen: reels not initialized');
    }
    return this.reelsValue;
  }

  private get winPresenter(): WinPresenter {
    if (this.winPresenterValue === null) {
      throw new Error('GameScreen: presenter not initialized');
    }
    return this.winPresenterValue;
  }

  private readonly hudCallbacks = {
    onSpin: () => {
      void this.requestSpin();
    },
    onBetChange: (coins: number) => {
      if (!this.session.setBet(coins)) {
        this.hud.announce('bet unavailable');
        return;
      }
      this.autoplayTimer = 0;
      this.refreshHud();
    },
    onTurboToggle: () => {
      this.turbo = !this.turbo;
      this.refreshHud();
    },
    onAutoplay: (count: 0 | 25 | 50 | 100) => {
      this.autoplay = count > 0 ? new AutoplayController(count) : null;
      this.autoplayTimer = 0;
      this.refreshHud();
    },
    onSoundToggle: () => {
      this.audio?.toggleMute();
      this.refreshHud();
      this.audio?.play('click');
    },
    onInfoOpen: () => {
      this.hud.modal.open();
    },
  };

  /** One full spin: outcome first, then animation, then FSM back to idle. */
  private async playSpin(): Promise<void> {
    try {
      const wasFree = this.session.freeSpins.remaining > 0;
      const outcome = this.session.spin();

      this.lastWinMicro = 0;
      this.refreshHud();

      this.fsm.go('spinning');
      this.hud.announce(`Spin ${this.session.spinIndex}, win ${formatCredits(outcome.totalWinMicro)}`);
      await this.reels.spin(outcome.stops, {
        turbo: this.turbo,
        anticipation: hasAnticipation(outcome.grid),
        onReelStop: (col) => this.audio?.play('reelStop', col),
      });
      if (this.disposed) {
        return;
      }

      // Landing chime: one win sound per paying line, scatter chime on the 3rd scatter.
      for (let i = 0; i < outcome.lineWins.length; i++) {
        this.audio?.play('win', i);
      }
      if (outcome.scatter !== null && outcome.scatter.count >= 3) {
        this.audio?.play('scatter');
      }

      const tier = winTierFor(outcome.totalWinMicro, this.session.totalBetMicro);
      if (outcome.totalWinMicro > 0) {
        this.fsm.go('resolving');
        await this.winPresenter.present(outcome, { turbo: this.turbo, reducedMotion: this.reducedMotion });
        if (this.disposed) {
          return;
        }
        this.lastWinMicro = outcome.totalWinMicro;
        this.refreshHud();
        if (tier !== 'none') {
          this.bigWinVisible = true;
          this.fsm.go('bigWin');
          await this.bigWin.show(tier, outcome.totalWinMicro, { turbo: this.turbo });
          if (this.disposed) {
            return;
          }
          this.audio?.play('bigWin');
          this.bigWinVisible = false;
          this.fsm.go('idle');
        } else {
          this.fsm.go('idle');
        }
      } else {
        this.fsm.go('idle');
      }

      if (outcome.freeSpinsAwarded > 0 && !wasFree) {
        this.fsm.go('featureIntro');
        await this.showFeatureIntro(outcome.freeSpinsAwarded);
        if (this.disposed) {
          return;
        }
        this.fsm.go('idle');
        await this.runFreeSpins();
      } else if (wasFree && this.session.freeSpins.remaining === 0) {
        this.bigWinVisible = true;
        await this.bigWin.show('big', this.session.freeSpins.totalWinMicro, { turbo: this.turbo });
        if (this.disposed) {
          return;
        }
        this.audio?.play('bigWin');
        this.bigWinVisible = false;
      }

      if (this.autoplay !== null) {
        const reason = this.autoplay.afterSpin({
          winMicro: outcome.totalWinMicro,
          betMicro: this.session.totalBetMicro,
          featureTriggered: outcome.freeSpinsAwarded > 0 && !wasFree,
          balanceMicro: this.session.balanceMicro,
          hidden: typeof document !== 'undefined' ? !!document.hidden : false,
        });
        if (reason !== null) {
          this.autoplayAnnounce(reason);
          this.autoplay = null;
        }
      }
      this.refreshHud();
    } finally {
      // Always end in a legal state; every non-idle state can transition to idle.
      if (!this.disposed) {
        this.bigWinVisible = false;
        if (this.fsm.state !== 'idle' && this.fsm.can('idle')) {
          this.fsm.go('idle');
        }
      }
    }
  }

  /** Free-spin loop: auto-spins until the feature ends, then one summary. */
  private async runFreeSpins(): Promise<void> {
    let guard = 0;
    while (!this.disposed && this.session.freeSpins.remaining > 0 && guard++ < 60) {
      if (this.fsm.state !== 'idle') {
        break;
      }
      await this.requestSpin();
      if (this.disposed) {
        return;
      }
    }
    if (!this.disposed) {
      await this.showFeatureSummary();
      if (this.disposed) {
        return;
      }
      if (this.fsm.state !== 'idle' && this.fsm.can('idle')) {
        this.fsm.go('idle');
      }
    }
  }

  private async showFeatureIntro(awarded: number): Promise<void> {
    this.audio?.play('feature');
    if (this.featureText !== null) {
      this.featureText.text = `FREE SPINS ${awarded}`;
      this.featureText.visible = true;
    }
    await this.waitFor(presentationTiming(this.turbo, this.reducedMotion).featureIntroMs);
    if (this.featureText !== null) {
      this.featureText.visible = false;
    }
  }

  private async showFeatureSummary(): Promise<void> {
    this.bigWinVisible = true;
    await this.bigWin.show('big', this.session.freeSpins.totalWinMicro, { turbo: this.turbo });
    if (this.disposed) {
      return;
    }
    this.audio?.play('bigWin');
    this.bigWinVisible = false;
  }

  /** Paces a phase with the shared tween manager; resolves immediately under reduced motion or teardown. */
  private waitFor(durationMs: number): Promise<void> {
    if (this.disposed || durationMs <= 0) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      this.waitResolvers.add(resolve);
      this.tweens.add(
        new Tween({ t: 0 }, { t: 1 }, {
          durationMs,
          onComplete: () => {
            this.waitResolvers.delete(resolve);
            resolve();
          },
        })
      );
    });
  }

  private autoplayAnnounce(reason: AutoplayStopReason): void {
    const messages: Record<AutoplayStopReason, string> = {
      completed: 'Autoplay finished',
      feature: 'Feature triggered — autoplay stopped',
      'big-win': 'Big win — autoplay stopped',
      'insufficient-funds': 'Insufficient funds — autoplay stopped',
      user: 'Autoplay stopped',
      hidden: 'Tab hidden — autoplay stopped',
    };
    this.hud.announce(messages[reason]);
  }

  private stopAutoplay(): void {
    if (this.autoplay !== null) {
      this.autoplay.stop('user');
      this.autoplay = null;
      this.autoplayTimer = 0;
      this.autoplayAnnounce('user');
      this.refreshHud();
    }
  }

  private onKey(event: KeyboardEvent): void {
    if (this.disposed) {
      return;
    }
    this.audio?.unlock();
    const { key } = event;
    const modalOpen = this.hud.modal.isOpen;

    if (modalOpen) {
      // While the modal is open only Esc (handled by the modal itself) and I act.
      if (key === 'I') {
        event.preventDefault();
        this.hud.modal.close();
      }
      return;
    }

    if (this.fsm.state === 'spinning') {
      // While spinning only Esc acts: stops autoplay, never aborts the spin.
      if (key === 'Escape') {
        this.stopAutoplay();
      }
      return;
    }

    switch (key) {
      case ' ':
        if (typeof document !== 'undefined' && document.activeElement === document.body) {
          event.preventDefault();
        }
        void this.requestSpin();
        break;
      case 'T':
        this.turbo = !this.turbo;
        this.refreshHud();
        break;
      case 'A': {
        let next: 0 | 25 | 50 | 100;
        if (this.autoplay === null) {
          next = 25;
        } else if (this.autoplay.remaining === 25) {
          next = 50;
        } else if (this.autoplay.remaining === 50) {
          next = 100;
        } else {
          next = 0;
        }
        this.hudCallbacks.onAutoplay(next);
        break;
      }
      case 'I':
        this.hud.modal.open();
        break;
      case 'Escape':
        if (this.bigWinVisible) {
          this.bigWin.hide();
        } else {
          this.stopAutoplay();
        }
        break;
      case 'D':
      case 'd':
        if (this.options.debug) {
          this.debug.toggle();
        }
        break;
    }
  }
}
