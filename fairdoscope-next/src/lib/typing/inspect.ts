import { cached } from "../cache";
import { selectResolver } from "../resolvers";
import type { PidInspection, PidRecord, TypeInfo } from "../types";
import { loadTypeInfo } from "./dtr";
import { DOIP_SERVICE_KEY, FDO_PROFILE_KEY } from "./known-types";
import { isResolvablePid } from "./pid-utils";

export function resolvePid(pid: string): Promise<PidRecord> {
  return cached(`record:${pid}`, () => selectResolver(pid).resolve(pid));
}

/** Classifies a resolved record: FDO (has a profile), data type (registered in a DTR) or plain record. */
export function classifyRecord(record: PidRecord): PidInspection {
  let profile: string | undefined;
  for (const value of record.values) {
    if (value.type === FDO_PROFILE_KEY && typeof value.data.value === "string") {
      profile = value.data.value;
      break;
    }
  }
  if (profile) return { pid: record.pid, kind: "fdo", profile, record };
  if (record.values.some((v) => v.type === DOIP_SERVICE_KEY)) return { pid: record.pid, kind: "type", record };
  return { pid: record.pid, kind: "record", record };
}

export async function inspectPid(pid: string): Promise<PidInspection> {
  return classifyRecord(await resolvePid(pid));
}

/** Type information from the data type registry; never throws, falls back to the bare PID. */
export function resolveTypeInfo(pid: string): Promise<TypeInfo> {
  return cached(`type:${pid}`, async () => {
    if (!isResolvablePid(pid)) return { pid };
    try {
      return await loadTypeInfo(pid, resolvePid);
    } catch {
      return { pid };
    }
  });
}
