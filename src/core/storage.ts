// src/core/storage.ts
// Interfaces (verbatim from tasks/T02-core-rng-fsm.md):
//
// export interface KeyValueStore {
//   getItem(key: string): string | null;
//   setItem(key: string, value: string): void;
//   removeItem(key: string): void;
// }
//
// /** localStorage when available, in-memory fallback for private mode / SSR / tests. */
// export class BrowserStore implements KeyValueStore {
//   constructor(fallback?: KeyValueStore);
// }
//
// /** Reads and validates JSON; returns a fresh fallback on missing/corrupt data. */
// export function loadJson<T>(
//   store: KeyValueStore,
//   key: string,
//   validate: (raw: unknown) => raw is T,
//   fallback: T,
// ): T;
//
// /** Serializes and writes JSON. Swallows quota errors (returns false). */
// export function saveJson(store: KeyValueStore, key: string, value: unknown): boolean;

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const PROBE_KEY = '__sargassum_kv_probe__';

function localStorageAvailable(): boolean {
  try {
    const storage = typeof localStorage === 'undefined' ? undefined : localStorage;
    if (!storage) {
      return false;
    }
    storage.setItem(PROBE_KEY, '1');
    storage.getItem(PROBE_KEY);
    storage.removeItem(PROBE_KEY);
    return true;
  } catch {
    // Disabled (private mode) or unavailable -> fall back.
    return false;
  }
}

class MemoryStore implements KeyValueStore {
  private readonly data = new Map<string, string>();

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }
}

class LocalStorageStore implements KeyValueStore {
  getItem(key: string): string | null {
    // Never throw from getItem: storage may be unavailable mid-session.
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  setItem(key: string, value: string): void {
    localStorage.setItem(key, value);
  }

  removeItem(key: string): void {
    localStorage.removeItem(key);
  }
}

/**
 * localStorage when available, in-memory fallback for private mode / SSR / tests.
 * Availability is detected once by try/catch on a probe write.
 */
export class BrowserStore implements KeyValueStore {
  private readonly store: KeyValueStore;

  constructor(fallback?: KeyValueStore) {
    this.store = localStorageAvailable() ? new LocalStorageStore() : (fallback ?? new MemoryStore());
  }

  getItem(key: string): string | null {
    return this.store.getItem(key);
  }

  setItem(key: string, value: string): void {
    this.store.setItem(key, value);
  }

  removeItem(key: string): void {
    this.store.removeItem(key);
  }
}

/**
 * Reads and validates JSON; returns a fresh fallback on missing/corrupt data,
 * and also when the validator throws.
 */
export function loadJson<T>(
  store: KeyValueStore,
  key: string,
  validate: (raw: unknown) => raw is T,
  fallback: T,
): T {
  let raw: unknown;
  try {
    raw = store.getItem(key);
  } catch {
    return fallback;
  }
  if (raw === null) {
    return fallback;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw as string);
  } catch {
    return fallback;
  }
  try {
    return validate(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Serializes and writes JSON. Swallows quota errors (returns false).
 */
export function saveJson(store: KeyValueStore, key: string, value: unknown): boolean {
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
