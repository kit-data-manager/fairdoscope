import type { PidRecord } from "../types";
import type { Resolver } from "./index";
import { withTimeout } from "./timeout";

/** Base URL of a Typed PID Maker (TPM) intance. */
export const TPM_API = "https://d-pid-maker.datamanager.kit.edu/api/v1/pit/pid/";

interface TpmResponse {
  pid?: string;
  record?: Array<{ key: string; name?: string; value: string }>;
}

/** Resolves PIDs starting with `sandboxed` via a local Typed PID Maker instance. */
export const tpmResolver: Resolver = {
  id: "tpm",
  label: "Typed PID Maker (d-pid-maker.datamanager.kit.edu)",
  matches: (pid) => pid.startsWith("sandboxed"),
  async resolve(pid, signal) {
    const response = await fetch(TPM_API + pid, {
      headers: { Accept: "application/vnd.datamanager.pid.simple+json" },
      signal: withTimeout(signal),
    });
    if (!response.ok) {
      throw new Error(`Failed to load ${pid} from ${TPM_API}${pid} (${response.status})`);
    }
    // Older TPM versions return a JSON string containing JSON
    let json: TpmResponse | string = await response.json();
    if (typeof json === "string") json = JSON.parse(json) as TpmResponse;
    const values = (json.record ?? []).map((entry, index) => ({
      index: index + 1,
      type: entry.key,
      data: { format: "string", value: entry.value },
    }));
    return { pid, values, resolver: "tpm" } satisfies PidRecord;
  },
};
