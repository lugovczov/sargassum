import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

const emit = (target: unknown, event: string): void => {
  (target as unknown as { emit: (event: string) => void }).emit(event);
};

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
    private _text = '';
    get text(): string {
      return this._text;
    }
    set text(value: string) {
      this._text = value;
    }
    constructor(options?: { text?: string; style?: unknown }) {
      super(options as unknown as { label?: string });
      this._text = options?.text ?? '';
    }
  }

  return { Container, Graphics, Text, Rectangle };
});

describe('Button', () => {
  it('constructs with static events, pointer cursor and explicit hit area', () => {
    const b = new Button({ label: 'SPIN', width: 220, height: 72, variant: 'primary' });
    expect(b.eventMode).toBe('static');
    expect(b.cursor).toBe('pointer');
    expect(b.hitArea).toEqual({ x: 0, y: 0, width: 220, height: 72 });
    expect(b.children.length).toBe(2); // bg + label
  });

  it('fires handlers on pointerdown and activate()', () => {
    const b = new Button({ label: 'X', width: 40, height: 40 });
    const a = vi.fn();
    const c = vi.fn();
    b.onPress(a);
    b.onPress(c);
    emit(b, 'pointerdown');
    expect(a).toHaveBeenCalledTimes(1);
    expect(c).toHaveBeenCalledTimes(1);
    b.activate();
    expect(a).toHaveBeenCalledTimes(2);
  });

  it('disabled buttons draw at alpha 0.4, never emit', () => {
    const b = new Button({ label: 'X', width: 40, height: 40 });
    const h = vi.fn();
    b.onPress(h);
    b.setEnabled(false);
    expect(b.alpha).toBe(0.4);
    expect(b.eventMode).toBe('none');
    emit(b, 'pointerdown');
    b.activate();
    expect(h).not.toHaveBeenCalled();
    b.setEnabled(true);
    expect(b.alpha).toBe(1);
    expect(b.eventMode).toBe('static');
    emit(b, 'pointerdown');
    expect(h).toHaveBeenCalledTimes(1);
  });

  it('pressed visual offsets y by +2 and resets on pointerout', () => {
    const b = new Button({ label: 'X', width: 40, height: 40 });
    emit(b, 'pointerdown');
    expect(b.y).toBe(2);
    emit(b, 'pointerout');
    expect(b.y).toBe(0);
  });

  it('press offset is idempotent: repeated down/out/up never drifts position', () => {
    const b = new Button({ label: 'X', width: 40, height: 40 });
    b.position.set(10, 20);
    emit(b, 'pointerdown');
    emit(b, 'pointerdown');
    expect(b.y).toBe(22);
    emit(b, 'pointerout');
    emit(b, 'pointerup');
    emit(b, 'pointerout');
    expect(b.y).toBe(20);
    emit(b, 'pointerdown');
    emit(b, 'pointerup');
    expect(b.y).toBe(20);
  });

  it('hover (pointerover/out without press) never moves the button', () => {
    const b = new Button({ label: 'X', width: 40, height: 40 });
    b.position.set(5, 7);
    emit(b, 'pointerover');
    expect(b.y).toBe(7);
    emit(b, 'pointerout');
    expect(b.y).toBe(7);
  });

  it('onPress returns unsubscribe', () => {
    const b = new Button({ label: 'X', width: 40, height: 40 });
    const h = vi.fn();
    const off = b.onPress(h);
    off();
    emit(b, 'pointerdown');
    expect(h).not.toHaveBeenCalled();
  });

  it('setLabel and setActive do not throw', () => {
    const b = new Button({ label: 'X', width: 40, height: 40, variant: 'toggle' });
    b.setLabel('Y');
    b.setActive(true);
    b.setActive(false);
  });

  it('destroy removes listeners and children', () => {
    const b = new Button({ label: 'X', width: 40, height: 40 });
    const h = vi.fn();
    b.onPress(h);
    b.destroy();
    emit(b, 'pointerdown');
    b.activate();
    expect(h).not.toHaveBeenCalled();
    expect(b.children).toHaveLength(0);
  });
});
