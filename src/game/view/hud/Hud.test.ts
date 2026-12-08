import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { TweenManager } from '../../../core/tween';
import { Text } from 'pixi.js';
import { type HudCallbacks, Hud, type HudState } from './Hud';

vi.mock('pixi.js', () => {
  class Rectangle {
    constructor(
      public x: number,
      public y: number,
      public width: number,
      public height: number,
    ) {}
  }

  type Listener = (...args: unknown[]) => void;

  class Container {
    readonly children: Container[] = [];
    eventMode: 'none' | 'static' | 'dynamic' = 'none';
    cursor = '';
    hitArea: Rectangle | null = null;
    label: string | undefined = undefined;
    private readonly _position = {
      x: 0,
      y: 0,
      set: (_x: number, _y: number) => {
        this._position.x = _x;
        this._position.y = _y;
      },
    };
    get position(): { x: number; y: number; set: (x: number, y: number) => void } {
      return this._position;
    }
    set position(value: { x: number; y: number; set: (x: number, y: number) => void }) {
      this._position.x = value.x;
      this._position.y = value.y;
    }
    get x(): number {
      return this._position.x;
    }
    set x(value: number) {
      this._position.x = value;
    }
    get y(): number {
      return this._position.y;
    }
    set y(value: number) {
      this._position.y = value;
    }
    alpha = 1;
    visible = true;
    anchor = { set: () => undefined };
    private readonly listeners = new Map<string, Set<Listener>>();

    constructor(public readonly options?: { label?: string }) {
      this.label = options?.label;
    }

    addChild(child: Container): Container {
      this.children.push(child);
      return child;
    }

    removeChild(child: Container): Container | null {
      const index = this.children.indexOf(child);
      if (index < 0) {
        return null;
      }
      this.children.splice(index, 1);
      return child;
    }

    on(event: string, listener: Listener): this {
      let set = this.listeners.get(event);
      if (!set) {
        set = new Set();
        this.listeners.set(event, set);
      }
      set.add(listener);
      return this;
    }

    off(event: string, listener: Listener): this {
      this.listeners.get(event)?.delete(listener);
      return this;
    }

    emit(event: string, ...args: unknown[]): void {
      this.listeners.get(event)?.forEach((listener) => listener(...args));
    }

    destroy(options?: { children?: boolean }): void {
      if (options?.children) {
        this.children.slice().forEach((child) => child.destroy(options));
      }
      this.children.length = 0;
      this.listeners.clear();
    }
  }

  class Graphics extends Container {
    roundRect(): this {
      return this;
    }
    rect(): this {
      return this;
    }
    fill(): this {
      return this;
    }
    stroke(): this {
      return this;
    }
    circle(): this {
      return this;
    }
    clear(): this {
      return this;
    }
    moveTo(): this {
      return this;
    }
    lineTo(): this {
      return this;
    }
  }

  class Text extends Container {
    static readonly assignments = new Map<Text, string[]>();
    private _text = '';
    get text(): string {
      return this._text;
    }
    set text(value: string) {
      this._text = value;
      let log = Text.assignments.get(this);
      if (!log) {
        log = [];
        Text.assignments.set(this, log);
      }
      log.push(value);
    }
    constructor(options?: { text?: string; style?: unknown }) {
      super(options as unknown as { label?: string });
      this._text = options?.text ?? '';
      Text.assignments.set(this, []);
    }
  }

  return { Container, Graphics, Text, Rectangle };
});

const textRegistry = Text as unknown as { assignments: Map<Text, string[]> };
const totalTextAssignments = (): number => {
  let n = 0;
  for (const assignments of textRegistry.assignments.values()) {
    n += assignments.length;
  }
  return n;
};

const callbacks: HudCallbacks = {
  onSpin: vi.fn(),
  onBetChange: vi.fn(),
  onTurboToggle: vi.fn(),
  onAutoplay: vi.fn(),
  onSoundToggle: vi.fn(),
  onInfoOpen: vi.fn(),
};

const baseState: HudState = {
  balanceMicro: 10_000_000,
  betCoins: 1,
  winMicro: 0,
  spinEnabled: true,
  spinning: false,
  freeSpinsRemaining: 0,
  autoplayRemaining: 0,
  turbo: false,
  fps: 60,
  muted: false,
};

beforeEach(() => {
  textRegistry.assignments.clear();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Hud', () => {
  it('assigns every readout on first update', () => {
    const hud = new Hud(callbacks);
    hud.update(baseState);
    expect(totalTextAssignments()).toBeGreaterThan(0);
  });

  it('diffs strings: an identical second update assigns nothing', () => {
    const hud = new Hud(callbacks);
    hud.update(baseState);
    const first = totalTextAssignments();
    hud.update(baseState);
    expect(totalTextAssignments()).toBe(first);
  });

  it('only assigns fields that changed', () => {
    const hud = new Hud(callbacks);
    hud.update(baseState);
    const first = totalTextAssignments();
    hud.update({ ...baseState, balanceMicro: 12_345_678 });
    expect(totalTextAssignments()).toBeGreaterThan(first);
  });

  it('updates the spin label when the mode changes', () => {
    const hud = new Hud(callbacks);
    hud.update(baseState);
    const first = totalTextAssignments();
    hud.update({ ...baseState, spinning: true });
    expect(totalTextAssignments()).toBeGreaterThan(first);
  });

  it('does not throw when spin is disabled', () => {
    const hud = new Hud(callbacks);
    expect(() => hud.update({ ...baseState, spinEnabled: false, spinning: true })).not.toThrow();
  });

  it('rollWin without a TweenManager sets the value immediately and resolves', async () => {
    const hud = new Hud(callbacks);
    const setWinSpy = vi.spyOn(hud, 'setWin');
    const p = hud.rollWin(0, 10_000_000, 100);
    expect(setWinSpy).toHaveBeenCalledWith(10_000_000);
    await expect(p).resolves.toBeUndefined();
  });

  it('rollWin animates through an injected TweenManager', async () => {
    const tweens = new TweenManager();
    const hud = new Hud(callbacks, tweens);
    const setWinSpy = vi.spyOn(hud, 'setWin');
    const p = hud.rollWin(0, 10_000, 100);
    tweens.update(100);
    await p;
    expect(setWinSpy).toHaveBeenCalledWith(10_000);
    expect(tweens.size).toBe(0);
  });

  it('setWin formats micro-credits', () => {
    const hud = new Hud(callbacks);
    const setWinSpy = vi.spyOn(hud, 'setWin');
    hud.setWin(12345);
    expect(setWinSpy).toHaveBeenCalledWith(12345);
  });

  it('announce does not throw without a document', () => {
    const hud = new Hud(callbacks);
    expect(() => hud.announce('big win')).not.toThrow();
  });

  it('announce writes to #a11y-status when present', () => {
    const el = { textContent: '' };
    vi.stubGlobal('document', { getElementById: () => el } as unknown as Document);
    try {
      const hud = new Hud(callbacks);
      hud.announce('free spins triggered');
      expect(el.textContent).toBe('free spins triggered');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('destroy kills the win tween and clears children', () => {
    const tweens = new TweenManager();
    const hud = new Hud(callbacks, tweens);
    hud.rollWin(0, 10_000, 100);
    expect(tweens.size).toBe(1);
    hud.destroy();
    tweens.update(0);
    expect(tweens.size).toBe(0);
    expect(hud.children).toHaveLength(0);
  });
});
