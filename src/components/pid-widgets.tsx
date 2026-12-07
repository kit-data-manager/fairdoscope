"use client";

import dynamic from "next/dynamic";
import { useTheme } from "next-themes";

const loading = () => <span className="text-sm text-muted">Loading…</span>;

const JsonViewer = dynamic(() => import("@kit-data-manager/react-pid-component").then((m) => m.JsonViewer), {
  ssr: false,
  loading,
});
const LocaleVisualization = dynamic(
  () => import("@kit-data-manager/react-pid-component").then((m) => m.LocaleVisualization),
  { ssr: false, loading },
);
const DurationCalculator = dynamic(
  () => import("@kit-data-manager/react-pid-component").then((m) => m.DurationCalculator),
  { ssr: false, loading },
);

function useDark(): boolean {
  return useTheme().resolvedTheme === "dark";
}

/** Collapsible tree view of JSON data (pid-component json-viewer). */
export function JsonPreview({ data, maxHeight = 260 }: { data: string | object; maxHeight?: number }) {
  return <JsonViewer data={data} theme={useDark() ? "dark" : "light"} viewMode="tree" maxHeight={maxHeight} />;
}

/** Language / region with flag (pid-component locale-visualization). */
export function LocalePreview({ locale }: { locale: string }) {
  return <LocaleVisualization locale={locale} showFlag />;
}

/** Breakdown of an ISO 8601 duration (pid-component duration-calculator). */
export function DurationPreview({ isoDuration }: { isoDuration: string }) {
  return <DurationCalculator isoDuration={isoDuration} darkMode={useDark()} />;
}
