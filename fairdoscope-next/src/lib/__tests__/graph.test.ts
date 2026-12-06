import { describe, expect, it } from "vitest";
import { addChild, createGraph, curveOffsets, focusView, incomingRelations, neighbourhood, nodeLabel, seedPositions, shortPid, trimGraph } from "../graph";

/** a -> b -> c -> d, plus a cycle d -> a */
const chain = ["b", "c", "d", "a"].reduce(
  (g, pid, i) => addChild(g, ["a", "b", "c", "d"][i], { pid, relation: "next" }),
  createGraph("a"),
);

describe("graph focus", () => {
  it("finds neighbours in both directions and ignores cycles", () => {
    expect([...neighbourhood(chain.links, "a", 1)].sort()).toEqual(["a", "b", "d"]);
    expect([...neighbourhood(chain.links, "a", 2)].sort()).toEqual(["a", "b", "c", "d"]);
    expect([...neighbourhood(chain.links, "a", 0)]).toEqual(["a"]);
  });

  it("shows only the focus at depth 1 and nothing without a current FDO", () => {
    const view = focusView(chain, "a", 1, new Set(["a"]));
    expect(view.nodes.map((n) => n.id).sort()).toEqual(["a", "b", "d"]);
    expect(view.nodes.every((n) => !n.dim)).toBe(true);
    expect(focusView(chain, null, 1, new Set()).nodes).toEqual([]);
  });

  it("keeps visited FDOs outside of the focus, dimmed", () => {
    const view = focusView(chain, "b", 1, new Set(["a", "b", "c"]));
    const dim = Object.fromEntries(view.nodes.map((n) => [n.id, n.dim]));
    expect(dim).toEqual({ a: false, b: false, c: false });
    const far = focusView(chain, "c", 1, new Set(["a", "c"]));
    expect(Object.fromEntries(far.nodes.map((n) => [n.id, n.dim]))).toEqual({ a: true, b: false, c: false, d: false });
    expect(far.links.some((l) => l.source === "d" && l.target === "a" && l.dim)).toBe(true);
  });

  it("shows everything at depth all and can hide relation types", () => {
    expect(focusView(chain, "a", "all", new Set()).nodes).toHaveLength(4);
    expect(focusView(chain, "a", "all", new Set(), new Set(["next"])).links).toEqual([]);
  });

  it("drops self links", () => {
    const g = addChild(createGraph("a"), "a", { pid: "a", relation: "self" });
    expect(focusView(g, "a", 1, new Set()).links).toEqual([]);
  });

  it("trims to the current FDO and its neighbours", () => {
    const trimmed = trimGraph(chain, "b");
    expect(trimmed.nodes.map((n) => n.id).sort()).toEqual(["a", "b", "c"]);
    expect(trimmed.links).toHaveLength(2);
  });

  it("fans out parallel links so they do not overlap", () => {
    expect(curveOffsets([{ source: "a", target: "b", type: "x" }])).toEqual([0]);

    // same direction: bent to opposite sides
    const [p, q] = curveOffsets([
      { source: "a", target: "b", type: "x" },
      { source: "a", target: "b", type: "y" },
    ]);
    expect(p).toBe(-q);
    expect(p).not.toBe(0);

    // opposite directions: the bend is relative to each link's own direction, so equal values
    // mean they curve to different physical sides
    const [fwd, back] = curveOffsets([
      { source: "a", target: "b", type: "x" },
      { source: "b", target: "a", type: "y" },
    ]);
    expect(fwd).not.toBe(0);
    expect(back).toBe(fwd);
  });
  it("shortens PIDs for labels", () => {
    expect(shortPid("21.T11981/6ab464ed-978b-4996-876f-f68ea913a308")).toBe("6ab464ed…");
    expect(shortPid("21.T11981/short")).toBe("short");
  });
});

describe("graph labels", () => {
  it("combines the relation and the profile name", () => {
    expect(nodeLabel("x/y", ["isMetadataFor"], "HelmholtzKIP for Annotation")).toBe("isMetadataFor: HelmholtzKIP for Annotation");
    expect(nodeLabel("x/y", ["a", "b"], "P")).toBe("a / b: P");
    expect(nodeLabel("x/y", [], "HelmholtzKIP")).toBe("HelmholtzKIP");
    expect(nodeLabel("x/abc", [], undefined)).toBe("abc");
  });

  it("collects each relation once", () => {
    const g = addChild(addChild(createGraph("a"), "a", { pid: "b", relation: "r1" }), "c", { pid: "b", relation: "r2" });
    expect(incomingRelations(g.links, "b")).toEqual(["r1", "r2"]);
    expect(incomingRelations(g.links, "a")).toEqual([]);
  });
});

describe("seedPositions", () => {
  const links = [
    { source: "a", target: "b", type: "t" },
    { source: "a", target: "c", type: "t" },
  ];

  it("places new nodes around their placed neighbour and is repeatable", () => {
    const known = new Map([["a", { x: 0, y: 0 }]]);
    const first = seedPositions(["b", "c"], links, known);
    expect(first.size).toBe(2);
    expect(seedPositions(["b", "c"], links, known)).toEqual(first);
    const [b, c] = [first.get("b")!, first.get("c")!];
    expect(Math.hypot(b.x, b.y)).toBeGreaterThan(40);
    expect(b).not.toEqual(c);
  });

  it("does not touch known nodes", () => {
    const known = new Map([["a", { x: 5, y: 5 }], ["b", { x: 50, y: 50 }]]);
    expect(seedPositions(["c"], links, known).has("b")).toBe(false);
  });
});