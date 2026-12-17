import { describe, it, expect, vi } from "vitest";
import { LatestRequest } from "./latest-request";

/** A request the test settles by hand, so responses can arrive out of order. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("LatestRequest", () => {
  it("shows the last player picked even when the first response arrives later", async () => {
    const request = new LatestRequest<string>();
    const a = deferred<string>();
    const b = deferred<string>();
    const loadA = request.load("player-12", () => a.promise);
    const loadB = request.load("player-21", () => b.promise);

    b.resolve("Izlaz");
    await loadB;
    a.resolve("Samkin");
    await loadA;

    expect(request.get()).toMatchObject({ key: "player-21", data: "Izlaz", loading: false });
  });

  it("drops a late failure from a request that was replaced", async () => {
    const request = new LatestRequest<string>();
    const a = deferred<string>();
    const loadA = request.load("a", () => a.promise);
    await request.load("b", async () => "B");
    a.reject(new Error("too late"));
    await loadA;
    expect(request.get()).toMatchObject({ key: "b", data: "B", error: null });
  });

  it("aborts the request it replaces and makes exactly one request per load", async () => {
    const request = new LatestRequest<string>();
    const signals: AbortSignal[] = [];
    const fetcher = vi.fn(async (signal: AbortSignal) => {
      signals.push(signal);
      return "x";
    });
    const first = request.load("a", fetcher);
    const second = request.load("b", fetcher);
    await Promise.all([first, second]);
    expect(signals.map((s) => s.aborted)).toEqual([true, false]);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("clears data for a new key but keeps it while refreshing the same one", async () => {
    const request = new LatestRequest<string>();
    await request.load("a", async () => "old");

    const refresh = deferred<string>();
    const refreshing = request.load("a", () => refresh.promise);
    expect(request.get()).toMatchObject({ data: "old", loading: true });
    refresh.resolve("new");
    await refreshing;
    expect(request.get()).toMatchObject({ data: "new", loading: false });

    const next = deferred<string>();
    void request.load("b", () => next.promise);
    expect(request.get()).toMatchObject({ key: "b", data: null, loading: true });
  });

  it("keeps existing data when a refresh fails", async () => {
    const request = new LatestRequest<string>();
    await request.load("a", async () => "good");
    const failure = new Error("limited");
    await request.load("a", async () => {
      throw failure;
    });
    expect(request.get()).toMatchObject({ data: "good", error: failure, loading: false });
  });

  it("reports only the outcome that was kept", async () => {
    const request = new LatestRequest<string>();
    const onSettled = vi.fn();
    const a = deferred<string>();
    const loadA = request.load("a", () => a.promise, onSettled);
    await request.load("b", async () => "B", onSettled);
    a.resolve("A");
    await loadA;
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(onSettled).toHaveBeenCalledWith({ data: "B" });
  });

  it("forgets an unfinished request when cancelled, so it can be asked for again", () => {
    const request = new LatestRequest<string>();
    void request.load("a", () => deferred<string>().promise);
    request.cancel();
    expect(request.get()).toMatchObject({ key: null, loading: false });
  });
});
