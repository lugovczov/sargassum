// src/core/fsm.ts
// Interfaces (verbatim from tasks/T02-core-rng-fsm.md):
//
// export type TransitionMap<S extends string> = Record<S, readonly S[]>;
//
// export interface StateMachineOptions<S extends string> {
//   readonly initial: S;
//   readonly transitions: TransitionMap<S>;
//   /** Called after the state changed; useful for logging/debug. */
//   readonly onTransition?: (next: S, prev: S) => void;
// }
//
// /** Minimal guarded FSM. Illegal transitions are rejected, never silently applied. */
// export class StateMachine<S extends string> {
//   constructor(options: StateMachineOptions<S>);
//   get state(): S;
//   get previous(): S | null;
//   can(to: S): boolean;
//   /** Applies the transition. Returns false and warns when illegal. */
//   go(to: S): boolean;
//   /** Applies the transition or throws (use in tests and assertions). */
//   mustGo(to: S): void;
//   /** Subscribe to entering a state; returns an unsubscribe function. */
//   onEnter(state: S, handler: () => void): () => void;
//   /** Subscribe to leaving a state; returns an unsubscribe function. */
//   onExit(state: S, handler: () => void): () => void;
// }

export type TransitionMap<S extends string> = Record<S, readonly S[]>;

export interface StateMachineOptions<S extends string> {
  readonly initial: S;
  readonly transitions: TransitionMap<S>;
  /** Called after the state changed; useful for logging/debug. */
  readonly onTransition?: (next: S, prev: S) => void;
}

/**
 * Minimal guarded FSM. Illegal transitions are rejected, never silently applied.
 * The constructor does not fire onEnter for the initial state.
 */
export class StateMachine<S extends string> {
  private readonly options: StateMachineOptions<S>;
  private stateValue: S;
  private previousValue: S | null;
  private readonly enterHandlers = new Map<S, Set<() => void>>();
  private readonly exitHandlers = new Map<S, Set<() => void>>();

  constructor(options: StateMachineOptions<S>) {
    this.options = options;
    this.stateValue = options.initial;
    this.previousValue = null;
    // Deliberately do not emit onEnter for the initial state.
  }

  get state(): S {
    return this.stateValue;
  }

  get previous(): S | null {
    return this.previousValue;
  }

  /** True when `to` is reachable from the current state per the transition map. Pure. */
  can(to: S): boolean {
    return this.options.transitions[this.stateValue]?.includes(to) ?? false;
  }

  /**
   * Applies the transition. Returns false and warns when illegal.
   * Order: validate -> onExit(prev) handlers -> update state/previous ->
   * onEnter(next) handlers -> onTransition(next, prev).
   * State is updated before the enter/transition handlers run, so handler
   * errors cannot corrupt an already-applied transition.
   */
  go(to: S): boolean {
    if (!this.can(to)) {
      console.warn(`[StateMachine] illegal transition ${this.stateValue} -> ${to}`);
      return false;
    }
    const prev = this.stateValue;
    this.fire(this.exitHandlers, prev);
    this.stateValue = to;
    this.previousValue = prev;
    this.fire(this.enterHandlers, to);
    this.options.onTransition?.(to, prev);
    return true;
  }

  /** Applies the transition or throws when illegal. */
  mustGo(to: S): void {
    if (!this.can(to)) {
      throw new Error(`[StateMachine] illegal transition ${this.stateValue} -> ${to}`);
    }
    this.go(to);
  }

  /** Subscribe to entering a state; returns an idempotent unsubscribe function. */
  onEnter(state: S, handler: () => void): () => void {
    const set = this.handlerSet(this.enterHandlers, state);
    set.add(handler);
    return () => set.delete(handler);
  }

  /** Subscribe to leaving a state; returns an idempotent unsubscribe function. */
  onExit(state: S, handler: () => void): () => void {
    const set = this.handlerSet(this.exitHandlers, state);
    set.add(handler);
    return () => set.delete(handler);
  }

  private handlerSet(map: Map<S, Set<() => void>>, state: S): Set<() => void> {
    let set = map.get(state);
    if (!set) {
      set = new Set();
      map.set(state, set);
    }
    return set;
  }

  private fire(map: Map<S, Set<() => void>>, state: S): void {
    const set = map.get(state);
    if (!set) {
      return;
    }
    for (const handler of set) {
      handler();
    }
  }
}
