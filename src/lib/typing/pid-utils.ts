/** Handle prefix (`21.T11148`, `10320`, ...) and suffix. The dot is escaped: unescaped it matches any character, so `application/json` looked like a PID. */
const PID_REGEX = /^[0-9][0-9A-Za-z]*(\.[0-9A-Za-z]+)*\/[!-~]+$/;
const UNRESOLVABLE_PREFIX = /^(0$|0\.|HS_|10320$)/i;

/** True if the text has the shape of a handle (`prefix/suffix`). */
export function isPidLike(text: string): boolean {
  return PID_REGEX.test(text);
}

/** True if it is worth asking a handle server about this PID (excludes built-in handle types). */
export function isResolvablePid(text: string): boolean {
  if (!isPidLike(text)) return false;
  const prefix = text.slice(0, text.indexOf("/"));
  return !UNRESOLVABLE_PREFIX.test(prefix);
}

export function handleUrl(pid: string): string {
  return `https://hdl.handle.net/${pid}`;
}
