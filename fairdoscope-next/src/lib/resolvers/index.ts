import type { PidRecord } from "../types";
import { handleResolver } from "./handle";
import { tpmResolver } from "./tpm";

/**
 * A resolver turns a PID string into a normalized PID record.
 * To support another PID infrastructure, implement this interface and add the
 * resolver to the list below. The first resolver whose `matches` returns true wins.
 */
export interface Resolver {
  id: string;
  label: string;
  matches(pid: string): boolean;
  resolve(pid: string, signal?: AbortSignal): Promise<PidRecord>;
}

/** Order matters: specific resolvers first, the handle resolver is the default. */
export const resolvers: Resolver[] = [tpmResolver, handleResolver];

export function selectResolver(pid: string): Resolver {
  return resolvers.find((r) => r.matches(pid)) ?? handleResolver;
}

/** Strips common wrappers such as `hdl:` or resolver URLs from user input. */
export function normalizePid(input: string): string {
  return input
    .trim()
    .replace(/^(https?:\/\/(dx\.)?hdl\.handle\.net\/|hdl:\/?)/i, "")
    .replace(/^https?:\/\/hdl\.handle\.net\//i, "");
}
