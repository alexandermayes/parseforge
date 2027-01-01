import { afterEach, beforeEach, expect, it, vi } from "vitest";

// Next's server sets this before it loads anything, and `unstable_cache` needs it.
await vi.hoisted(async () => {
  const { AsyncLocalStorage } = await import("node:async_hooks");
  Object.assign(globalThis, { AsyncLocalStorage });
});

import { sharedCache } from "./shared-cache";

// Next's own `unstable_cache` runs here, over a store that only keeps entries,
// so this also fails if an upgrade changes what goes into the key.
const entries = new Map<string, unknown>();
beforeEach(() => {
  entries.clear();
  vi.stubGlobal("__incrementalCache", {
    generateSimpleCacheKey: async (key: string) => key,
    get: async (key: string) => (entries.has(key) ? { value: entries.get(key), isStale: false } : null),
    set: async (key: string, value: unknown) => void entries.set(key, value),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

it("finds the saved answer from another bundle, where the same loader has other variable names", async () => {
  const ask = vi.fn(async () => "the report");
  const inThePage = async () => ({ answer: await ask() });
  const inTheApi = async () => {
    const a = await ask();
    return { answer: a };
  };
  expect(String(inThePage)).not.toBe(String(inTheApi));

  const saved = await sharedCache(inThePage, ["report-meta", "CODE"], { revalidate: 60 })();
  expect(await sharedCache(inTheApi, ["report-meta", "CODE"], { revalidate: 60 })()).toEqual(saved);
  expect(ask).toHaveBeenCalledTimes(1);
});

it("keeps answers with different key parts apart", async () => {
  const load = (answer: string) => async () => answer;
  await sharedCache(load("one"), ["report-meta", "ONE"], { revalidate: 60 })();
  expect(await sharedCache(load("two"), ["report-meta", "TWO"], { revalidate: 60 })()).toBe("two");
  expect(await sharedCache(load("three"), ["report-meta", "ONE"], { revalidate: 60 })()).toBe("one");
});
