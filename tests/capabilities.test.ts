import { describe, it, expect } from "vitest";
import { detectCapabilities } from "../src/lib/capabilities";
import { formatBytes } from "../src/lib/export";

describe("detectCapabilities", () => {
  it("returns a sensible object in a node test env", async () => {
    const caps = await detectCapabilities();
    expect(caps).toHaveProperty("webgpu");
    expect(caps).toHaveProperty("wasmThreads");
    expect(caps).toHaveProperty("opfs");
    expect(caps).toHaveProperty("runtime");
    // In node, webgpu should be false.
    expect(caps.webgpu).toBe(false);
    expect(["cpu-only", "wasm"]).toContain(caps.runtime);
  });

  it("populates a runtime label", async () => {
    const caps = await detectCapabilities();
    expect(caps.runtime.length).toBeGreaterThan(0);
  });
});

describe("formatBytes", () => {
  it("formats small / KB / MB / GB correctly", () => {
    expect(formatBytes(500)).toBe("500 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
    expect(formatBytes(2 * 1024 * 1024 * 1024)).toBe("2.00 GB");
  });
});