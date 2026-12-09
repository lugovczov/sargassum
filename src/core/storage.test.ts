import { describe, expect, it } from 'vitest';
import { BrowserStore, KeyValueStore, loadJson, saveJson } from './storage';

interface Session {
  balance: number;
  freeSpins: number;
}

const validateSession = (raw: unknown): raw is Session =>
  typeof raw === 'object' &&
  raw !== null &&
  typeof (raw as Session).balance === 'number' &&
  Number.isInteger((raw as Session).freeSpins);

function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
}

describe('storage', () => {
  it('round-trips through an in-memory store', () => {
    const store = memoryStore();
    expect(store.getItem('missing')).toBeNull();
    store.setItem('sess', JSON.stringify({ balance: 1_234_567, freeSpins: 10 }));
    const loaded = loadJson(store, 'sess', validateSession, {
      balance: 0,
      freeSpins: 0,
    });
    expect(loaded).toEqual({ balance: 1_234_567, freeSpins: 10 });
  });

  it('returns fallback for corrupt JSON without throwing', () => {
    const store = memoryStore();
    store.setItem('sess', '{not valid json');
    expect(() => loadJson(store, 'sess', validateSession, { balance: 0, freeSpins: 0 })).not.toThrow();
    expect(loadJson(store, 'sess', validateSession, { balance: 0, freeSpins: 0 })).toEqual({
      balance: 0,
      freeSpins: 0,
    });
  });

  it('returns fallback when the validator rejects', () => {
    const store = memoryStore();
    store.setItem('sess', JSON.stringify({ balance: 'nope', freeSpins: 1 }));
    expect(loadJson(store, 'sess', validateSession, { balance: 0, freeSpins: 0 })).toEqual({
      balance: 0,
      freeSpins: 0,
    });
  });

  it('returns fallback when the validator throws', () => {
    const store = memoryStore();
    store.setItem('sess', JSON.stringify({ balance: 5, freeSpins: 1 }));
    const throwing = (raw: unknown): raw is Session => {
      void raw;
      throw new Error('boom');
    };
    expect(loadJson(store, 'sess', throwing, { balance: 0, freeSpins: 0 })).toEqual({
      balance: 0,
      freeSpins: 0,
    });
  });

  it('saveJson returns false when setItem throws', () => {
    const store: KeyValueStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {},
    };
    expect(saveJson(store, 'k', { balance: 1 })).toBe(false);
  });

  it('saveJson returns true and round-trips', () => {
    const store = memoryStore();
    expect(saveJson(store, 'k', { balance: 2, freeSpins: 3 })).toBe(true);
    expect(loadJson(store, 'k', validateSession, { balance: 0, freeSpins: 0 })).toEqual({
      balance: 2,
      freeSpins: 3,
    });
  });

  it('keeps keys independent', () => {
    const store = memoryStore();
    store.setItem('a', '1');
    store.setItem('b', '2');
    store.removeItem('a');
    expect(store.getItem('a')).toBeNull();
    expect(store.getItem('b')).toBe('2');
  });
});

describe('BrowserStore', () => {
  it('falls back to in-memory storage when localStorage is unavailable', () => {
    const store = new BrowserStore();
    expect(store.getItem('x')).toBeNull();
    store.setItem('x', '7');
    expect(store.getItem('x')).toBe('7');
    store.removeItem('x');
    expect(store.getItem('x')).toBeNull();
  });

  it('uses the provided fallback store', () => {
    const fallback = memoryStore();
    const store = new BrowserStore(fallback);
    store.setItem('k', 'v');
    expect(fallback.getItem('k')).toBe('v');
    expect(store.getItem('k')).toBe('v');
  });

  it('never throws from getItem', () => {
    const store = new BrowserStore(memoryStore());
    store.setItem('corrupt', '{bad');
    expect(() => store.getItem('corrupt')).not.toThrow();
  });
});
