const KEY = "fdoHistory";
export const MAX_HISTORY = 50;

export function loadHistory(storage: Pick<Storage, "getItem"> = localStorage): string[] {
  try {
    const parsed = JSON.parse(storage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((p): p is string => typeof p === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Adds PIDs to the history (no duplicates, newest last, capped at MAX_HISTORY) and
 * returns the new history. Storage errors (quota, private mode) are ignored so that
 * they never break loading an FDO.
 */
export function addToHistory(
  pids: string | string[],
  storage: Pick<Storage, "getItem" | "setItem"> = localStorage,
): string[] {
  const history = loadHistory(storage);
  for (const pid of Array.isArray(pids) ? pids : [pids]) {
    if (pid && !history.includes(pid)) history.push(pid);
  }
  const capped = history.slice(-MAX_HISTORY);
  try {
    storage.setItem(KEY, JSON.stringify(capped));
  } catch {
    // not persisted, the in-memory history still works for this session
  }
  return capped;
}

export function clearHistory(storage: Pick<Storage, "removeItem"> = localStorage): void {
  storage.removeItem(KEY);
}
