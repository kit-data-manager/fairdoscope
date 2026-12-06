import type { GraphData, GraphDepth, GraphLink, GraphView, PidInspection, TypeInfo } from "./types";
import { detect, isHandleCandidate } from "./typing/detect";
import { knownTypes } from "./typing/known-types";

export interface ChildFdo {
  pid: string;
  profile?: string;
  relation: string;
}

export function createGraph(rootPid: string, profile?: string): GraphData {
  return { nodes: [{ id: rootPid, profile }], links: [] };
}

/** Adds a node and link, returning the same object if nothing changed (cheap React state updates). */
export function addChild(graph: GraphData, parent: string, child: ChildFdo): GraphData {
  const hasNode = graph.nodes.some((n) => n.id === child.pid);
  const hasLink = graph.links.some(
    (l) => l.source === parent && l.target === child.pid && l.type === child.relation,
  );
  if (hasNode && hasLink) return graph;
  const link: GraphLink = { source: parent, target: child.pid, type: child.relation };
  return {
    nodes: hasNode ? graph.nodes : [...graph.nodes, { id: child.pid, profile: child.profile }],
    links: hasLink ? graph.links : [...graph.links, link],
  };
}

export function setNodeProfile(graph: GraphData, pid: string, profile: string | undefined): GraphData {
  const node = graph.nodes.find((n) => n.id === pid);
  if (!node || node.profile === profile) return graph;
  return { ...graph, nodes: graph.nodes.map((n) => (n.id === pid ? { ...n, profile } : n)) };
}

/** PIDs within `depth` hops of `center`, following links in both directions. */
export function neighbourhood(links: readonly GraphLink[], center: string, depth: number): Set<string> {
  const reached = new Set([center]);
  let frontier = [center];
  for (let hop = 0; hop < depth && frontier.length; hop++) {
    const next: string[] = [];
    for (const l of links) {
      for (const [from, to] of [[l.source, l.target], [l.target, l.source]]) {
        if (frontier.includes(from) && !reached.has(to)) {
          reached.add(to);
          next.push(to);
        }
      }
    }
    frontier = next;
  }
  return reached;
}

/**
 * The part of the graph to draw. The focus (current FDO and its neighbours up to
 * `depth`) is shown normally; FDOs from the history trail outside of it are kept
 * but dimmed. Everything else that was discovered stays hidden.
 */
export function focusView(
  graph: GraphData,
  center: string | null,
  depth: GraphDepth,
  trail: ReadonlySet<string>,
  hiddenTypes: ReadonlySet<string> = new Set(),
): GraphView {
  const links = graph.links.filter((l) => l.source !== l.target && !hiddenTypes.has(l.type));
  if (center === null) return { nodes: [], links: [] };
  const focus = depth === "all" ? new Set(graph.nodes.map((n) => n.id)) : neighbourhood(links, center, depth);

  const nodes = graph.nodes
    .filter((n) => focus.has(n.id) || trail.has(n.id))
    .map((n) => ({ ...n, dim: !focus.has(n.id) }));
  const visible = new Set(nodes.map((n) => n.id));
  return {
    nodes,
    links: links
      .filter((l) => visible.has(l.source) && visible.has(l.target))
      .map((l) => ({ ...l, dim: !(focus.has(l.source) && focus.has(l.target)) })),
  };
}

/**
 * Bend for each link, as fraction of its length. Links that share the same two
 * nodes (also in opposite directions) fan out so they stay distinguishable.
 */
export function curveOffsets(links: readonly GraphLink[]): number[] {
  const groups = new Map<string, number[]>();
  links.forEach((l, i) => {
    const key = l.source < l.target ? `${l.source}|${l.target}` : `${l.target}|${l.source}`;
    groups.set(key, [...(groups.get(key) ?? []), i]);
  });
  const offsets = new Array<number>(links.length).fill(0);
  for (const indices of groups.values()) {
    if (indices.length < 2) continue;
    indices.forEach((linkIndex, k) => {
      const l = links[linkIndex];
      // the bend is relative to the direction of the link, so flip it for reversed links
      const direction = l.source < l.target ? 1 : -1;
      offsets[linkIndex] = direction * (k - (indices.length - 1) / 2) * 0.3;
    });
  }
  return offsets;
}

export interface Point {
  x: number;
  y: number;
}

/** Distinct relation names of the links that point to `id`, in order of appearance. */
export function incomingRelations(links: readonly GraphLink[], id: string): string[] {
  return Array.from(new Set(links.filter((l) => l.target === id).map((l) => l.type)));
}

