"use client";

import { MessageSquare, Network, Table2, Tag, Code2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import logo from "@/assets/logo.png";
import { useExplorer } from "@/hooks/use-explorer";
import { profileName } from "@/lib/typing/known-types";
import { BadgePanel, PidComponentPanel } from "./badge-panel";
import dynamic from "next/dynamic";
import { MessagesPanel } from "./messages-panel";
import { RecordTable, type RecordMode } from "./record-table";
import { AboutDialog } from "./about-dialog";
import { SearchBar } from "./search-bar";
import { ThemeToggle } from "./theme-toggle";
import { Card } from "./ui";
import { cn } from "@/lib/utils";

const DEFAULT_PID = "21.T11981/6ab464ed-978b-4996-876f-f68ea913a308";

// d3 is only needed once the graph is on screen, so keep it out of the first-paint bundle.
const FdoGraph = dynamic(() => import("./fdo-graph").then((m) => m.FdoGraph), {
  ssr: false,
  loading: () => <p className="text-sm text-muted">Loading graph…</p>,
});

export function Explorer({ initialPid }: { initialPid: string | null }) {
  const { log, current, graph, visited, loading, history, search, resolveChild, resetGraph, clearHistory } =
    useExplorer(initialPid);
  const [mode, setMode] = useState<RecordMode>("interactive");
  const errorCount = log.messages.filter((m) => m.level === "error").length;

  return (
    <>
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
          <Image src={logo} alt="" width={44} height={44} className="rounded-full" priority />
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold leading-tight">FAIR-DOscope</h1>
            <p className="truncate text-sm text-muted">Explore the facets of FAIR Digital Objects</p>
          </div>
          <div className="flex items-center gap-2">
            <AboutDialog />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-4 py-6">
        <SearchBar
          initialValue={initialPid ?? DEFAULT_PID}
          history={history}
          loading={loading}
          onSearch={search}
          onClearHistory={clearHistory}
        />

        <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Card
            title="PID Information Record"
            icon={<Table2 className="size-4" aria-hidden />}
            actions={
              <div role="group" aria-label="Rendering mode" className="inline-flex rounded-lg border border-border p-0.5 text-sm">
                {(["plain", "interactive"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    onClick={() => {
                      setMode(m);
                      log.info(`Setting rendering to ${m} mode.`);
                    }}
                    className={cn(
                      "cursor-pointer rounded-md px-3 py-1 capitalize transition-colors",
                      mode === m ? "bg-accent text-accent-foreground" : "text-muted hover:bg-surface-muted",
                    )}
                  >
                    {m}
                  </button>
                ))}
              </div>
            }
          >
            {current ? (
              <div className="space-y-4">
                <p className="text-sm text-muted">
                  <span className="break-all font-mono text-foreground">{current.pid}</span>
                  {" · "}
                  {current.kind === "fdo"
                    ? `FDO, profile ${profileName(current.profile)}`
                    : current.kind === "type"
                      ? "Data type"
                      : "Not an FDO"}
                </p>
                <div className="pt-1">
                  <RecordTable record={current.record} mode={mode} onResolve={resolveChild} />
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted">
                {loading ? "Loading…" : "Enter a PID above to inspect its record."}
              </p>
            )}
          </Card>

          <div className="space-y-4">
            <Card title="FAIR DO Graph" icon={<Network className="size-4" aria-hidden />}>
              <FdoGraph
                graph={graph}
                currentPid={current?.pid ?? null}
                visited={visited}
                onSelect={resolveChild}
                onReset={resetGraph}
              />
            </Card>
              <Card title="FDO Badge" icon={<Tag className="size-4" aria-hidden />} collapsible defaultOpen={false}>
                  <BadgePanel pid={current?.pid ?? null} log={log} />
              </Card>
            <Card title="PID Component" icon={<Code2 className="size-4" aria-hidden />} collapsible defaultOpen={false}>
              <PidComponentPanel pid={current?.pid ?? null} log={log} />
            </Card>
          </div>
        </div>

        <Card
          title="Messages"
          icon={<MessageSquare className="size-4" aria-hidden />}
          collapsible
          defaultOpen={false}
          badge={
            log.messages.length > 0 && (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs font-medium",
                  errorCount > 0 ? "bg-danger/15 text-danger" : "bg-surface-muted text-muted",
                )}
              >
                {log.messages.length}
                {errorCount > 0 && ` · ${errorCount} error${errorCount > 1 ? "s" : ""}`}
              </span>
            )
          }
        >
          <MessagesPanel log={log} />
        </Card>
      </main>

      <footer className="border-t border-border py-4 text-center text-xs text-muted">
        © 2026 Karlsruhe Institute of Technology (KIT) ·{" "}
        <a className="text-accent hover:underline" href="https://github.com/kit-data-manager/fairdoscope">
          GitHub
        </a>
      </footer>
    </>
  );
}
