const KEY = "fdoHistory";

export function loadHistory(storage: Pick<Storage, "getItem"> = localStorage): string[] {
  try {
    const parsed = JSON.parse(storage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((p): p is string => typeof p === "string") : [];
  } catch {
    return [];
  }
}

/** Adds a PID to the history (no duplicates) and returns the new history. */
export function addToHistory(
  pids: string | string[],
  storage: Pick<Storage, "getItem" | "setItem"> = localStorage,
): string[] {
  const history = loadHistory(storage);
  for (const pid of Array.isArray(pids) ? pids : [pids]) {
    if (pid && !history.includes(pid)) history.push(pid);
  }
  storage.setItem(KEY, JSON.stringify(history));
  return history;
}

export function clearHistory(storage: Pick<Storage, "removeItem"> = localStorage): void {
  storage.removeItem(KEY);
}
