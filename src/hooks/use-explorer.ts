"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { addChild, createGraph, discoverChildren, setNodeProfile, trimGraph } from "@/lib/graph";
import { clearCache } from "@/lib/cache";
import { addToHistory, clearHistory, loadHistory } from "@/lib/history";
import { normalizePid } from "@/lib/resolvers";
import { inspectPid, resolveTypeInfo } from "@/lib/typing/inspect";
import type { GraphData, PidInspection } from "@/lib/types";
import { readUrlPid, writeUrlPid } from "@/lib/url";
import { useMessages } from "./use-messages";

export type Messages = ReturnType<typeof useMessages>;

export function useExplorer(initialPid: string | null) {
  const log = useMessages();
  const [current, setCurrent] = useState<PidInspection | null>(null);
  const [rootPid, setRootPid] = useState<string | null>(null);
  const [graph, setGraph] = useState<GraphData>({ nodes: [], links: [] });
  /** FDOs shown in the record view during this session; they stay visible (dimmed) in the graph. */
  const [visited, setVisited] = useState<ReadonlySet<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const requestId = useRef(0);
  const { info, error: logError } = log;

  /**
   * Loads one FDO into the record view; with `reset` also starts a new graph.
   * `url` controls the address bar: "push" for a new search, "replace" for graph
   * navigation, "none" when the URL already is the source (back/forward).
   */
  const load = useCallback(async (rawPid: string, reset: boolean, url: "push" | "replace" | "none" = "replace") => {
    const pid = normalizePid(rawPid);
    if (!pid) return;
    const id = ++requestId.current;
    if (url !== "none") writeUrlPid(pid, url);
    setLoading(true);
    info(reset ? `Loading FDO from user-provided PID ${pid}` : `Resolving new FDO with PID ${pid}`);
    try {
      // A user-entered search re-fetches the record instead of reusing a cached result.
      if (url === "push") clearCache(`record:${pid}`);
      const inspection = await inspectPid(pid);
      if (id !== requestId.current) return;
      if (inspection.kind !== "fdo") logError(`Provided PID ${pid} is no FDO.`);

      setCurrent(inspection);
      if (reset) {
        setRootPid(pid);
        setGraph(createGraph(pid, inspection.profile));
        setVisited(new Set([pid]));
      } else {
        setVisited((v) => (v.has(pid) ? v : new Set(v).add(pid)));
        setGraph((g) => setNodeProfile(g, pid, inspection.profile));
      }
      setHistory(addToHistory(pid));

      const children = await discoverChildren(inspection, { inspect: inspectPid, typeInfo: resolveTypeInfo });
      if (id !== requestId.current) return;
      for (const child of children) info(`Adding child FDO with pid ${child.pid} to parent ${pid}`);
      setGraph((g) => children.reduce((acc, child) => addChild(acc, pid, child), g));
      if (children.length) setHistory(addToHistory(children.map((c) => c.pid)));
    } catch (error) {
      if (id !== requestId.current) return;
      logError(error instanceof Error ? error.message : `Failed to load ${pid}`);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [info, logError]);

  const search = useCallback((pid: string) => load(pid, true, "push"), [load]);
  const resolveChild = useCallback((pid: string) => load(pid, false, "replace"), [load]);

  /** Drops everything but the current FDO and its direct neighbours from the graph. */
  const resetGraph = useCallback(() => {
    if (!current) return;
    setGraph((g) => trimGraph(g, current.pid));
    setVisited(new Set([current.pid]));
    info("Graph reset to the current FDO.");
  }, [current, info]);

  const clear = useCallback(() => {
    clearHistory();
    setHistory([]);
    info("History cleared.");
  }, [info]);

  useEffect(() => {
    const stored = loadHistory();
    // localStorage is only available after hydration, so it has to be read in an effect
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHistory(stored);
    if (stored.length) info(`Loaded ${stored.length} PIDs from history.`);
    if (initialPid) {
      info(`Loading PID ${initialPid} from query parameter.`);
      void load(initialPid, true, "none");
    }
    const onPop = () => {
      const pid = readUrlPid();
      if (pid) void load(pid, true, "none");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // only on mount; later navigation is driven by the search form
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { log, current, rootPid, graph, visited, loading, history, search, resolveChild, resetGraph, clearHistory: clear };
}
