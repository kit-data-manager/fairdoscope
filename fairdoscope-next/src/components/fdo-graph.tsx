"use client";

import * as d3 from "d3";
import { useEffect, useMemo, useRef, useState } from "react";
import { profileColor, profileName } from "@/lib/typing/known-types";
import type { GraphData } from "@/lib/types";

interface SimNode extends d3.SimulationNodeDatum {
  id: string;
  profile?: string;
}
interface SimLink extends d3.SimulationLinkDatum<SimNode> {
  type: string;
}

interface FdoGraphProps {
  data: GraphData;
  /** The FDO currently shown in the record table; drawn larger. */
  currentPid: string | null;
  onSelect: (pid: string) => void;
}

const HEIGHT = 420;
const RADIUS = 6;
const RADIUS_CURRENT = 10;

export function FdoGraph({ data, currentPid, onSelect }: FdoGraphProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(0);
  const positions = useRef(new Map<string, { x: number; y: number }>());
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  });

  const linkTypes = useMemo(() => Array.from(new Set(data.links.map((l) => l.type))), [data.links]);
  const profiles = useMemo(() => Array.from(new Set(data.nodes.map((n) => n.profile))), [data.nodes]);
  const color = useMemo(() => d3.scaleOrdinal<string, string>(linkTypes, d3.schemeTableau10), [linkTypes]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const w = width || svgEl.getBoundingClientRect().width || 640;
    const nodes: SimNode[] = data.nodes.map((n) => ({ ...n, ...positions.current.get(n.id) }));
    const links: SimLink[] = data.links.map((l) => ({ source: l.source, target: l.target, type: l.type }));

    const svg = d3.select(svgEl);
    svg.selectAll("*").remove();
    svg.attr("viewBox", [-w / 2, -HEIGHT / 2, w, HEIGHT].join(" "));

    svg
      .append("defs")
      .selectAll("marker")
      .data(linkTypes)
      .join("marker")
      .attr("id", (_, i) => `arrow-${i}`)
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 17)
      .attr("refY", -0.5)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto")
      .append("path")
      .attr("fill", (d) => color(d))
      .attr("d", "M0,-5L10,0L0,5");

    const root = svg.append("g");
    const link = root
      .append("g")
      .attr("fill", "none")
      .attr("stroke-width", 1.5)
      .selectAll("path")
      .data(links)
      .join("path")
      .attr("stroke", (d) => color(d.type))
      .attr("marker-end", (d) => `url(#arrow-${linkTypes.indexOf(d.type)})`);

    const node = root
      .append("g")
      .selectAll<SVGCircleElement, SimNode>("circle")
      .data(nodes)
      .join("circle")
      .attr("r", (d) => (d.id === currentPid ? RADIUS_CURRENT : RADIUS))
      .attr("fill", (d) => profileColor(d.profile))
      .attr("stroke", "var(--surface)")
      .attr("stroke-width", 1.5)
      .style("cursor", "pointer")
      .on("click", (_, d) => onSelectRef.current(d.id));

    node.append("title").text((d) => `PID: ${d.id}\nProfile: ${profileName(d.profile)}`);

    const simulation = d3
      .forceSimulation(nodes)
      .force("link", d3.forceLink<SimNode, SimLink>(links).id((d) => d.id))
      .force("charge", d3.forceManyBody().strength(-400))
      .force("x", d3.forceX())
      .force("y", d3.forceY())
      .alpha(positions.current.size ? 0.4 : 1);

    node.call(
      d3
        .drag<SVGCircleElement, SimNode>()
        .on("start", (event, d) => {
          if (!event.active) simulation.alphaTarget(0.1).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on("drag", (event, d) => {
          d.fx = event.x;
          d.fy = event.y;
        })
        .on("end", (event, d) => {
          if (!event.active) simulation.alphaTarget(0);
          d.fx = null;
          d.fy = null;
        }),
    );

    svg.call(
      d3
        .zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.2, 8])
        .on("zoom", ({ transform }) => root.attr("transform", transform.toString())),
    );

    simulation.on("tick", () => {
      link.attr("d", (d) => {
        const s = d.source as SimNode;
        const t = d.target as SimNode;
        const r = Math.hypot((t.x ?? 0) - (s.x ?? 0), (t.y ?? 0) - (s.y ?? 0));
        return `M${s.x},${s.y}A${r},${r} 0 0,1 ${t.x},${t.y}`;
      });
      node.attr("cx", (d) => d.x ?? 0).attr("cy", (d) => d.y ?? 0);
      for (const n of nodes) positions.current.set(n.id, { x: n.x ?? 0, y: n.y ?? 0 });
    });

    return () => {
      simulation.stop();
    };
  }, [data, currentPid, width, linkTypes, color]);

  const empty = data.nodes.length === 0;

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        role="img"
        aria-label="Graph of related FAIR Digital Objects"
        className="h-[420px] w-full touch-none rounded-lg bg-surface-muted"
      />
      {empty && (
        <p className="absolute inset-0 grid place-items-center text-sm text-muted">Load an FDO to see its graph.</p>
      )}
      {!empty && (
        <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
          <ul className="space-y-1" aria-label="Relation types">
            {linkTypes.map((type) => (
              <li key={type} className="flex items-center gap-2">
                <span className="h-0.5 w-4 shrink-0 rounded" style={{ background: color(type) }} />
                {type}
              </li>
            ))}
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
