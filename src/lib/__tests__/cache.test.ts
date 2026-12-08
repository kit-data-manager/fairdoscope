import { afterEach, describe, expect, it, vi } from "vitest";
import { cached, clearCache } from "../cache";

afterEach(() => clearCache());

describe("cached", () => {
  it("shares one load between calls within the TTL", async () => {
    const load = vi.fn(async () => "value");
    await cached("k", load);
    await cached("k", load);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("reloads after the TTL has passed", async () => {
    const load = vi.fn(async () => "value");
    await cached("k", load, () => 0);
    await cached("k", load, () => 11 * 60 * 1000);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("does not cache failures", async () => {
    const load = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error("down")).mockResolvedValue("ok");
    await expect(cached("k", load)).rejects.toThrow("down");
    await expect(cached("k", load)).resolves.toBe("ok");
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("clears entries by prefix", async () => {
    const load = vi.fn(async () => 1);
    await cached("record:a", load);
    await cached("type:a", load);
    clearCache("record:");
    await cached("record:a", load);
    await cached("type:a", load);
    expect(load).toHaveBeenCalledTimes(3);
  });
});
