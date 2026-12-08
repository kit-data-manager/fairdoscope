"use client";

import { ExternalLink, RefreshCw, Loader2 } from "lucide-react";
import { createElement, useEffect, useState, type ComponentType } from "react";
import { PidPreview } from "@/components/pid-preview";
import { DurationPreview, JsonPreview, LocalePreview } from "@/components/pid-widgets";
import { parseDate } from "@/lib/typing/dates";
import { isSpdxLicenseUrl } from "@/lib/typing/detect";
import {knownProfiles, knownValues} from "@/lib/typing/known-types";
import { handleUrl, isPidLike } from "@/lib/typing/pid-utils";
import { inspectPid, resolveTypeInfo } from "@/lib/typing/inspect";
import type { PidInspection } from "@/lib/types";
import { stringifyValue } from "@/lib/utils";

/**
 * Value renderers.
 *
 * A renderer is a React component that receives the raw value of a record entry.
 * To add one: write the component, add it to `valueRenderers` below under a new
 * key, then point to that key from `known-types.ts` or a detector in
 * `src/lib/typing/detect.ts`.
 */
export interface ValueRendererProps {
  value: unknown;
  /** Type key of the record entry. */
  type: string;
  /** Optional renderer specific hint produced by detection. */
  hint?: string;
  /** Called to load another FDO into the record view and graph. */
  onResolve: (pid: string) => void;
}

const linkClass = "inline-flex items-center gap-1 break-all text-accent hover:underline";

function TextValue({ value }: ValueRendererProps) {
  const text = stringifyValue(value);
  return <span className="break-words">{stringifyValue(knownValues[text] ? knownValues[text].name : text)}</span>;
}

