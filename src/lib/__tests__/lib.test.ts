import { describe, expect, it } from "vitest";
import { badgeSnippet, badgeUrl, pidLink } from "../badge";
import { addToHistory, clearHistory, loadHistory, MAX_HISTORY } from "../history";
import { addChild, createGraph } from "../graph";
import { classifyRecord } from "../typing/inspect";
import { detect, registerDetector } from "../typing/detect";
import { findPattern, parseLocations, typeInfoFromRegistryJson } from "../typing/dtr";
import { isPidLike, isResolvablePid } from "../typing/pid-utils";
import type { PidRecord } from "../types";

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

const ctx = (type: string) => ({ type, format: "string" });

describe("detection", () => {
  it("uses known types first", () => {
    expect(detect("https://x.org", ctx("21.T11148/b8457812905b83046284"))).toMatchObject({ renderer: "url", source: "known-type" });
    expect(detect("21.T11981/abc", ctx("21.T11148/4fe7cde52629b61e3b82")).renderer).toBe("handle");
  });

  it("does not treat MIME types or plain text as handles", () => {
    expect(detect("application/json", ctx("genericObjectType")).renderer).not.toBe("handle");
    expect(detect("text/plain", ctx("genericObjectType")).renderer).not.toBe("handle");
    expect(isPidLike("application/json")).toBe(false);
    expect(isPidLike("21.T11148/c83481d4bf467110e7c9")).toBe(true);
  });

  it("renders structured values as JSON even for link types", () => {
    expect(detect({ a: 1 }, ctx("21.T11148/b8457812905b83046284")).renderer).toBe("json");
    expect(detect({ handle: "x" }, ctx("HS_ADMIN")).renderer).toBe("json");
  });

  it("falls back to pid-component heuristics for unknown types", () => {
    expect(detect("0000-0002-1825-0097", ctx("21.T1/unknown"))).toMatchObject({ renderer: "pid-component", hint: "ORCIDType" });
    expect(detect("https://example.org", ctx("21.T1/unknown")).renderer).toBe("url");
    expect(detect("a@b.org", ctx("21.T1/unknown")).renderer).toBe("email");
    expect(detect("plain words", ctx("21.T1/unknown")).renderer).toBe("text");
  });

  it("uses the registry type name when the value fits", () => {
    const typeInfo = { pid: "x", name: "landingPageLocation" };
    expect(detect("https://a.org/x", { ...ctx("21.T1/u"), typeInfo }).source).toBeDefined();
    expect(detect("nonsense", { ...ctx("21.T1/u"), typeInfo }).renderer).toBe("text");
  });

  it("shows known profiles by name", () => {
    expect(detect("21.T11148/b9b76f887845e32d29f7", ctx("21.T11148/076759916209e5d62bd5"))).toMatchObject({ renderer: "profile" });
    expect(detect("21.T11148/b9b76f887845e32d29f7", ctx("21.T1/other")).renderer).toBe("profile");
  });

  it("detects dates, durations and locales", () => {
    expect(detect("2025-02-05T08:56:32.707093", ctx("21.T1/u")).renderer).toBe("date");
    expect(detect("2025-02-05", ctx("21.T1/u")).renderer).toBe("date");
    expect(detect("P7DT2H", ctx("21.T1/u")).renderer).toBe("duration");
    expect(detect("P", ctx("21.T1/u")).renderer).toBe("text");
    expect(detect("en-US", { ...ctx("21.T1/u"), typeInfo: { pid: "x", name: "language" } }).renderer).toBe("locale");
  });

  it("detects many date formats, but only digit-only dates for date types", () => {
    expect(detect("20220605 19:48:04 UTC", ctx("21.T1/u")).renderer).toBe("date");
    expect(detect("05.06.2022", ctx("21.T1/u")).renderer).toBe("date");
    expect(detect("Sun, 05 Jun 2022 19:48:04 GMT", ctx("21.T1/u")).renderer).toBe("date");
    expect(detect("20220605", ctx("21.T1/u")).renderer).toBe("text");
    expect(detect("1654458484", ctx("21.T1/u")).renderer).toBe("text");
    expect(detect("1654458484", { ...ctx("21.T1/u"), typeInfo: { pid: "x", name: "dateCreated" } }).renderer).toBe("date");
  });

  it("detects SPDX licenses by URL and by type name", () => {
    expect(detect("https://spdx.org/licenses/MIT.json", ctx("21.T1/u")).renderer).not.toBe("license");
    expect(detect("https://spdx.org/licenses/MIT", ctx("21.T1/u"))).toMatchObject({ renderer: "pid-component", hint: "SPDXType" });
    expect(detect("Apache-2.0", { ...ctx("21.T1/u"), typeInfo: { pid: "x", name: "License" } })).toMatchObject({ hint: "SPDXType" });
    expect(detect("https://example.org/license", { ...ctx("21.T1/u"), typeInfo: { pid: "x", name: "License" } }).hint).toBeUndefined();
    expect(detect("https://x.org/l", ctx("21.T11148/2f314c8fe5fb6a0063a8")).renderer).toBe("license");
  });

  it("supports custom detectors", () => {
    registerDetector({
      id: "test-chemical",
      priority: 5,
      detect: (value) => (value === "H2O" ? { renderer: "text", hint: "chem" } : undefined),
    });
    expect(detect("H2O", ctx("21.T1/u"))).toMatchObject({ source: "test-chemical", hint: "chem" });
  });
});

