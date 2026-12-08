import { renderers as pidComponentRenderers } from "@kit-data-manager/pid-component/dist/collection/utils/utils.js";
import type { TypeInfo } from "../types";
import { stringifyValue } from "../utils";
import { parseDate } from "./dates";
import { knownProfiles, knownTypes } from "./known-types";
import { isPidLike, isResolvablePid } from "./pid-utils";

/**
 * Value type identification.
 *
 * A detector looks at a value (and what is known about its type) and either
 * proposes a renderer or abstains. Detectors run in ascending `priority`; the
 * first proposal wins. To support a new kind of value:
 *   1. add a React renderer in `src/renderers/index.tsx` and
 *   2. register a detector with `registerDetector` (or add a known type in `known-types.ts`).
 */
export interface DetectionContext {
  /** Key of the record entry, usually a data type PID. */
  type: string;
  /** Format reported by the resolver, e.g. `string` or `admin`. */
  format: string;
  typeInfo?: TypeInfo;
}

export interface Detection {
  /** Key of the renderer in the renderer registry. */
  renderer: string;
  /** Renderer specific hint, e.g. the pid-component renderer key. */
  hint?: string;
  /** Which detector decided; shown in the UI to make heuristics transparent. */
  source: string;
}

export interface Detector {
  id: string;
  priority: number;
  detect(value: unknown, ctx: DetectionContext): Omit<Detection, "source"> | undefined;
}

const detectors: Detector[] = [];

export function registerDetector(detector: Detector): void {
  const existing = detectors.findIndex((d) => d.id === detector.id);
  if (existing >= 0) detectors.splice(existing, 1);
  detectors.push(detector);
  detectors.sort((a, b) => a.priority - b.priority);
}

export function listDetectors(): readonly Detector[] {
  return detectors;
}

export function detect(value: unknown, ctx: DetectionContext): Detection {
  for (const detector of detectors) {
    const result = detector.detect(value, ctx);
    if (result) return { ...result, source: detector.id };
  }
  return { renderer: "text", source: "fallback" };
}

/** Renderer keys of pid-component that have a dedicated renderer of our own. */
const PID_COMPONENT_MAPPING: Record<string, string> = {
  DateType: "date",
  EmailType: "email",
  URLType: "url",
  JSONType: "json",
  HandleType: "handle",
  DurationType: "duration",
  LocaleType: "locale",
};

/** Extra checks for pid-component renderers whose quickCheck accepts degenerate input (e.g. a bare "P" as duration). */
const PID_COMPONENT_GUARDS: Record<string, (value: string) => boolean> = {
  DurationType: (v) => /^P.*\d/.test(v),
  HandleType: (v) => isPidLike(v),
};

const SPDX_URL = /^https?:\/\/spdx\.org\/licenses\/[\w.\-+]+\/?$/i;
const SPDX_ID = /^(?=.*[A-Za-z])[\w.\-+]{1,60}$/;
const LOCALE = /^[a-zA-Z]{2}(-[A-Z]{2})?$/;

/** True for strings holding a JSON object or array, e.g. `{ "sha512sum": "..." }`. */
export function isJsonContainer(value: string): boolean {
  const text = value.trim();
  const braces = text.startsWith("{") && text.endsWith("}");
  const brackets = text.startsWith("[") && text.endsWith("]");
  if (!braces && !brackets) return false;
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed !== null && typeof parsed === "object";
  } catch {
    return false;
  }
}

export function isSpdxLicenseUrl(value: string): boolean {
  return SPDX_URL.test(value);
}

/** pid-component renderers that never make sense as auto detected value renderers here. */
const PID_COMPONENT_IGNORED = new Set(["FallbackType", "ReducedDateType", "LocaleType"]);

const orderedPidComponentRenderers = [...pidComponentRenderers]
  .filter((r) => r.autoDiscoverableByDefault && !PID_COMPONENT_IGNORED.has(r.key))
  .sort((a, b) => a.priority - b.priority);

