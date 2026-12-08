const TTL_MS = 10 * 60 * 1000;

interface Entry {
  promise: Promise<unknown>;
  expires: number;
}

const store = new Map<string, Entry>();

/**
 * Memoizes an async function per key for `TTL_MS`. Concurrent calls share one promise
 * and failures are not cached, so a retry hits the network again.
 */
export function cached<T>(key: string, load: () => Promise<T>, now: () => number = Date.now): Promise<T> {
  const existing = store.get(key);
  if (existing && existing.expires > now()) return existing.promise as Promise<T>;
  const promise = load().catch((error) => {
    store.delete(key);
    throw error;
  });
  store.set(key, { promise, expires: now() + TTL_MS });
  return promise;
}

export function clearCache(prefix?: string): void {
  if (!prefix) return store.clear();
  for (const key of store.keys()) if (key.startsWith(prefix)) store.delete(key);
}
