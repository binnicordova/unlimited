import Storage from 'expo-sqlite/kv-store';
import { atomWithStorage, createJSONStorage } from 'jotai/utils';

/** Synchronous SQLite-backed key/value store: atoms hydrate on first read, no flash of defaults. */
const kv = {
  getItem: (key: string) => Storage.getItemSync(key),
  setItem: (key: string, value: string) => Storage.setItemSync(key, value),
  removeItem: (key: string) => {
    Storage.removeItemSync(key);
  },
};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * `atomWithStorage` that
 * - writes its default on first launch (so generated defaults, like a random password, stay stable),
 * - fills fields added in later releases from the default (forward-compatible schema).
 */
export const persistedAtom = <T>(key: string, initialValue: T) => {
  const json = createJSONStorage<T>(() => kv);
  const storage: typeof json = {
    ...json,
    getItem: (k, fallback) => {
      if (kv.getItem(k) === null) {
        json.setItem(k, fallback);
        return fallback;
      }
      const stored = json.getItem(k, fallback);
      return isPlainObject(stored) && isPlainObject(fallback) ? ({ ...fallback, ...stored } as T) : stored;
    },
  };
  return atomWithStorage<T>(key, initialValue, storage, { getOnInit: true });
};
