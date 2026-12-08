/**
 * Mirrors the shown FDO in the address bar as `?pid=` so that reloads, back/forward
 * and shared links work. `push` adds a history entry (new search), `replace` only
 * updates the current one (graph navigation).
 */
export function writeUrlPid(pid: string, mode: "push" | "replace"): void {
  const url = new URL(window.location.href);
  if (url.searchParams.get("pid") === pid) return;
  url.searchParams.set("pid", pid);
  if (mode === "push") window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
}

export function readUrlPid(): string | null {
  return new URL(window.location.href).searchParams.get("pid");
}
