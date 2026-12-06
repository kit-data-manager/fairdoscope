/** One value of a PID record, normalized across all resolvers. */
export interface PidValue {
  index: number;
  /** The type of the value. Usually a PID of a data type, sometimes a plain name like `URL`. */
  type: string;
  data: { format: string; value: unknown };
  ttl?: number;
  timestamp?: string;
}

export interface PidRecord {
  pid: string;
  values: PidValue[];
  /** Id of the resolver that produced this record. */
  resolver: string;
}

/** Information about a data type, usually obtained from a data type registry. */
export interface TypeInfo {
  pid: string;
  name?: string;
  description?: string;
  /** Regular expression (as string) from the JSON schema of the type, if available. */
  pattern?: string;
  uiUrl?: string;
  jsonUrl?: string;
}

export type PidKind = "fdo" | "type" | "record";

export interface PidInspection {
  pid: string;
  kind: PidKind;
  /** PID of the FDO profile, only set for FDOs. */
  profile?: string;
  record: PidRecord;
}

export interface GraphNode {
  id: string;
  profile?: string;
}

export interface GraphLink {
  source: string;
  target: string;
  /** Human readable name of the relation type. */
  type: string;
}

export interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
}

/** A node or link as displayed; `dim` marks the history trail outside the current focus. */
export interface ViewNode extends GraphNode {
  dim: boolean;
}

export interface ViewLink extends GraphLink {
  dim: boolean;
}

export interface GraphView {
  nodes: ViewNode[];
  links: ViewLink[];
}

/** How many hops around the current FDO are shown normally. */
export type GraphDepth = 1 | 2 | "all";

export type MessageLevel = "info" | "error";
