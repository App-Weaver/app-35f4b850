import { afterEach, beforeEach, expect, it, vi } from "vitest";

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

it("authenticates AI Coach and progress in The Margin but not public transfer calls", async () => {
  const hub = await import("./hub-bridge");
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response());
  vi.stubGlobal("fetch", fetch);
  hub.configureHubApi("https://chroma.example");
  hub.setHubAuthToken("test-token");

  await hub.apiFetch("/api/ai-coach", { method: "POST", headers: { "Content-Type": "application/json" } });
  await hub.apiFetch("/api/progress");
  await hub.apiFetch("/api/hub-transfer");
  hub.setHubAuthToken(null);
  await hub.apiFetch("/api/ai-coach");

  expect(fetch.mock.calls.map(([url, init]) => [
    url, new Headers(init?.headers).get("Authorization"), init?.credentials,
  ])).toEqual([
    ["https://chroma.example/api/ai-coach", "Bearer test-token", "omit"],
    ["https://chroma.example/api/progress", "Bearer test-token", "omit"],
    ["https://chroma.example/api/hub-transfer", null, "omit"],
    ["https://chroma.example/api/ai-coach", null, "omit"],
  ]);
  expect(new Headers(fetch.mock.calls[0][1]?.headers).get("Content-Type")).toBe("application/json");
});

it("leaves standalone cookie authentication to the browser", async () => {
  const { apiFetch } = await import("./hub-bridge");
  const fetch = vi.fn().mockResolvedValue(new Response());
  vi.stubGlobal("fetch", fetch);
  const init = { method: "POST" };
  await apiFetch("/api/ai-coach", init);
  expect(fetch).toHaveBeenCalledWith("/api/ai-coach", init);
});

it("does not send a request when the static build has no backend", async () => {
  const { apiFetch, configureHubApi } = await import("./hub-bridge");
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  configureHubApi("");
  await expect(apiFetch("/api/ai-coach")).rejects.toThrow("No Hub API configured");
  expect(fetch).not.toHaveBeenCalled();
});
