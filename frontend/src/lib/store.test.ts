import { expect, it, vi } from "vitest";

vi.hoisted(() => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
  vi.stubGlobal("window", { setTimeout, addEventListener: () => {} });
});
vi.mock("./idb", () => ({
  idb: { get: async () => undefined, set: async () => {}, sessions: async () => [], putSession: async () => {}, deleteSession: async () => {}, clear: async () => {} },
}));

import { getState, saveSession, sync } from "./store";
import type { Session } from "./types";

it("still syncs after a sync that had nothing to do", async () => {
  const fetch = vi.fn(async () => new Response(JSON.stringify({ rev: 1 }), { status: 200 }));
  vi.stubGlobal("fetch", fetch);
  await sync();
  saveSession({ id: "s", rev: 0, name: "A", exercises: [] } as unknown as Session);
  await sync();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(getState().dirty).toEqual([]);
});
