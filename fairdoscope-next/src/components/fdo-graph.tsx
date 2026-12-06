"use client";

import * as d3 from "d3";
import { LocateFixed, Maximize2, Minimize2, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { curveOffsets, focusView, incomingRelations, nodeLabel, seedPositions } from "@/lib/graph";
import { profileColor, profileName } from "@/lib/typing/known-types";
import type { GraphData, GraphDepth, ViewNode } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "./ui";

interface SimNode extends d3.SimulationNodeDatum, ViewNode {
  label: string;
}
interface SimLink extends d3.SimulationLinkDatum<SimNode> {
  type: string;
  dim: boolean;
}

interface FdoGraphProps {
  graph: GraphData;
  /** The FDO currently shown in the record table; drawn larger and kept in the centre. */
  currentPid: string | null;
  /** FDOs opened so far; they stay visible, dimmed, when they are outside of the focus. */
  visited: ReadonlySet<string>;
  onSelect: (pid: string) => void;
  /** Drops everything but the current FDO and its neighbours. */
  onReset: () => void;
}

const RADIUS = 6;
const RADIUS_CURRENT = 10;
const DIM_OPACITY = 0.3;
const MAX_LABELLED_NEIGHBOURS = 10;
const MAX_LABEL_LENGTH = 40;
const DEPTHS: Array<{ value: GraphDepth; label: string }> = [
  { value: 1, label: "1 hop" },
  { value: 2, label: "2 hops" },
  { value: "all", label: "All" },
];

const idOf = (end: string | number | SimNode): string => (typeof end === "object" ? end.id : String(end));
const truncate = (text: string) => (text.length > MAX_LABEL_LENGTH ? `${text.slice(0, MAX_LABEL_LENGTH - 1)}…` : text);

interface Scene {
  root: d3.Selection<SVGGElement, unknown, null, undefined>;
  defs: d3.Selection<SVGDefsElement, unknown, null, undefined>;
  zoom: d3.ZoomBehavior<SVGSVGElement, unknown>;
}

export function FdoGraph({ graph, currentPid, visited, onSelect, onReset }: FdoGraphProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const scene = useRef<Scene | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [depth, setDepth] = useState<GraphDepth>(1);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [fullscreen, setFullscreen] = useState(false);
  // Nodes keep their place for as long as the graph belongs to the same root FDO.
  const nodeStore = useRef(new Map<string, SimNode>());
  const layoutRoot = useRef<string | undefined>(undefined);
  const viewNodes = useRef<SimNode[]>([]);
  const fitRef = useRef<(animate?: boolean) => void>(() => {});
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  });

  const view = useMemo(
    () => focusView(graph, currentPid, depth, visited, hidden),
    [graph, currentPid, depth, visited, hidden],
  );
  const relationTypes = useMemo(() => Array.from(new Set(graph.links.map((l) => l.type))), [graph.links]);
  const profiles = useMemo(() => Array.from(new Set(view.nodes.map((n) => n.profile))), [view.nodes]);
  const color = useMemo(() => d3.scaleOrdinal<string, string>(relationTypes, d3.schemeTableau10), [relationTypes]);
  const focusCount = view.nodes.filter((n) => !n.dim).length;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize({ width: Math.floor(entry.contentRect.width), height: Math.floor(entry.contentRect.height) }),
    );
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFullscreen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  // The drawing surface is created once; later updates only change what differs.
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const svg = d3.select(svgEl);
    const defs = svg.append("defs");
    const root = svg.append("g");
    root.append("g").attr("class", "links").attr("fill", "none").attr("stroke-width", 1.5);
    root.append("g").attr("class", "nodes");
    root
      .append("g")
      .attr("class", "labels")
      .attr("pointer-events", "none")
      .attr("font-size", 10);
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.2, 8])
      .on("zoom", ({ transform }) => root.attr("transform", transform.toString()));
    svg.call(zoom);
    scene.current = { root, defs, zoom };
    return () => {
      svg.on(".zoom", null);
      svg.selectAll("*").remove();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    const svgEl = svgRef.current;
    const current = scene.current;
    if (!svgEl || !current) return;
    const { root, defs, zoom } = current;
    const svg = d3.select(svgEl);

    const rect = svgEl.getBoundingClientRect();
    const w = size.width || rect.width || 640;
    const h = size.height || rect.height || 420;
    svg.attr("viewBox", [-w / 2, -h / 2, w, h].join(" "));

    const rootPid = graph.nodes[0]?.id;
    const rootChanged = layoutRoot.current !== rootPid;
    if (rootChanged) {
      nodeStore.current.clear();
      layoutRoot.current = rootPid;
    }

    // Reuse node objects so nothing that is already placed is moved.
    const store = nodeStore.current;
    const known = new Map<string, { x: number; y: number }>();
    const fresh: string[] = [];
    const nodes = view.nodes.map((n): SimNode => {
      const label = nodeLabel(n.id, incomingRelations(graph.links, n.id), profileName(n.profile));
      const existing = store.get(n.id);
      if (existing) {
        known.set(n.id, { x: existing.x ?? 0, y: existing.y ?? 0 });
        return Object.assign(existing, n, { label });
      }
      const created: SimNode = { ...n, label };
      store.set(n.id, created);
      fresh.push(n.id);
      return created;
    });
    viewNodes.current = nodes;
    const links: SimLink[] = view.links.map((l) => ({ source: l.source, target: l.target, type: l.type, dim: l.dim }));

    // New nodes are laid out in one go (not animated) with everything else held in place.
    if (fresh.length) {
      const allFresh = fresh.length === nodes.length;
      const seeds = seedPositions(fresh, view.links, known);
      for (const n of nodes) {
        const seed = seeds.get(n.id);
        if (seed && fresh.includes(n.id)) Object.assign(n, seed);
      }
      const simulation = d3
        .forceSimulation(nodes)
        .stop()
        .force("link", d3.forceLink<SimNode, SimLink>(links).id((d) => d.id).distance(nodes.length > 20 ? 90 : 70))
        .force("charge", d3.forceManyBody().strength(-Math.max(120, 320 - nodes.length * 4)))
        .force("collide", d3.forceCollide<SimNode>((d) => (d.id === currentPid ? RADIUS_CURRENT : RADIUS) + 10))
        .alpha(allFresh ? 1 : 0.6);
      if (allFresh) {
        simulation.force("x", d3.forceX().strength(0.04)).force("y", d3.forceY().strength(0.04));
      }
      for (const n of nodes) {
        if (!fresh.includes(n.id)) {
          n.fx = n.x;
          n.fy = n.y;
        }
      }
      simulation.tick(300);
      for (const n of nodes) {
        n.fx = n.x;
        n.fy = n.y;
      }
    }

    const offsets = curveOffsets(view.links);
    const labelled = focusCount <= MAX_LABELLED_NEIGHBOURS + 1;
    const showLabel = (d: SimNode) => (d.id === currentPid || (labelled && !d.dim) ? 1 : 0);
    const nodeOpacity = (d: SimNode) => (d.dim ? DIM_OPACITY : 1);
    const linkOpacity = (d: SimLink) => (d.dim ? DIM_OPACITY : 1);
    const centre = nodes.find((n) => n.id === currentPid);

    defs
      .selectAll("marker")
      .data(relationTypes)
      .join("marker")
      .attr("id", (_, i) => `arrow-${i}`)
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 17)
      .attr("refY", 0)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto")
      .selectAll("path")
      .data((d) => [d])
      .join("path")
      .attr("fill", (d) => color(d))
      .attr("d", "M0,-5L10,0L0,5");

    const fade = "opacity .2s";
    const link = root
      .select<SVGGElement>(".links")
      .selectAll<SVGPathElement, SimLink>("path")
      .data(links, (d) => `${idOf(d.source)}|${idOf(d.target)}|${d.type}`)
      .join((enter) => enter.append("path").style("transition", fade))
      .attr("stroke", (d) => color(d.type))
      .attr("marker-end", (d) => `url(#arrow-${relationTypes.indexOf(d.type)})`)
      .style("opacity", linkOpacity);
    link.selectAll("title").data((d) => [d]).join("title").text((d) => d.type);

    const node = root
      .select<SVGGElement>(".nodes")
      .selectAll<SVGCircleElement, SimNode>("circle")
      .data(nodes, (d) => d.id)
      .join((enter) => enter.append("circle").style("cursor", "pointer").style("transition", fade))
      .attr("r", (d) => (d.id === currentPid ? RADIUS_CURRENT : RADIUS))
      .attr("fill", (d) => profileColor(d.profile))
      .attr("stroke", (d) => (d.id === currentPid ? "var(--accent)" : "var(--surface)"))
      .attr("stroke-width", (d) => (d.id === currentPid ? 3 : 1.5))
      .style("opacity", nodeOpacity)
      .on("click", (_, d) => d.id !== currentPid && onSelectRef.current(d.id));
    node
      .selectAll("title")
      .data((d) => [d])
      .join("title")
      .text((d) => `${d.label}\nPID: ${d.id}${d.dim ? "\n(history)" : ""}`);

    const label = root
      .select<SVGGElement>(".labels")
      .selectAll<SVGTextElement, SimNode>("text")
      .data(nodes, (d) => d.id)
      .join((enter) =>
        enter
          .append("text")
          .style("transition", fade)
          .attr("fill", "var(--foreground)")
          .attr("stroke", "var(--surface-muted)")
          .attr("stroke-width", 3)
          .attr("paint-order", "stroke"),
      )
      .text((d) => truncate(d.label))
      .attr("font-weight", (d) => (d.id === currentPid ? 600 : 400))
      .style("opacity", showLabel);

    const place = () => {
      link.attr("d", (d, i) => {
        const s = nodes.find((n) => n.id === idOf(d.source));
        const t = nodes.find((n) => n.id === idOf(d.target));
        const [sx, sy, tx, ty] = [s?.x ?? 0, s?.y ?? 0, t?.x ?? 0, t?.y ?? 0];
        const bend = offsets[i];
        if (!bend) return `M${sx},${sy}L${tx},${ty}`;
        const cx = (sx + tx) / 2 - (ty - sy) * bend;
        const cy = (sy + ty) / 2 + (tx - sx) * bend;
        return `M${sx},${sy}Q${cx},${cy} ${tx},${ty}`;
      });
      node.attr("cx", (d) => d.x ?? 0).attr("cy", (d) => d.y ?? 0);
      // Labels point away from the current FDO so they do not run over its neighbours.
      const originX = centre?.x ?? 0;
      label
        .attr("text-anchor", (d) => ((d.x ?? 0) >= originX ? "start" : "end"))
        .attr("x", (d) => {
          const gap = (d.id === currentPid ? RADIUS_CURRENT : RADIUS) + 5;
          return (d.x ?? 0) + ((d.x ?? 0) >= originX ? gap : -gap);
        })
        .attr("y", (d) => (d.y ?? 0) + 3.5);
    };
    place();

    const highlight = (id: string | null) => {
      const near = new Set<string>(id ? [id] : []);
      if (id) {
        for (const l of links) {
          if (idOf(l.source) === id) near.add(idOf(l.target));
          if (idOf(l.target) === id) near.add(idOf(l.source));
        }
      }
      node.style("opacity", (d) => (id === null ? nodeOpacity(d) : near.has(d.id) ? 1 : 0.12));
      label.style("opacity", (d) => (id === null ? showLabel(d) : near.has(d.id) ? 1 : 0));
      link.style("opacity", (d) =>
        id === null ? linkOpacity(d) : idOf(d.source) === id || idOf(d.target) === id ? 1 : 0.06,
      );
    };
    node.on("mouseover", (_, d) => highlight(d.id)).on("mouseout", () => highlight(null));

    // Dragging only moves the node; the rest of the layout stays where it is.
    node.call(
      d3
        .drag<SVGCircleElement, SimNode>()
        .on("drag", (event, d) => {
          d.x = d.fx = event.x;
          d.y = d.fy = event.y;
          place();
        }),
    );

    const fit = (animate = true) => {
      const shown = viewNodes.current;
      if (!shown.length) return;
      const xs = shown.map((n) => n.x ?? 0);
      const ys = shown.map((n) => n.y ?? 0);
      const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const pad = 60;
      const k = Math.min(2, Math.max(0.2, Math.min(w / (maxX - minX + 2 * pad), h / (maxY - minY + 2 * pad))));
      const target = d3.zoomIdentity.scale(k).translate(-(minX + maxX) / 2, -(minY + maxY) / 2);
      if (animate) svg.transition().duration(400).call(zoom.transform, target);
      else svg.call(zoom.transform, target);
    };
    fitRef.current = fit;

    // The camera stays where it is, unless it is a new graph or something would be out of sight.
    const t = d3.zoomTransform(svgEl);
    const margin = 24;
    const outOfSight = nodes.some((n) => {
      const sx = t.applyX(n.x ?? 0);
      const sy = t.applyY(n.y ?? 0);
      return Math.abs(sx) > w / 2 - margin || Math.abs(sy) > h / 2 - margin;
    });
    if (rootChanged) fit(false);
    else if (outOfSight) fit(true);
  }, [view, graph, currentPid, size, relationTypes, color, focusCount]);
  const toggleType = (type: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (!next.delete(type)) next.add(type);
      return next;
    });

  const empty = graph.nodes.length === 0;

  return (
    <div className={cn(fullscreen ? "fixed inset-0 z-50 flex flex-col gap-3 overflow-auto bg-surface p-4" : "relative")}>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs" style={fullscreen ? { marginBottom: 0 } : undefined}>
        <div role="group" aria-label="Graph depth" className="inline-flex overflow-hidden rounded-lg border border-border">
          {DEPTHS.map(({ value, label }) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={depth === value}
              onClick={() => setDepth(value)}
              className={cn(
                "cursor-pointer px-3 py-1.5 font-medium transition-colors",
                depth === value ? "bg-accent text-accent-foreground" : "bg-surface hover:bg-surface-muted",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <Button variant="secondary" className="min-h-8 px-2 py-1 text-xs" onClick={() => fitRef.current()} title="Fit graph to view">
          <LocateFixed className="size-3.5" aria-hidden /> Fit
        </Button>
        <Button
          variant="secondary"
          className="min-h-8 px-2 py-1 text-xs"
          onClick={onReset}
          disabled={!currentPid}
          title="Forget the history trail and keep only the current FDO and its neighbours"
        >
          <RotateCcw className="size-3.5" aria-hidden /> Reset
        </Button>
        <Button
          variant="secondary"
          className="min-h-8 px-2 py-1 text-xs"
          onClick={() => setFullscreen((f) => !f)}
          aria-pressed={fullscreen}
          title={fullscreen ? "Leave fullscreen (Esc)" : "Fullscreen"}
        >
          {fullscreen ? <Minimize2 className="size-3.5" aria-hidden /> : <Maximize2 className="size-3.5" aria-hidden />}
          <span className="sr-only sm:not-sr-only">{fullscreen ? "Close" : "Expand"}</span>
        </Button>
        {!empty && (
          <span className="ml-auto text-muted">
            {focusCount} shown · {view.nodes.length - focusCount} in history · {graph.nodes.length} discovered
          </span>
        )}
      </div>

      <div className={cn("relative", fullscreen && "min-h-0 flex-1")}>
        <svg
          ref={svgRef}
          role="img"
          aria-label="Graph of related FAIR Digital Objects"
          className={cn("w-full touch-none rounded-lg bg-surface-muted", fullscreen ? "h-full" : "h-[420px]")}
        />
        {empty && (
          <p className="absolute inset-0 grid place-items-center text-sm text-muted">Load an FDO to see its graph.</p>
        )}
      </div>

      {!empty && (
        <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
          <ul className="space-y-1" aria-label="Relation types">
            {relationTypes.map((type) => {
              const off = hidden.has(type);
              return (
                <li key={type}>
                  <button
                    type="button"
                    aria-pressed={!off}
                    onClick={() => toggleType(type)}
                    title={off ? "Show this relation" : "Hide this relation"}
                    className={cn("flex cursor-pointer items-center gap-2 text-left hover:underline", off && "opacity-40 line-through")}
                  >
                    <span className="h-0.5 w-4 shrink-0 rounded" style={{ background: color(type) }} />
                    {type}
                  </button>
                </li>
              );
            })}
          </ul>
          <ul className="space-y-1" aria-label="Profiles">
            {profiles.map((profile) => (
              <li key={profile ?? "none"} className="flex items-center gap-2">
                <span className="size-3 shrink-0 rounded-full" style={{ background: profileColor(profile) }} />
                <span className="break-all">{profileName(profile)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
