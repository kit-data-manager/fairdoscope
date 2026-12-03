import type { GraphData, GraphLink, PidInspection, TypeInfo } from "./types";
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
