import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

// Node.js 25 exposes a stub global localStorage/sessionStorage without Storage
// methods unless configured; ensure spec-compliant in-memory Storage in jsdom.
if (typeof window !== 'undefined') {
  if (typeof window.localStorage?.clear !== 'function') {
    const ls = createMemoryStorage();
    Object.defineProperty(window, 'localStorage', {
      value: ls,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'localStorage', {
      value: ls,
      configurable: true,
      writable: true,
    });
  }

  if (typeof window.sessionStorage?.clear !== 'function') {
    const ss = createMemoryStorage();
    Object.defineProperty(window, 'sessionStorage', {
      value: ss,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'sessionStorage', {
      value: ss,
      configurable: true,
      writable: true,
    });
  }
}

afterEach(() => {
  cleanup();
});
