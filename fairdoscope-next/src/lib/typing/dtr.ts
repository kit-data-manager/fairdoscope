import type { PidRecord, TypeInfo } from "../types";

const LOCATION_KEY = "10320/loc";

export interface TypeLocation {
  href: string;
  view?: string;
  weight?: number;
}

/** Parses the `10320/loc` XML value of a handle record. No DOM needed, works anywhere. */
export function parseLocations(xml: string): TypeLocation[] {
  const locations: TypeLocation[] = [];
  for (const match of xml.matchAll(/<location\b([^>]*)\/?>/gi)) {
    const attrs: Record<string, string> = {};
    for (const a of match[1].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      attrs[a[1]] = a[2] ?? a[3];
    }
    if (!attrs.href) continue;
    const weight = Number.parseInt(attrs.weight, 10);
    locations.push({ href: attrs.href, view: attrs.view, weight: Number.isNaN(weight) ? undefined : weight });
  }
  return locations;
}

/** Recursively searches a JSON schema for the first `pattern` keyword. */
export function findPattern(node: unknown): string | undefined {
  if (!node || typeof node !== "object") return undefined;
  const obj = node as Record<string, unknown>;
  if (typeof obj.pattern === "string") return obj.pattern;
  for (const value of Object.values(obj)) {
    const found = findPattern(value);
    if (found) return found;
  }
  return undefined;
}

/**
 * Extracts type information from the JSON document served by a data type
 * registry. Registries differ in casing (`name` vs. `Name`), so be lenient.
 */
export function typeInfoFromRegistryJson(pid: string, json: unknown): Partial<TypeInfo> {
  if (!json || typeof json !== "object") return {};
  const o = json as Record<string, unknown>;
  const str = (...keys: string[]) => {
    for (const k of keys) if (typeof o[k] === "string" && o[k]) return o[k] as string;
    return undefined;
  };
  let pattern: string | undefined;
  const schema = o.validationSchema;
  if (typeof schema === "string") {
    try {
      pattern = findPattern(JSON.parse(schema));
    } catch {
      // not valid JSON, ignore
    }
  } else if (schema) {
    pattern = findPattern(schema);
  }
  return { pid, name: str("name", "Name"), description: str("description", "Description"), pattern };
}

/** Builds type information from the handle record of a data type PID and the registry it points to. */
export async function loadTypeInfo(
  pid: string,
  resolveRecord: (pid: string) => Promise<PidRecord>,
  fetchJson: (url: string) => Promise<unknown> = async (url) => (await fetch(url)).json(),
): Promise<TypeInfo> {
  const info: TypeInfo = { pid };
  const record = await resolveRecord(pid);
  const loc = record.values.find((v) => v.type === LOCATION_KEY);
  if (!loc || typeof loc.data.value !== "string") return info;

  for (const location of parseLocations(loc.data.value)) {
    if (location.view === "ui") info.uiUrl = location.href;
    if (location.view === "json") info.jsonUrl = location.href;
  }
  if (info.jsonUrl) {
    try {
      Object.assign(info, typeInfoFromRegistryJson(pid, await fetchJson(info.jsonUrl)));
    } catch {
      // The registry may be down or block CORS; the type is still usable without details.
    }
  }
  return info;
}
