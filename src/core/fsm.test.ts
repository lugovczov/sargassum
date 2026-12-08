import { describe, expect, it, vi, beforeEach } from 'vitest';
import { StateMachine } from './fsm';

const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

beforeEach(() => {
  warn.mockClear();
});

function make() {
  return new StateMachine<string>({
    initial: 'a',
    transitions: { a: ['b'], b: ['a'] },
  });
}

describe('StateMachine', () => {
  it('starts at the initial state with no previous', () => {
    const fsm = make();
    expect(fsm.state).toBe('a');
    expect(fsm.previous).toBeNull();
  });

  it('walks a legal path and tracks previous state', () => {
    const fsm = make();
    expect(fsm.can('b')).toBe(true);
    expect(fsm.go('b')).toBe(true);
    expect(fsm.state).toBe('b');
    expect(fsm.previous).toBe('a');
    expect(fsm.go('a')).toBe(true);
    expect(fsm.state).toBe('a');
    expect(fsm.previous).toBe('b');
  });

  it('rejects illegal transitions without moving state', () => {
    const fsm = make();
    expect(fsm.can('c')).toBe(false);
    expect(fsm.can('a')).toBe(false);
    const ok = fsm.go('c' as string);
    expect(ok).toBe(false);
    expect(warn).toHaveBeenCalled();
    expect(fsm.state).toBe('a');
    expect(fsm.previous).toBeNull();
  });

  it('mustGo throws on illegal transitions', () => {
    const fsm = make();
    expect(() => fsm.mustGo('c' as string)).toThrow();
    expect(fsm.state).toBe('a');
  });

  it('can is pure and never moves state', () => {
    const fsm = make();
    fsm.can('b');
    fsm.can('c');
    expect(fsm.state).toBe('a');
    expect(fsm.previous).toBeNull();
  });

  it('fires onExit and onEnter in order around the transition', () => {
    const fsm = make();
    const order: string[] = [];
    fsm.onExit('a', () => order.push('exit-a'));
    fsm.onEnter('b', () => order.push('enter-b'));
    fsm.onExit('b', () => order.push('exit-b'));
    fsm.onEnter('a', () => order.push('enter-a'));
    fsm.go('b');
    expect(order).toEqual(['exit-a', 'enter-b']);
    fsm.go('a');
    expect(order).toEqual(['exit-a', 'enter-b', 'exit-b', 'enter-a']);
  });

  it('does not fire onEnter for the initial state', () => {
    const handler = vi.fn();
    const fsm = make();
    fsm.onEnter('a', handler);
    expect(handler).not.toHaveBeenCalled();
  });

  it('unsubscribe stops delivery and is idempotent', () => {
    const fsm = make();
    const calls: string[] = [];
    const unsub = fsm.onEnter('b', () => calls.push('b'));
    fsm.go('b');
    expect(calls).toEqual(['b']);
    calls.length = 0;
    unsub();
    unsub(); // idempotent
    fsm.go('a');
    fsm.go('b');
    expect(calls).toEqual([]);
  });

  it('reports transitions via onTransition', () => {
    const onTransition = vi.fn();
    const fsm = new StateMachine<string>({
      initial: 'a',
      transitions: { a: ['b'], b: ['a'] },
      onTransition,
    });
    fsm.go('b');
    expect(onTransition).toHaveBeenCalledWith('b', 'a');
  });
});
