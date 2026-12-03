const store = new Map<string, Promise<unknown>>();

/**
 * Memoizes an async function per key. Concurrent calls share one promise and
 * failures are not cached, so a retry hits the network again.
 */
export function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const existing = store.get(key);
  if (existing) return existing as Promise<T>;
  const promise = load().catch((error) => {
    store.delete(key);
    throw error;
  });
  store.set(key, promise);
  return promise;
}

export function clearCache(prefix?: string): void {
  if (!prefix) return store.clear();
  for (const key of store.keys()) if (key.startsWith(prefix)) store.delete(key);
}