function UrlValue({ value }: ValueRendererProps) {
  const text = stringifyValue(value);
  if (!/^https?:\/\//i.test(text)) return <TextValue value={value} type="" onResolve={() => {}} />;
  return (
    <a href={text} target="_blank" rel="noreferrer noopener" className={linkClass}>
      {text}
      <ExternalLink className="size-3 shrink-0" aria-hidden />
    </a>
  );
}

function EmailValue({ value }: ValueRendererProps) {
  const text = stringifyValue(value);
  return (
    <a href={`mailto:${text}`} className={linkClass}>
      {text}
    </a>
  );
}

/** Dates in many formats, normalised and formatted by pid-component. Values without a time zone are shown as local time. */
function DateValue({ value }: ValueRendererProps) {
  const text = stringifyValue(value);
  const parsed = parseDate(text, { lenient: true });
  if (!parsed) return <TextValue value={value} type="" onResolve={() => {}} />;
  return (
    <span title={parsed.iso === text.trim() ? undefined : text}>
      <PidPreview value={parsed.iso} renderer="DateType" levelOfSubcomponents={0} emphasize={false} />
    </span>
  );
}

const ISO_DURATION = /^P(?=.*\d)(\d+Y)?(\d+M)?(\d+W)?(\d+D)?(T(\d+(\.\d+)?H)?(\d+(\.\d+)?M)?(\d+(\.\d+)?S)?)?$/;

function DurationValue({ value }: ValueRendererProps) {
  const text = stringifyValue(value);
  if (!ISO_DURATION.test(text)) return <TextValue value={value} type="" onResolve={() => {}} />;
  return (
    <div className="space-y-1">
      <span className="font-mono text-xs">{text}</span>
      <DurationPreview isoDuration={text} />
    </div>
  );
}

function LocaleValue({ value }: ValueRendererProps) {
  const text = stringifyValue(value);
  if (!/^[a-zA-Z]{2}(-[A-Z]{2})?$/.test(text)) return <TextValue value={value} type="" onResolve={() => {}} />;
  return <LocalePreview locale={text} />;
}

/** Small flat objects stay inline; anything bigger gets the collapsible tree viewer. */
function isCompact(data: unknown): boolean {
  if (!data || typeof data !== "object" || Array.isArray(data)) return typeof data !== "object";
  const entries = Object.values(data as Record<string, unknown>);
  return entries.length <= 4 && entries.every((v) => v === null || typeof v !== "object") && JSON.stringify(data).length < 160;
}

function JsonValue({ value }: ValueRendererProps) {
  let data: unknown = value;
  if (typeof value === "string") {
    try {
      data = JSON.parse(value);
    } catch {
      data = value;
    }
  }
  if (data !== null && typeof data === "object" && !isCompact(data)) {
    return (
      <div className="w-full min-w-0">
        <JsonPreview data={data} />
      </div>
    );
  }
  return (
    <pre className="max-h-64 max-w-full overflow-auto rounded-md bg-surface-muted p-2 font-mono text-xs">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}
/** JSON objects that point to an identifier via an `id` property (e.g. `pidIssuer`). */
function ObjectValue({ value, type, onResolve }: ValueRendererProps) {
  let data: unknown = value;
  if (typeof value === "string") {
    try {
      //cope with Python-serialized JSON
      data = JSON.parse(value.replace(/'/g, '"'));
    } catch {
      return <TextValue value={value} type={type} onResolve={onResolve} />;
    }
  }
  const id = data && typeof data === "object" ? (data as { id?: unknown }).id : undefined;
  if (typeof id === "string" && /^https?:\/\//i.test(id)) {
    return <UrlValue value={id} type={type} onResolve={onResolve} />;
  }
  return <JsonValue value={data} type={type} onResolve={onResolve} />;
}

/**
 * Handles are inspected lazily: FDOs can be loaded into the view, data types
 * link to their registry page, anything else links to the handle resolver.
 */
function HandleValue({ value, type, onResolve }: ValueRendererProps) {
  const pid = stringifyValue(value);
  const [inspection, setInspection] = useState<PidInspection | "error" | undefined>();

  useEffect(() => {
    if (!isPidLike(pid)) return;
    let active = true;
    inspectPid(pid).then(
      (result) => active && setInspection(result),
      () => active && setInspection("error"),
    );
    return () => {
      active = false;
    };
  }, [pid]);

  const text = knownValues[pid] ? knownValues[pid].name : pid;

  // Not a handle: show it as plain text instead of linking it to hdl.handle.net.
  if (!isPidLike(pid)) return <TextValue value={value} type={type} onResolve={onResolve} />;

  if (!inspection) {
    return (
      <span className="inline-flex items-center gap-1 break-all text-muted">
        <Loader2 className="size-3 animate-spin" aria-hidden />
        {text}
      </span>
    );
  }
  if (inspection !== "error" && inspection.kind === "fdo") {
    return (
      <button
        type="button"
        onClick={() => onResolve(pid)}
        className={`${linkClass} cursor-pointer text-left`}
        title="Load this FAIR Digital Object"
      >
        {text}
        <RefreshCw className="size-3 shrink-0" aria-hidden />
      </button>
    );
  }
  const href = inspection !== "error" && inspection.kind === "type" ? `${handleUrl(pid)}?locatt=view:ui` : handleUrl(pid);
  return (
    <a href={href} target="_blank" rel="noreferrer noopener" className={linkClass}>
      {text}
      <ExternalLink className="size-3 shrink-0" aria-hidden />
      <span className="sr-only">{type}</span>
    </a>
  );
}

/** FDO profiles are shown by name; the PID is kept in the tooltip. */
function ProfileValue({ value }: ValueRendererProps) {
  const pid = stringifyValue(value);
  const [resolved, setResolved] = useState<{ pid: string; name?: string; uiUrl?: string } | undefined>();

  useEffect(() => {
    if (knownProfiles[pid]) return;
    let active = true;
    resolveTypeInfo(pid).then((info) => active && setResolved({ pid, name: info.name, uiUrl: info.uiUrl }));
    return () => {
      active = false;
    };
  }, [pid]);

  const info = resolved?.pid === pid ? resolved : undefined;
  const name = knownProfiles[pid]?.name ?? info?.name;
  return (
    <a
      href={info?.uiUrl ?? `${handleUrl(pid)}?locatt=view:ui`}
      target="_blank"
      rel="noreferrer noopener"
      className={linkClass}
      title={pid}
    >
      {name ?? pid}
      <ExternalLink className="size-3 shrink-0" aria-hidden />
    </a>
  );
}

/** SPDX license identifiers and URLs get the pid-component license card, any other URL a plain link. */
function LicenseValue(props: ValueRendererProps) {
  const text = stringifyValue(props.value).trim();
  const spdx = isSpdxLicenseUrl(text) || (/^[\w.\-+]+$/.test(text) && /[A-Za-z]/.test(text));
  if (spdx) return <PidPreview value={text} renderer="SPDXType" levelOfSubcomponents={0} />;
  return <UrlValue {...props} />;
}

/** Rich preview from the pid-component web component (ORCID, DOI, ROR, SPDX, ISBN, ...). */
function PidComponentValue({ value, hint }: ValueRendererProps) {
  return <PidPreview value={stringifyValue(value)} renderer={hint} levelOfSubcomponents={0} />;
}

export const valueRenderers: Record<string, ComponentType<ValueRendererProps>> = {
  text: TextValue,
  url: UrlValue,
  email: EmailValue,
  date: DateValue,
  duration: DurationValue,
  locale: LocaleValue,
  profile: ProfileValue,
  license: LicenseValue,
  json: JsonValue,
  object: ObjectValue,
  handle: HandleValue,
  "pid-component": PidComponentValue,
};

export function getValueRenderer(key: string): ComponentType<ValueRendererProps> {
  return valueRenderers[key] ?? TextValue;
}

export function ValueRenderer({ renderer, ...props }: ValueRendererProps & { renderer: string }) {
  return createElement(getValueRenderer(renderer), props);
}
