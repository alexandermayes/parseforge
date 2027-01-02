import { Children, isValidElement, type ReactElement, type ReactNode, Suspense } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// What a report page tells search engines, by how the log loaded.

const getReportMeta = vi.hoisted(() => vi.fn());
vi.mock("@/lib/report-meta", () => ({
  getReportMeta,
  announceAnalyzeRender: vi.fn(),
  isAnonymousReport: (code: string) => code.startsWith("a:"),
}));
vi.mock("./AnalyzeClient", () => ({ default: () => null }));
vi.mock("./ReportSummary", () => ({ default: () => null }));
vi.mock("@/app/components/ReportLoading", () => ({ default: () => null }));

const userAgent = vi.hoisted(() => ({ current: "" }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "user-agent": userAgent.current }) }));

const inLane = vi.hoisted(() => vi.fn((_lane: string, work: () => unknown) => work()));
vi.mock("@/lib/quota", async (original) => {
  const quota = await original<typeof import("@/lib/quota")>();
  const forRequest = (headers: Headers, work: () => unknown, asking?: "page" | "data") =>
    inLane(quota.laneFor(headers, asking), work);
  return { ...quota, inLane, forRequest };
});

import AnalyzePage, { generateMetadata } from "./page";

const CODE = "ZjKgNYxVcAqR8pGJ";
const GOOGLE = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const DISCORD = "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)";
const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/128.0.0.0 Safari/537.36";

const params = (reportCode: string) => Promise.resolve({ reportCode });
const metadata = (code = CODE) => generateMetadata({ params: params(code), searchParams: Promise.resolve({}) });
const openAs = (ua: string) => {
  userAgent.current = ua;
  return AnalyzePage({ params: params(CODE), searchParams: Promise.resolve({}) });
};
const loaded = (fights: object[]) => ({
  status: "ok",
  meta: { title: "Tuesday", owner: "Ninthjin", zone: "SSC / TK", gameVersion: "tbc", fights, players: [] },
  report: {},
});

beforeEach(() => getReportMeta.mockReset());

describe("a report page in search", () => {
  it("doesn't ask to be dropped when Warcraft Logs gave no answer this time", async () => {
    getReportMeta.mockResolvedValue({ status: "error" });
    const { robots, alternates } = await metadata();
    expect(robots).toBeUndefined();
    expect(alternates?.canonical).toBe(`https://parseforge.gg/analyze/${CODE}`);
  });

  it("gives a search engine a server error then, and everyone else the page", async () => {
    getReportMeta.mockResolvedValue({ status: "error" });
    await expect(openAs(GOOGLE)).rejects.toThrow("unavailable for now");
    await expect(openAs(CHROME)).resolves.toBeTruthy();
    await expect(openAs(DISCORD)).resolves.toBeTruthy();
  });

  it.each(["private", "archived"])("keeps a report out when it is %s, under its own address", async (status) => {
    getReportMeta.mockResolvedValue({ status });
    const { robots, alternates } = await metadata();
    expect(robots).toEqual({ index: false });
    expect(alternates?.canonical).toBe(`https://parseforge.gg/analyze/${CODE}`);
    await expect(openAs(GOOGLE)).resolves.toBeTruthy();
  });

  it("never lists an anonymous report, whether it loads or not", async () => {
    getReportMeta.mockResolvedValue({ status: "error" });
    expect((await metadata(`a:${CODE}`)).robots).toEqual({ index: false });
    getReportMeta.mockResolvedValue(loaded([{ id: 1 }]));
    expect((await metadata(`a:${CODE}`)).robots).toEqual({ index: false, follow: true });
  });

  it("lists a report with a boss pull, and not one without", async () => {
    getReportMeta.mockResolvedValue(loaded([{ id: 1 }]));
    expect((await metadata()).robots).toEqual({ index: true, follow: true });
    getReportMeta.mockResolvedValue(loaded([]));
    expect((await metadata()).robots).toEqual({ index: false, follow: true });
  });
});

describe("a report Warcraft Logs is slow to send", () => {
  const SLOW_MS = 400;
  const slowly = (result: object) =>
    getReportMeta.mockImplementation(() => new Promise((done) => setTimeout(done, SLOW_MS, result)));

  /** The loading screen and the report behind it, which the page wraps with what keeps the loader's time. */
  const loadingScreen = async () =>
    Children.toArray((await openAs(CHROME)).props.children)
      .filter(isValidElement<{ children: ReactElement<object, (props: object) => Promise<ReactNode>> }>)
      .find(({ type }) => type === Suspense);

  it("shows a person the loading screen instead of keeping them on the last page", async () => {
    slowly(loaded([{ id: 1 }]));
    const startedAt = performance.now();
    expect(await loadingScreen()).toBeTruthy();
    expect(performance.now() - startedAt).toBeLessThan(SLOW_MS);
  });

  it("counts every lookup against the visitor's share of the quota, the one behind the loading screen too", async () => {
    slowly(loaded([{ id: 1 }]));
    inLane.mockClear();
    const { type: Report, props } = (await loadingScreen())!.props.children;
    await Report(props);
    expect(getReportMeta).toHaveBeenCalledTimes(2);
    expect(inLane.mock.calls.map(([lane]) => lane)).toEqual(["visitor", "visitor"]);
  });

  it("looks the report up for a search engine from its own small share, and for no other crawler", async () => {
    getReportMeta.mockResolvedValue(loaded([{ id: 1 }]));
    const laneOf = async (ua: string) => {
      inLane.mockClear();
      await openAs(ua);
      return [...new Set(inLane.mock.calls.map(([lane]) => lane))];
    };
    expect(await laneOf(GOOGLE)).toEqual(["search"]);
    expect(await laneOf(DISCORD)).toEqual(["crawler"]);
    expect(await laneOf(CHROME)).toEqual(["visitor"]);
  });

  it("skips the loading screen when the report is quick", async () => {
    getReportMeta.mockResolvedValue(loaded([{ id: 1 }]));
    expect(await loadingScreen()).toBeUndefined();
  });

  it("makes a crawler wait, so it still gets the real status code", async () => {
    slowly({ status: "not_found" });
    await expect(openAs(DISCORD)).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    slowly({ status: "error" });
    await expect(openAs(GOOGLE)).rejects.toThrow("unavailable for now");
  });
});
