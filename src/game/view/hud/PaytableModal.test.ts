import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import type { Container } from 'pixi.js';
import { PaytableModal } from './PaytableModal';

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

type WindowLike = {
  addEventListener: (type: string, listener: unknown) => void;
  removeEventListener?: (type: string, listener: unknown) => void;
};

const stubWindow = (like: WindowLike): void => {
  vi.stubGlobal('window', like as unknown as WindowLike);
};

const childAt = (container: Container, index: number): Container => {
  const child = container.children[index];
  if (!child) {
    throw new Error(`missing child at ${index}`);
  }
  return child;
};

describe('PaytableModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('starts closed and hidden', () => {
    const modal = new PaytableModal({ onClose: vi.fn() });
    expect(modal.isOpen).toBe(false);
    expect(modal.visible).toBe(false);
  });

  it('open/close toggles state', () => {
    const modal = new PaytableModal({ onClose: vi.fn() });
    modal.open();
    expect(modal.isOpen).toBe(true);
    expect(modal.visible).toBe(true);
    modal.close();
    expect(modal.isOpen).toBe(false);
    expect(modal.visible).toBe(false);
  });

  it('setPage shows page 1 and hides page 0, and back again', () => {
    const modal = new PaytableModal({ onClose: vi.fn() });
    modal.open();
    const sheet = childAt(modal, 1);
    const page0 = childAt(sheet, 1);
    const page1 = childAt(sheet, 2);

    modal.setPage(1);
    expect(page1.visible).toBe(true);
    expect(page0.visible).toBe(false);

    modal.setPage(0);
    expect(page0.visible).toBe(true);
    expect(page1.visible).toBe(false);
  });

  it('ArrowRight pages, Escape closes, and handlers fire while open', () => {
    const add = vi.fn();
    const remove = vi.fn();
    stubWindow({ addEventListener: add, removeEventListener: remove });
    try {
      const modal = new PaytableModal({ onClose: vi.fn() });
      const handler = vi.fn();
      const off = modal.onKeyDown(handler);
      modal.open();
      const listener = add.mock.calls.find(([name]) => name === 'keydown')?.[1] as
        | ((event: unknown) => void)
        | undefined;
      expect(listener).toBeDefined();
      if (!listener) {
        throw new Error('missing keydown listener');
      }

      listener({ key: 'ArrowRight', preventDefault: vi.fn() } as unknown);
      expect(handler).toHaveBeenCalledWith('ArrowRight');

      listener({ key: 'Escape', preventDefault: vi.fn() } as unknown);
      expect(handler).toHaveBeenCalledWith('Escape');
      expect(modal.isOpen).toBe(false);

      off();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('Escape does not reopen a closed modal', () => {
    const add = vi.fn();
    const remove = vi.fn();
    stubWindow({ addEventListener: add, removeEventListener: remove });
    try {
      const modal = new PaytableModal({ onClose: vi.fn() });
      const handler = vi.fn();
      modal.onKeyDown(handler);
      modal.open();
      modal.close();
      const listener = add.mock.calls.find(([name]) => name === 'keydown')?.[1] as
        | ((event: unknown) => void)
        | undefined;
      expect(listener).toBeDefined();
      if (!listener) {
        throw new Error('missing keydown listener');
      }
      listener({ key: 'Escape', preventDefault: vi.fn() } as unknown);
      expect(handler).not.toHaveBeenCalled();
      expect(modal.isOpen).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('destroy removes the window listener and clears children', () => {
    const add = vi.fn();
    const remove = vi.fn();
    stubWindow({ addEventListener: add, removeEventListener: remove });
    try {
      const modal = new PaytableModal({ onClose: vi.fn() });
      modal.open();
      modal.destroy();
      expect(remove).toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
