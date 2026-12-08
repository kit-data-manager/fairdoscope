import { afterEach, describe, expect, it } from "vitest";
import { readUrlPid, writeUrlPid } from "../url";

const originalWindow = globalThis.window;
afterEach(() => {
  globalThis.window = originalWindow;
});

describe("url helpers", () => {
  it("reads the pid query parameter", () => {
    const location = { href: "https://example.org/app/?pid=21.T11981%2Fabc" };
    globalThis.window = { location } as unknown as Window & typeof globalThis;
    expect(readUrlPid()).toBe("21.T11981/abc");
  });

  it("writes the pid with push or replace", () => {
    const calls: Array<{ method: string; url: string }> = [];
    const location = { href: "https://example.org/app/?other=1" };
    globalThis.window = {
      location,
      history: {
        pushState: (_: unknown, __: string, url: URL) => calls.push({ method: "push", url: url.toString() }),
        replaceState: (_: unknown, __: string, url: URL) => calls.push({ method: "replace", url: url.toString() }),
      },
    } as unknown as Window & typeof globalThis;

    writeUrlPid("21.T/1", "push");
    writeUrlPid("21.T/2", "replace");
    expect(calls).toEqual([
      { method: "push", url: "https://example.org/app/?other=1&pid=21.T%2F1" },
      { method: "replace", url: "https://example.org/app/?other=1&pid=21.T%2F2" },
    ]);
  });
});