describe("json in strings", () => {
  const json = "{ \"schemaLocation\": \"https://example.org/s?version=2\", \"schemaVersion\": \"2.0.0\"}";

  it("renders JSON stored in a string as json, also for url-like types", () => {
    expect(detect(json, { type: "21.T11148/49330041ca5fddf9af92", format: "string" }).renderer).toBe("json");
    expect(detect("{ \"sha512sum\": \"abc\" }", { type: "21.T11148/82e2503c49209e987740", format: "string" }).renderer).toBe("object");
    expect(detect("[1,2]", { type: "unknown/type", format: "string" }).renderer).toBe("json");
  });

  it("leaves other strings alone", () => {
    expect(detect("{not json}", { type: "unknown/type", format: "string" }).renderer).not.toBe("json");
    expect(detect("https://example.org", { type: "21.T11148/49330041ca5fddf9af92", format: "string" }).renderer).toBe("url");
  });
});

describe("type registry parsing", () => {
  it("parses 10320/loc xml", () => {
    const xml = `<locations><location href="https://a/json" weight="0" view="json" /><location href='https://a/ui' weight="1" view='ui'/></locations>`;
    expect(parseLocations(xml)).toEqual([
      { href: "https://a/json", weight: 0, view: "json" },
      { href: "https://a/ui", weight: 1, view: "ui" },
    ]);
  });

  it("finds patterns in nested json schema", () => {
    expect(findPattern({ definitions: { x: { pattern: "^a$" } } })).toBe("^a$");
    expect(findPattern({})).toBeUndefined();
  });

  it("extracts name and pattern from registry json", () => {
    const json = { name: "dateModified", validationSchema: JSON.stringify({ definitions: { d: { pattern: "^\\d+$" } } }) };
    expect(typeInfoFromRegistryJson("p", json)).toMatchObject({ name: "dateModified", pattern: "^\\d+$" });
  });
});

describe("classification", () => {
  const record = (values: Array<[string, unknown]>): PidRecord => ({
    pid: "21.T1/a",
    resolver: "handle",
    values: values.map(([type, value], index) => ({ index, type, data: { format: "string", value } })),
  });

  it("detects FDOs by profile key", () => {
    const result = classifyRecord(record([["21.T11148/076759916209e5d62bd5", "21.T11148/profile"]]));
    expect(result).toMatchObject({ kind: "fdo", profile: "21.T11148/profile" });
  });

  it("detects data types and plain records", () => {
    expect(classifyRecord(record([["0.TYPE/DOIPService", "x"]])).kind).toBe("type");
    expect(classifyRecord(record([["URL", "https://a"]])).kind).toBe("record");
  });
});

describe("pids", () => {
  it("knows which PIDs are worth resolving", () => {
    expect(isResolvablePid("21.T11148/076759916209e5d62bd5")).toBe(true);
    expect(isResolvablePid("10320/loc")).toBe(false);
    expect(isResolvablePid("0.TYPE/DOIPService")).toBe(false);
    expect(isResolvablePid("URL")).toBe(false);
  });
});

describe("graph", () => {
  it("adds children once and keeps identity when nothing changes", () => {
    const g0 = createGraph("a", "p");
    const g1 = addChild(g0, "a", { pid: "b", profile: "p", relation: "isMetadataFor" });
    expect(g1.nodes).toHaveLength(2);
    expect(g1.links).toHaveLength(1);
    expect(addChild(g1, "a", { pid: "b", profile: "p", relation: "isMetadataFor" })).toBe(g1);
    expect(addChild(g1, "a", { pid: "b", profile: "p", relation: "other" }).links).toHaveLength(2);
  });
});

describe("badge", () => {
  it("escapes dashes for shields.io", () => {
    expect(badgeUrl("21.T11981/a-b")).toContain("FAIR%20DO-21.T11981%2Fa--b-green");
  });

  it("links back with the pid query parameter", () => {
    expect(pidLink("21.T1/x", "https://example.org/fdo/?old=1#h")).toBe("https://example.org/fdo/?pid=21.T1%2Fx");
    expect(badgeSnippet("21.T1/x", "https://example.org/", "markdown")).toMatch(/^\[!\[FAIRDO\]\(.+\)\]\(https:\/\/example\.org\/\?pid=/);
    expect(badgeSnippet("21.T1/x", "https://example.org/", "html")).toMatch(/^<a href=/);
  });
});

describe("history", () => {
  it("stores unique pids and can be cleared", () => {
    const storage = memoryStorage();
    addToHistory("a", storage);
    addToHistory(["a", "b"], storage);
    expect(loadHistory(storage)).toEqual(["a", "b"]);
    clearHistory(storage);
    expect(loadHistory(storage)).toEqual([]);
  });

  it("survives corrupt data", () => {
    expect(loadHistory({ getItem: () => "{not json" })).toEqual([]);
  });

  it("keeps only the newest entries", () => {
    const storage = memoryStorage();
    const pids = Array.from({ length: MAX_HISTORY + 5 }, (_, i) => `p${i}`);
    expect(addToHistory(pids, storage)).toHaveLength(MAX_HISTORY);
    expect(loadHistory(storage)).toEqual(pids.slice(-MAX_HISTORY));
  });

  it("returns the history even if storage rejects the write", () => {
    const storage = { getItem: () => null, setItem: () => { throw new Error("quota"); } };
    expect(addToHistory("a", storage)).toEqual(["a"]);
  });
});
