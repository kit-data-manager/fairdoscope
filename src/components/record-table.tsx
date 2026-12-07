"use client";

import { ExternalLink } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { detect } from "@/lib/typing/detect";
import { knownTypes } from "@/lib/typing/known-types";
import { resolveTypeInfo } from "@/lib/typing/inspect";
import { handleUrl, isResolvablePid } from "@/lib/typing/pid-utils";
import type { PidRecord, PidValue, TypeInfo } from "@/lib/types";
import { cn, stringifyValue } from "@/lib/utils";
import { ValueRenderer } from "@/renderers";
import { TypeIcon } from "./icons";

export type RecordMode = "plain" | "interactive";

function useTypeInfo(type: string, enabled: boolean): TypeInfo | undefined {
  const [state, setState] = useState<{ type: string; info: TypeInfo } | undefined>();
  useEffect(() => {
    if (!enabled || knownTypes[type] || !isResolvablePid(type)) return;
    let active = true;
    resolveTypeInfo(type).then((info) => active && setState({ type, info }));
    return () => {
      active = false;
    };
  }, [type, enabled]);
  return state?.type === type ? state.info : undefined;
}

function TypeCell({ type, mode, info }: { type: string; mode: RecordMode; info?: TypeInfo }) {
  const known = knownTypes[type];
  if (mode === "plain") return <span className="break-all font-mono text-xs">{type}</span>;

  const name = known?.name ?? info?.name;
  const content = (
    <>
      <TypeIcon name={known?.icon} className="size-4 shrink-0 text-muted" />
      <span className="break-words font-medium">{name ?? type}</span>
    </>
  );
  if (!isResolvablePid(type)) return <span className="inline-flex items-center gap-2">{content}</span>;
  return (
    <div className="flex flex-col gap-0.5">
      <a
        href={info?.uiUrl ?? `${handleUrl(type)}?locatt=view:ui`}
        target="_blank"
        rel="noreferrer noopener"
        className="inline-flex items-center gap-2 text-accent hover:underline"
        title={info?.description ?? type}
      >
        {content}
        <ExternalLink className="size-3 shrink-0 opacity-60" aria-hidden />
      </a>
      {name && <span className="break-all pl-6 font-mono text-[11px] text-muted">{type}</span>}
    </div>
  );
}

function ValueCell({
  value,
  mode,
  info,
  onResolve,
}: {
  value: PidValue;
  mode: RecordMode;
  info?: TypeInfo;
  onResolve: (pid: string) => void;
}) {
  const detection = useMemo(
    () => detect(value.data.value, { type: value.type, format: value.data.format, typeInfo: info }),
    [value, info],
  );
  if (mode === "plain") return <span className="break-all font-mono text-xs">{stringifyValue(value.data.value)}</span>;
  return (
    <div className="flex flex-wrap items-start gap-2" title={`Detected by: ${detection.source}`}>
      <ValueRenderer
        renderer={detection.renderer}
        value={value.data.value}
        type={value.type}
        hint={detection.hint}
        onResolve={onResolve}
      />
    </div>
  );
}

function Row({ value, mode, onResolve }: { value: PidValue; mode: RecordMode; onResolve: (pid: string) => void }) {
  const info = useTypeInfo(value.type, mode === "interactive");
  return (
    <div role="row" className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[minmax(10rem,18rem)_1fr] sm:gap-4">
      <div role="rowheader" className="min-w-0">
        <TypeCell type={value.type} mode={mode} info={info} />
      </div>
      <div role="cell" className="min-w-0">
        <ValueCell value={value} mode={mode} info={info} onResolve={onResolve} />
      </div>
    </div>
  );
}

export function RecordTable({
  record,
  mode,
  onResolve,
}: {
  record: PidRecord;
  mode: RecordMode;
  onResolve: (pid: string) => void;
}) {
  if (record.values.length === 0) return <p className="p-4 text-sm text-muted">This record has no values.</p>;
  return (
    <div role="table" aria-label={`PID record of ${record.pid}`} className={cn("-m-4 divide-y divide-border")}>
      <div role="row" className="hidden grid-cols-[minmax(10rem,18rem)_1fr] gap-4 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted sm:grid">
        <div role="columnheader">Type</div>
        <div role="columnheader">Value</div>
      </div>
      {record.values.map((value) => (
        <Row key={`${value.index}-${value.type}`} value={value} mode={mode} onResolve={onResolve} />
      ))}
    </div>
  );
}