/** Label of a node: how it is related to its parent(s) and which profile it has, e.g. `hasMetadata: HelmholtzKIP`. */
export function nodeLabel(pid: string, relations: readonly string[], profile: string | undefined): string {
  return [relations.join(" / "), profile].filter(Boolean).join(": ") || shortPid(pid);
}

/**
 * Start positions for nodes that have none yet. Every new node is put next to a
 * node that is already placed (new siblings fan out around their parent, away from
 * the middle of the graph), so existing nodes never have to move and the result
 * is the same every time.
 */
export function seedPositions(
  ids: readonly string[],
  links: readonly GraphLink[],
  known: ReadonlyMap<string, Point>,
): Map<string, Point> {
  const placed = new Map(known);
  const result = new Map<string, Point>();
  let pending = [...ids];

  while (pending.length) {
    const groups = new Map<string, string[]>();
    const rest: string[] = [];
    for (const id of pending) {
      const anchor = links
        .map((l) => (l.source === id ? l.target : l.target === id ? l.source : undefined))
        .find((other) => other !== undefined && placed.has(other));
      if (anchor === undefined) rest.push(id);
      else groups.set(anchor, [...(groups.get(anchor) ?? []), id]);
    }

    if (groups.size === 0) {
      rest.forEach((id, i) => {
        const point = { x: (40 + 25 * Math.sqrt(i)) * Math.cos(i * 2.4), y: (40 + 25 * Math.sqrt(i)) * Math.sin(i * 2.4) };
        placed.set(id, point);
        result.set(id, point);
      });
      break;
    }

    const points = [...placed.values()];
    const cx = points.reduce((sum, p) => sum + p.x, 0) / points.length;
    const cy = points.reduce((sum, p) => sum + p.y, 0) / points.length;
    for (const [anchorId, members] of groups) {
      const anchor = placed.get(anchorId)!;
      const n = members.length;
      const centered = Math.hypot(anchor.x - cx, anchor.y - cy) < 1;
      const outward = centered ? -Math.PI / 2 : Math.atan2(anchor.y - cy, anchor.x - cx);
      const arc = centered ? 2 * Math.PI : Math.min(1.5 * Math.PI, 0.5 * n + 0.5);
      const radius = 60 + 3 * n;
      members.forEach((id, i) => {
        const angle = n === 1 ? outward : centered ? outward + (i * arc) / n : outward - arc / 2 + (i * arc) / (n - 1);
        const point = { x: anchor.x + radius * Math.cos(angle), y: anchor.y + radius * Math.sin(angle) };
        placed.set(id, point);
        result.set(id, point);
      });
    }
    pending = rest;
  }
  return result;
}

/** Compact label for a PID: the part after the prefix, shortened. */
export function shortPid(pid: string): string {
  const name = pid.slice(pid.lastIndexOf("/") + 1);
  return name.length > 13 ? `${name.slice(0, 8)}…` : name;
}

/** Keeps only `center` and its direct neighbours. */
export function trimGraph(graph: GraphData, center: string): GraphData {
  const keep = neighbourhood(graph.links, center, 1);
  return {
    nodes: graph.nodes.filter((n) => keep.has(n.id)),
    links: graph.links.filter((l) => keep.has(l.source) && keep.has(l.target)),
  };
}

export function relationName(type: string, info?: TypeInfo): string {
  return knownTypes[type]?.name ?? info?.name ?? type;
}

/**
 * Finds all FDOs referenced from the values of a record. A value references an
 * FDO if it is detected as a handle and the handle's own record is an FDO.
 */
export async function discoverChildren(
  inspection: PidInspection,
  deps: {
    inspect: (pid: string) => Promise<PidInspection>;
    typeInfo: (pid: string) => Promise<TypeInfo>;
  },
): Promise<ChildFdo[]> {
  const candidates = inspection.record.values.flatMap((v) => {
    const detection = detect(v.data.value, { type: v.type, format: v.data.format });
    return isHandleCandidate(v.data.value, detection)
      ? [{ type: v.type, pid: v.data.value as string }]
      : [];
  });

  const results = await Promise.all(
    candidates.map(async ({ type, pid }): Promise<ChildFdo | undefined> => {
      try {
        const [child, info] = await Promise.all([deps.inspect(pid), deps.typeInfo(type)]);
        if (child.kind !== "fdo") return undefined;
        return { pid, profile: child.profile, relation: relationName(type, info) };
      } catch {
        return undefined;
      }
    }),
  );
  return results.filter((c): c is ChildFdo => c !== undefined);
}
