/** Upper bound for a single PID resolution, so a hanging registry cannot block the UI forever. */
export const RESOLVE_TIMEOUT_MS = 15_000;

/** Combines an optional caller signal with the resolution timeout. */
export function withTimeout(signal?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(RESOLVE_TIMEOUT_MS);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}