/** Runs the quick (synchronous, offline) checks of pid-component and returns the first matching renderer key. */
export function pidComponentMatch(value: string): string | undefined {
  for (const r of orderedPidComponentRenderers) {
    if (PID_COMPONENT_GUARDS[r.key] && !PID_COMPONENT_GUARDS[r.key](value)) continue;
    try {
      if (new r.constructor(value).quickCheck()) return r.key;
    } catch {
      // a broken heuristic must not break rendering
    }
  }
  return undefined;
}

/**
 * Hints derived from the name of the type in the data type registry. Each hint
 * only applies if the value actually looks like it, so a misleading type name
 * cannot cause a bad rendering.
 */
const NAME_HINTS: Array<{ name: RegExp; accepts: (value: string) => boolean; renderer: string; hint?: string }> = [
  {
    name: /licen[cs]e/i,
    accepts: (v) => SPDX_URL.test(v) || (!v.includes("/") && SPDX_ID.test(v)),
    renderer: "pid-component",
    hint: "SPDXType",
  },
  { name: /(locale|language)/i, accepts: (v) => LOCALE.test(v), renderer: "locale" },
  { name: /(url|uri|link|location|homepage)/i, accepts: (v) => /^https?:\/\//i.test(v), renderer: "url" },
  { name: /e-?mail/i, accepts: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), renderer: "email" },
  { name: /(date|time|created|modified|issued)/i, accepts: (v) => parseDate(v, { lenient: true }) !== undefined, renderer: "date" },
  { name: /orcid/i, accepts: (v) => /\d{4}-\d{4}-\d{4}-\d{3}[\dX]/.test(v), renderer: "pid-component", hint: "ORCIDType" },
  { name: /\bdoi\b/i, accepts: (v) => /10\.\d{4,}\//.test(v), renderer: "pid-component", hint: "DataCiteDOIType" },
];

registerDetector({
  id: "known-profile",
  priority: 5,
  detect: (value) => (typeof value === "string" && knownProfiles[value] ? { renderer: "profile" } : undefined),
});

registerDetector({
  id: "known-type",
  priority: 10,
  detect(value, ctx) {
    const known = knownTypes[ctx.type];
    if (!known) return undefined;
    // Structured values (also JSON stored in a string) cannot be rendered by link/text renderers.
    const structured = typeof value !== "string" ? true : isJsonContainer(value);
    if (structured && known.renderer !== "object" && known.renderer !== "json") return { renderer: "json" };
    return { renderer: known.renderer };
  },
});

registerDetector({
  id: "structured-value",
  priority: 20,
  detect: (value) => (typeof value !== "string" ? { renderer: "json" } : undefined),
});

registerDetector({
  id: "json-string",
  priority: 25,
  detect: (value) => (typeof value === "string" && isJsonContainer(value) ? { renderer: "json" } : undefined),
});

registerDetector({
  id: "type-registry",
  priority: 30,
  detect(value, ctx) {
    const name = ctx.typeInfo?.name;
    if (!name || typeof value !== "string") return undefined;
    return NAME_HINTS.find((h) => h.name.test(name) && h.accepts(value));
  },
});

registerDetector({
  id: "date",
  priority: 35,
  detect: (value) => (typeof value === "string" && parseDate(value) ? { renderer: "date" } : undefined),
});

registerDetector({
  id: "pid-component",
  priority: 40,
  detect(value) {
    const text = stringifyValue(value).trim();
    if (!text) return undefined;
    const key = pidComponentMatch(text);
    if (!key) return undefined;
    const mapped = PID_COMPONENT_MAPPING[key];
    if (mapped) return { renderer: mapped };
    return { renderer: "pid-component", hint: key };
  },
});

/** True if the detection says "this value is a handle that may point to another FDO". */
export function isHandleCandidate(value: unknown, detection: Detection): boolean {
  return detection.renderer === "handle" && typeof value === "string" && isResolvablePid(value);
}
