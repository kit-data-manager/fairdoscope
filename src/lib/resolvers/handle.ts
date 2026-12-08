import type { PidRecord, PidValue } from "../types";
import type { Resolver } from "./index";
import { withTimeout } from "./timeout";

export const HANDLE_API = "https://hdl.handle.net/api/handles/";

interface HandleResponse {
  responseCode?: number;
  message?: string;
  values?: Array<{
    index: number;
    type: string;
    data: { format: string; value: unknown };
    ttl?: number;
    timestamp?: string;
  }>;
}

export const handleResolver: Resolver = {
  id: "handle",
  label: "Handle System (hdl.handle.net)",
  matches: () => true,
  async resolve(pid, signal) {
    const response = await fetch(HANDLE_API + pid, { signal: withTimeout(signal) });
    let json: HandleResponse | undefined;
    try {
      json = await response.json();
    } catch {
      // handled below
    }
    if (!response.ok || !json?.values) {
      throw new Error(
        `Failed to resolve ${pid} (${response.status}${json?.message ? `: ${json.message}` : ""})`,
      );
    }
    const values: PidValue[] = json.values.map((v) => ({
      index: v.index,
      type: v.type,
      data: v.data,
      ttl: v.ttl,
      timestamp: v.timestamp,
    }));
    return { pid, values, resolver: "handle" } satisfies PidRecord;
  },
};
