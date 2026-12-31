import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const wclQuery = vi.hoisted(() => vi.fn<(query: string, variables: Record<string, unknown>) => Promise<unknown>>());
vi.mock("./wcl-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./wcl-client")>()),
  wclQuery,
}));

// Stands in for Next's cache: keeps what a loader returned, under its key, and
// hands out an old copy while it loads a new one. A loader that throws saves
// nothing.
const saved = vi.hoisted(() => new Map<string, { value: unknown; at: number }>());
vi.mock("next/cache", () => ({
  unstable_cache:
    (load: () => Promise<unknown>, keyParts: string[], { revalidate }: { revalidate: number }) => async () => {
      const key = JSON.stringify(keyParts);
      const reload = async () => {
        const value = await load();
        saved.set(key, { value, at: Date.now() });
        return value;
      };
      const copy = saved.get(key);
      if (!copy) return reload();
      if (Date.now() - copy.at > revalidate * 1000) void reload().catch(() => {});
      return copy.value;
    },
}));

import { savedWclQuery } from "./saved-query";
import { WCLError } from "./wcl-client";

const NOW = Date.UTC(2026, 11, 30, 12);
const MINUTE = 60_000;

beforeEach(() => {
  saved.clear();
  wclQuery.mockReset().mockImplementation(async () => ({ asked: wclQuery.mock.calls.length }));
  vi.useFakeTimers({ now: NOW });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("savedWclQuery", () => {
  it("asks once for a settled answer, whoever wants it", async () => {
    const first = await savedWclQuery("query A", { code: "X" }, { settled: true });
    vi.setSystemTime(NOW + 5 * 60 * MINUTE);
    expect(await savedWclQuery("query A", { code: "X" }, { settled: true })).toEqual(first);
    expect(wclQuery).toHaveBeenCalledTimes(1);
  });

  it("never mixes up two queries or two sets of variables", async () => {
    await savedWclQuery("query A", { sourceID: 1 }, { settled: true });
    await savedWclQuery("query A", { sourceID: 2 }, { settled: true });
    await savedWclQuery("query B", { sourceID: 1 }, { settled: true });
    expect(wclQuery).toHaveBeenCalledTimes(3);
  });

  it("asks again after ten minutes while a log may still change", async () => {
    await savedWclQuery("query A", {}, { settled: false });
    vi.setSystemTime(NOW + 9 * MINUTE);
    await savedWclQuery("query A", {}, { settled: false });
    expect(wclQuery).toHaveBeenCalledTimes(1);
    vi.setSystemTime(NOW + 10 * MINUTE);
    await savedWclQuery("query A", {}, { settled: false });
    expect(wclQuery).toHaveBeenCalledTimes(2);
  });

  it("keeps a log that is still recording open while Warcraft Logs refuses, for up to an hour", async () => {
    const ask = () => savedWclQuery("query A", {}, { settled: false });
    await ask();
    wclQuery.mockRejectedValue(new WCLError("rate_limited"));
    vi.setSystemTime(NOW + 45 * MINUTE);
    expect(await ask()).toEqual({ asked: 1 });
    vi.setSystemTime(NOW + 61 * MINUTE);
    await expect(ask()).rejects.toMatchObject({ kind: "rate_limited" });
  });

  it("doesn't show an older answer for a log that has since been made private", async () => {
    await savedWclQuery("query A", {}, { settled: false });
    wclQuery.mockRejectedValue(new WCLError("private"));
    vi.setSystemTime(NOW + 10 * MINUTE);
    await expect(savedWclQuery("query A", {}, { settled: false })).rejects.toMatchObject({ kind: "private" });
  });

  it("uses an incomplete answer without saving it", async () => {
    const complete = (answer: { asked: number }) => answer.asked > 1;
    expect(await savedWclQuery("query A", {}, { settled: true, complete })).toEqual({ asked: 1 });
    expect(await savedWclQuery("query A", {}, { settled: true, complete })).toEqual({ asked: 2 });
    expect(await savedWclQuery("query A", {}, { settled: true, complete })).toEqual({ asked: 2 });
  });

  it("passes a refusal on and doesn't save it", async () => {
    wclQuery.mockRejectedValueOnce(new Error("refused"));
    await expect(savedWclQuery("query A", {}, { settled: true })).rejects.toThrow("refused");
    await expect(savedWclQuery("query A", {}, { settled: true })).resolves.toEqual({ asked: 2 });
  });
});
