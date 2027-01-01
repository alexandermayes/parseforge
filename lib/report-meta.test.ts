import { afterEach, describe, it, expect, beforeEach, vi } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, sep } from "node:path";
import type { WCLFight, WCLReportData } from "./wcl-types";

// Hoisted mocks: lib/report-meta.ts imports `after`/`connection` from
// next/server, `recordRecentReport` from lib/kv-cache, `maybeAnnounceReport`
// from lib/discord-announce, and `wclQuery`/`WCLError` from lib/wcl-client.
// Mocking all four lets every test control the WCL response, assert exactly
// what gets scheduled, and never touch a real Redis/WCL/Discord call.
// `WCLError` is declared here (not spread via importOriginal) so the mock
// stays a minimal, self-contained factory; report-meta.ts's own
// `err instanceof WCLError` check works because both this test file and the
// module under test resolve "@/lib/wcl-client" to this same mocked module.
const { serverMock, kvCacheMock, discordMock, wclClientMock, headersMock, observabilityMock } =
  vi.hoisted(() => {
    class MockWCLError extends Error {
      kind: string;
      constructor(kind: string, detail?: string) {
        super(detail ?? kind);
        this.name = "WCLError";
        this.kind = kind;
      }
    }
    return {
      serverMock: {
        after: vi.fn<(cb: () => void | Promise<void>) => void>(),
        connection: vi.fn<() => Promise<void>>(),
      },
      kvCacheMock: {
        recordRecentReport: vi.fn<(code: string, timestamp: number) => Promise<void>>(),
        forgetRecentReport: vi.fn<(code: string) => Promise<void>>(),
      },
      discordMock: {
        maybeAnnounceReport: vi.fn<(code: string, report: WCLReportData) => Promise<void>>(),
      },
      wclClientMock: {
        wclQuery: vi.fn<(query: string, vars: Record<string, unknown>) => Promise<unknown>>(),
        WCLError: MockWCLError,
      },
      // `announceAnalyzeRender` reads the request's user-agent header after
      // `connection()` resolves (D-11 crawler filter). Default set in
      // `beforeEach` to a desktop Chrome UA so every pre-existing test here
      // keeps modelling a person and keeps passing without change.
      headersMock: {
        headers: vi.fn<() => Promise<Headers>>(),
      },
      observabilityMock: {
        logEvent: vi.fn<(event: string, props?: Record<string, unknown>) => void>(),
      },
    };
  });

// Stands in for Next's cache: keeps what a loader returned, under its key, and
// hands out an old copy while it loads a new one. A loader that throws saves
// nothing. The loader's own source is part of the key, as it is in Next.
const saved = vi.hoisted(() => new Map<string, { value: unknown; at: number }>());
vi.mock("next/cache", () => ({
  unstable_cache:
    (load: () => Promise<unknown>, keyParts: string[], { revalidate }: { revalidate: number }) => async () => {
      const key = `${load}-${keyParts}`;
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
vi.mock("next/server", () => serverMock);
vi.mock("@/lib/kv-cache", () => kvCacheMock);
vi.mock("@/lib/discord-announce", () => discordMock);
vi.mock("@/lib/wcl-client", () => wclClientMock);
vi.mock("next/headers", () => headersMock);
vi.mock("@/lib/observability", () => observabilityMock);

import { getReportMeta, loadReport, mapReportMeta, announceAnalyzeRender } from "./report-meta";
import { REPORT_META_QUERY, reportMetaVariables } from "./wcl-queries";
import { WCLError } from "@/lib/wcl-client";

const CHROME_DESKTOP_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";

function makeHeaders(userAgent: string | undefined | null): Headers {
  const h = new Headers();
  if (userAgent !== undefined && userAgent !== null) {
    h.set("user-agent", userAgent);
  }
  return h;
}

function makeFight(overrides: Partial<WCLFight> = {}): WCLFight {
  return {
    id: 1,
    name: "Trash",
    encounterID: 0,
    kill: false,
    startTime: 0,
    endTime: 1000,
    difficulty: 5,
    bossPercentage: 0,
    fightPercentage: 0,
    ...overrides,
  };
}

// One boss kill, one trash fight, one player actor — enough shape for
// mapReportMeta and the announce trigger's fight selection.
function makeReport(overrides: Partial<WCLReportData> = {}): WCLReportData {
  return {
    title: "Test Report",
    owner: { name: "TestOwner" },
    startTime: 0,
    endTime: 100_000,
    zone: { id: 1, name: "Test Zone" },
    fights: [
      makeFight({ id: 1, name: "Trash", encounterID: 0, kill: false }),
      makeFight({
        id: 2,
        name: "Test Boss",
        encounterID: 100,
        kill: true,
        startTime: 5000,
        endTime: 10_000,
      }),
    ],
    masterData: {
      actors: [{ id: 1, name: "Player One", type: "Player", subType: "Warrior" }],
    },
    ...overrides,
  };
}

beforeEach(() => {
  saved.clear();
  vi.clearAllMocks();
  headersMock.headers.mockResolvedValue(makeHeaders(CHROME_DESKTOP_UA));
});

describe("mapReportMeta players", () => {
  const actor = (id: number, type = "Player") => ({ id, name: `Actor ${id}`, type, subType: "Warrior" });
  const boss = (id: number, friendlyPlayers?: WCLFight["friendlyPlayers"]) =>
    makeFight({ id, encounterID: 100, friendlyPlayers });
  const trash = (id: number, friendlyPlayers?: WCLFight["friendlyPlayers"]) =>
    makeFight({ id, encounterID: 0, friendlyPlayers });
  const playerIds = (fights: WCLFight[], actors = [1, 2, 3, 4].map((id) => actor(id))) =>
    mapReportMeta(makeReport({ fights, masterData: { actors } })).players.map((p) => p.id);

  it("keeps whoever was in any boss pull, and leaves out people the log only walked past", () => {
    expect(playerIds([boss(1, [1, 2]), boss(2, [2, 3]), trash(3, [4])])).toEqual([1, 2, 3]);
  });

  it("goes by every pull when the log has no boss in it", () => {
    expect(playerIds([trash(1, [1]), trash(2, [2, null])])).toEqual([1, 2]);
  });

  it("lists everyone when Warcraft Logs doesn't say who took part", () => {
    expect(playerIds([boss(1), boss(2, null)])).toEqual([1, 2, 3, 4]);
  });

  it("lists only players", () => {
    expect(playerIds([boss(1, [1, 2])], [actor(1), actor(2, "Pet")])).toEqual([1]);
  });
});

describe("getReportMeta", () => {
  it("returns ok with meta equal to mapReportMeta(report), the same raw report reference, records the recent report once, and never schedules an announce (the homepage/ISR path)", async () => {
    const report = makeReport();
    wclClientMock.wclQuery.mockResolvedValueOnce({ reportData: { report } });

    const result = await getReportMeta("VALIDCODE0001");

    expect(result.status).toBe("ok");
    if (result.status !== "ok") throw new Error("expected ok result");
    expect(result.meta).toEqual(mapReportMeta(report));
    expect(result.report).toBe(report);
    expect(kvCacheMock.recordRecentReport).toHaveBeenCalledTimes(1);
    expect(kvCacheMock.recordRecentReport).toHaveBeenCalledWith(
      "VALIDCODE0001",
      expect.any(Number),
    );
    expect(serverMock.after).not.toHaveBeenCalled();
    expect(discordMock.maybeAnnounceReport).not.toHaveBeenCalled();
  });

  it("returns not_found when wclQuery resolves a null report, and never records or schedules anything", async () => {
    wclClientMock.wclQuery.mockResolvedValueOnce({ reportData: { report: null } });

    const result = await getReportMeta("NOTFOUNDCODE1");

    expect(result.status).toBe("not_found");
    expect(kvCacheMock.recordRecentReport).not.toHaveBeenCalled();
    expect(serverMock.after).not.toHaveBeenCalled();
  });

  it("returns private for a WCLError of kind private, and error for kind rate_limited; after is never called in either case", async () => {
    wclClientMock.wclQuery.mockRejectedValueOnce(new WCLError("private"));
    const privateResult = await getReportMeta("PRIVATECODE01");
    expect(privateResult.status).toBe("private");
    expect(serverMock.after).not.toHaveBeenCalled();

    wclClientMock.wclQuery.mockRejectedValueOnce(new WCLError("rate_limited"));
    const rateLimitedResult = await getReportMeta("RATELIMITCODE");
    expect(rateLimitedResult.status).toBe("error");
    expect(serverMock.after).not.toHaveBeenCalled();
  });

  it("tells an archived log, which is gone for good, from one that failed this time", async () => {
    wclClientMock.wclQuery.mockRejectedValueOnce(new WCLError("archived"));
    expect((await getReportMeta("ARCHIVEDCODE1")).status).toBe("archived");
  });

  it("opens a raid without a boss kill, but takes it off the sitemap and the homepage", async () => {
    const fights = [
      makeFight({ id: 1, name: "Trash", encounterID: 0, kill: true }),
      makeFight({ id: 2, name: "Test Boss", encounterID: 100, kill: false }),
    ];
    wclClientMock.wclQuery.mockResolvedValueOnce({ reportData: { report: makeReport({ fights }) } });

    const result = await getReportMeta("WIPESONLY0001");

    expect(result.status).toBe("ok");
    expect(kvCacheMock.recordRecentReport).not.toHaveBeenCalled();
    expect(kvCacheMock.forgetRecentReport).toHaveBeenCalledExactlyOnceWith("WIPESONLY0001");
  });

  it("opens an anonymous report but never lists it in the sitemap or on the homepage", async () => {
    wclClientMock.wclQuery.mockResolvedValueOnce({ reportData: { report: makeReport() } });

    const result = await getReportMeta("a:VALIDCODE0001");

    expect(result.status).toBe("ok");
    // It isn't asked whose guild it was: an anonymous log hides who raided.
    expect(wclClientMock.wclQuery).toHaveBeenLastCalledWith(expect.anything(), {
      code: "a:VALIDCODE0001",
      withGuild: false,
    });
    expect(kvCacheMock.recordRecentReport).not.toHaveBeenCalled();
  });

  it("returns not_found for a malformed code without calling wclQuery", async () => {
    const result = await getReportMeta("bad code!");

    expect(result.status).toBe("not_found");
    expect(wclClientMock.wclQuery).not.toHaveBeenCalled();
  });
});

describe("getReportMeta between requests", () => {
  const NOW = Date.UTC(2026, 11, 20, 12);
  const HOUR = 60 * 60 * 1000;
  const CODE = "CRAWLEDCODE01";
  const logEnded = (msAgo: number) => makeReport({ endTime: NOW - msAgo });
  const warcraftLogsHas = (report: WCLReportData | null) =>
    wclClientMock.wclQuery.mockResolvedValueOnce({ reportData: { report } });
  const warcraftLogsRefuses = (kind: string) => wclClientMock.wclQuery.mockRejectedValueOnce(new WCLError(kind as never));

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    vi.spyOn(console, "error").mockImplementation(() => {});
    wclClientMock.wclQuery.mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** One visitor, then another an hour later. */
  async function visitTwice() {
    const first = await getReportMeta(CODE);
    vi.setSystemTime(NOW + HOUR);
    return [first.status, (await getReportMeta(CODE)).status];
  }

  it("asks Warcraft Logs once for a finished log, so a crawl can't spend the quota", async () => {
    warcraftLogsHas(logEnded(48 * HOUR));
    expect(await visitTwice()).toEqual(["ok", "ok"]);
    expect(wclClientMock.wclQuery).toHaveBeenCalledTimes(1);
  });

  it("shares its saved copies between the page and the API routes, which compile this file differently", async () => {
    warcraftLogsHas(logEnded(0));
    await getReportMeta(CODE);
    vi.setSystemTime(NOW + HOUR);
    warcraftLogsHas(logEnded(-HOUR));
    await loadReport(CODE);

    // Any of the loader's source in here would give each bundle its own copy.
    const key = `report-meta-report-meta,${REPORT_META_QUERY},${CODE}`;
    expect([...saved.keys()]).toEqual([key, `${key},recording`]);
  });

  it("asks again for a log that may still be recording, so new pulls show up", async () => {
    warcraftLogsHas(logEnded(0));
    await getReportMeta(CODE);
    vi.setSystemTime(NOW + HOUR);
    warcraftLogsHas(makeReport({ title: "Two more pulls", endTime: NOW + HOUR }));

    const second = await getReportMeta(CODE);
    expect(second.status === "ok" && second.meta.title).toBe("Two more pulls");
  });

  it("asks once a minute for a log that may still be recording, however many people watch it", async () => {
    warcraftLogsHas(logEnded(0));
    await getReportMeta(CODE);
    vi.setSystemTime(NOW + HOUR);
    warcraftLogsHas(logEnded(-HOUR));
    for (let i = 0; i < 25; i++) await getReportMeta(CODE);
    expect(wclClientMock.wclQuery).toHaveBeenCalledTimes(2);

    vi.setSystemTime(NOW + HOUR + 61_000);
    warcraftLogsHas(logEnded(-HOUR));
    for (let i = 0; i < 25; i++) await getReportMeta(CODE);
    expect(wclClientMock.wclQuery).toHaveBeenCalledTimes(3);
  });

  it("shows the latest copy it has while Warcraft Logs refuses, not the first one of the night", async () => {
    warcraftLogsHas(logEnded(0));
    await getReportMeta(CODE);
    vi.setSystemTime(NOW + HOUR);
    warcraftLogsHas(makeReport({ title: "Twelve pulls in", endTime: NOW + HOUR }));
    await getReportMeta(CODE);

    vi.setSystemTime(NOW + HOUR + 40 * 60_000);
    wclClientMock.wclQuery.mockRejectedValue(new WCLError("rate_limited"));
    const during = await getReportMeta(CODE);
    expect(during.status === "ok" && during.meta.title).toBe("Twelve pulls in");
  });

  it("doesn't hand out an old copy once people come back to a log that went quiet", async () => {
    warcraftLogsHas(logEnded(0));
    await getReportMeta(CODE);
    vi.setSystemTime(NOW + HOUR);
    warcraftLogsHas(logEnded(-HOUR));
    await getReportMeta(CODE);

    vi.setSystemTime(NOW + 2 * HOUR);
    wclClientMock.wclQuery.mockResolvedValue({
      reportData: { report: makeReport({ title: "The last boss", endTime: NOW + 2 * HOUR }) },
    });
    const back = await getReportMeta(CODE);
    expect(back.status === "ok" && back.meta.title).toBe("The last boss");
  });

  it("tells the API routes whether more pulls can still come", async () => {
    warcraftLogsHas(logEnded(48 * HOUR));
    expect(await loadReport(CODE)).toMatchObject({ settled: true });
    warcraftLogsHas(logEnded(HOUR));
    expect(await loadReport("RECORDINGCODE")).toMatchObject({ settled: false });
  });

  it("gives the API routes an error for a log they can't open", async () => {
    warcraftLogsRefuses("private");
    await expect(loadReport(CODE)).rejects.toMatchObject({ kind: "private" });
    warcraftLogsHas(null);
    await expect(loadReport("MISSINGCODE01")).rejects.toMatchObject({ kind: "not_found" });
    warcraftLogsRefuses("rate_limited");
    await expect(loadReport("REFUSEDCODE01")).rejects.toMatchObject({ kind: "rate_limited" });
  });

  it("shows the saved copy of a recent log when Warcraft Logs is over its limit", async () => {
    warcraftLogsHas(logEnded(0));
    warcraftLogsRefuses("rate_limited");
    expect(await visitTwice()).toEqual(["ok", "ok"]);
  });

  it("asks again for a log that was private or missing, so fixing it works at once", async () => {
    warcraftLogsRefuses("private");
    warcraftLogsHas(logEnded(48 * HOUR));
    expect(await visitTwice()).toEqual(["private", "ok"]);

    saved.clear();
    vi.setSystemTime(NOW);
    warcraftLogsHas(null);
    warcraftLogsHas(logEnded(48 * HOUR));
    expect(await visitTwice()).toEqual(["not_found", "ok"]);
  });

  it("never saves a rate limit as the answer", async () => {
    warcraftLogsRefuses("rate_limited");
    warcraftLogsHas(logEnded(48 * HOUR));
    expect(await visitTwice()).toEqual(["error", "ok"]);
  });
});

describe("announceAnalyzeRender", () => {
  it("never announces an anonymous report", async () => {
    await announceAnalyzeRender("a:VALIDCODE0001", makeReport());

    expect(serverMock.connection).toHaveBeenCalledTimes(1);
    expect(serverMock.after).not.toHaveBeenCalled();
  });

  it("does not register an after() callback until connection() resolves; the registered callback calls maybeAnnounceReport exactly once with the same report reference", async () => {
    let resolveConnection!: () => void;
    const deferred = new Promise<void>((resolve) => {
      resolveConnection = resolve;
    });
    serverMock.connection.mockReturnValueOnce(deferred);

    const report = makeReport();
    const pending = announceAnalyzeRender("ANNOUNCECODE1", report);

    // Flush microtasks without resolving connection() — after() must not
    // have been scheduled yet, and neither must the header read or the
    // gate log (D-11: nothing runs before connection() settles).
    await Promise.resolve();
    await Promise.resolve();
    expect(serverMock.after).not.toHaveBeenCalled();
    expect(headersMock.headers).not.toHaveBeenCalled();
    expect(observabilityMock.logEvent).not.toHaveBeenCalled();

    resolveConnection();
    await pending;

    expect(serverMock.after).toHaveBeenCalledTimes(1);
    const scheduled = serverMock.after.mock.calls[0][0];
    await scheduled();

    expect(discordMock.maybeAnnounceReport).toHaveBeenCalledTimes(1);
    expect(discordMock.maybeAnnounceReport).toHaveBeenCalledWith("ANNOUNCECODE1", report);
  });

  it("rejects with connection()'s own error and never registers after() when connection() rejects (the build/prerender case)", async () => {
    const connectionError = new Error("prerender bailout");
    serverMock.connection.mockRejectedValueOnce(connectionError);
    const report = makeReport();

    await expect(announceAnalyzeRender("REJECTCODE001", report)).rejects.toBe(connectionError);
    expect(serverMock.after).not.toHaveBeenCalled();
    expect(headersMock.headers).not.toHaveBeenCalled();
    expect(observabilityMock.logEvent).not.toHaveBeenCalled();
  });
});

describe("announceAnalyzeRender crawler filter (D-11)", () => {
  it("a Googlebot render logs a bot gate line and never schedules an announce", async () => {
    headersMock.headers.mockResolvedValue(
      makeHeaders(
        "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      ),
    );
    const report = makeReport();

    await announceAnalyzeRender("GOOGLEBOTCODE", report);

    expect(serverMock.after).not.toHaveBeenCalled();
    expect(discordMock.maybeAnnounceReport).not.toHaveBeenCalled();
    expect(observabilityMock.logEvent).toHaveBeenCalledTimes(1);
    expect(observabilityMock.logEvent).toHaveBeenCalledWith("discord_announce_gate", {
      report_code: "GOOGLEBOTCODE",
      ua_class: "bot",
      ua_bot: "google",
    });
  });

  it("a Discordbot render (link unfurl, not a person) logs a bot gate line and never schedules an announce", async () => {
    headersMock.headers.mockResolvedValue(
      makeHeaders(
        "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
      ),
    );
    const report = makeReport();

    await announceAnalyzeRender("DISCORDBOTCODE", report);

    expect(serverMock.after).not.toHaveBeenCalled();
    expect(observabilityMock.logEvent).toHaveBeenCalledWith("discord_announce_gate", {
      report_code: "DISCORDBOTCODE",
      ua_class: "bot",
      ua_bot: "discord",
    });
  });

  it("a missing user-agent header logs a bot gate line with label empty and never schedules an announce", async () => {
    headersMock.headers.mockResolvedValue(makeHeaders(undefined));
    const report = makeReport();

    await announceAnalyzeRender("NOUACODE0001", report);

    expect(serverMock.after).not.toHaveBeenCalled();
    expect(observabilityMock.logEvent).toHaveBeenCalledWith("discord_announce_gate", {
      report_code: "NOUACODE0001",
      ua_class: "bot",
      ua_bot: "empty",
    });
  });

  it("a whitespace-only user-agent header logs a bot gate line with label empty and never schedules an announce", async () => {
    headersMock.headers.mockResolvedValue(makeHeaders("   "));
    const report = makeReport();

    await announceAnalyzeRender("BLANKUACODE1", report);

    expect(serverMock.after).not.toHaveBeenCalled();
    expect(observabilityMock.logEvent).toHaveBeenCalledWith("discord_announce_gate", {
      report_code: "BLANKUACODE1",
      ua_class: "bot",
      ua_bot: "empty",
    });
  });

  it("a current desktop Chrome render schedules exactly one announce and logs a human gate line with no ua_bot", async () => {
    headersMock.headers.mockResolvedValue(makeHeaders(CHROME_DESKTOP_UA));
    const report = makeReport();

    await announceAnalyzeRender("HUMANCODE001", report);

    expect(serverMock.after).toHaveBeenCalledTimes(1);
    const scheduled = serverMock.after.mock.calls[0][0];
    await scheduled();
    expect(discordMock.maybeAnnounceReport).toHaveBeenCalledTimes(1);
    expect(discordMock.maybeAnnounceReport).toHaveBeenCalledWith("HUMANCODE001", report);

    expect(observabilityMock.logEvent).toHaveBeenCalledWith("discord_announce_gate", {
      report_code: "HUMANCODE001",
      ua_class: "human",
      ua_bot: undefined,
    });
  });
});

// Repo root: this file lives at lib/report-meta.test.ts, so ".." is the root.
const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));

// Walks `dir` (repo-relative, e.g. "app" or "lib") for non-test .ts/.tsx
// source files, returning repo-relative, "/"-separated paths so a failure
// prints the exact unexpected file.
function listSourceFiles(dir: string): string[] {
  const entries = readdirSync(join(REPO_ROOT, dir), { recursive: true }) as string[];
  return entries
    .filter((p) => p.endsWith(".ts") || p.endsWith(".tsx"))
    .filter((p) => !p.includes(".test.") && !p.includes("node_modules"))
    .map((p) => `${dir}/${p.split(sep).join("/")}`)
    .sort();
}

function filesContaining(identifier: string): string[] {
  const candidates = [...listSourceFiles("app"), ...listSourceFiles("lib")];
  return candidates
    .filter((relPath) => readFileSync(join(REPO_ROOT, relPath), "utf8").includes(identifier))
    .sort();
}

describe("announce trigger call-site invariants (G-05-16)", () => {
  it("only lib/report-meta.ts and the /analyze page reference announceAnalyzeRender", () => {
    expect(filesContaining("announceAnalyzeRender")).toEqual(
      ["app/analyze/[reportCode]/page.tsx", "lib/report-meta.ts"].sort(),
    );
  });

  it("only lib/discord-announce.ts and lib/report-meta.ts reference maybeAnnounceReport", () => {
    expect(filesContaining("maybeAnnounceReport")).toEqual(
      ["lib/discord-announce.ts", "lib/report-meta.ts"].sort(),
    );
  });

  it("the homepage can post again if this fails: app/page.tsx and FeaturedReports.tsx contain neither identifier", () => {
    for (const relPath of ["app/page.tsx", "app/components/FeaturedReports.tsx"]) {
      const text = readFileSync(join(REPO_ROOT, relPath), "utf8");
      expect(text).not.toContain("announceAnalyzeRender");
      expect(text).not.toContain("maybeAnnounceReport");
    }
  });

  it("the /analyze page stays request-rendered: no revalidate, dynamic, or generateStaticParams export", () => {
    const text = readFileSync(
      join(REPO_ROOT, "app/analyze/[reportCode]/page.tsx"),
      "utf8",
    );
    expect(text).not.toMatch(/export const revalidate\b/);
    expect(text).not.toMatch(/export const dynamic\b/);
    expect(text).not.toContain("generateStaticParams");
  });

  it("announceAnalyzeRender has no try block, and runs connection() -> headers() -> classifyUserAgent( -> after( in that order (D-11)", () => {
    const fullText = readFileSync(join(REPO_ROOT, "lib/report-meta.ts"), "utf8");
    const marker = "export async function announceAnalyzeRender";
    const startIndex = fullText.indexOf(marker);
    expect(startIndex).toBeGreaterThanOrEqual(0);
    const body = fullText.slice(startIndex);

    expect(body).not.toMatch(/\btry\b/);

    const connectionIndex = body.indexOf("await connection()");
    const headersIndex = body.indexOf("headers()");
    const classifyIndex = body.indexOf("classifyUserAgent(");
    const afterIndex = body.indexOf("after(");

    expect(connectionIndex).toBeGreaterThanOrEqual(0);
    expect(headersIndex).toBeGreaterThan(connectionIndex);
    expect(classifyIndex).toBeGreaterThanOrEqual(headersIndex);
    expect(afterIndex).toBeGreaterThan(classifyIndex);
  });
});

describe("mapReportMeta guild", () => {
  it("asks a named log for its guild, and an anonymous one not", () => {
    expect(reportMetaVariables("ZjKgNYxVcAqR8pGJ")).toEqual({ code: "ZjKgNYxVcAqR8pGJ", withGuild: true });
    expect(reportMetaVariables("a:ZjKgNYxVcAqR8pGJ")).toEqual({ code: "a:ZjKgNYxVcAqR8pGJ", withGuild: false });
    expect(REPORT_META_QUERY).toMatch(/\$withGuild: Boolean = true/);
    expect(REPORT_META_QUERY).toMatch(/guild @include\(if: \$withGuild\)/);
  });

  it("links a guild log to its guild's page on ParseForge", () => {
    const meta = mapReportMeta(
      makeReport({ guild: { name: "Sage", server: { slug: "dreamscythe", region: { compactName: "US" } } } }),
    );
    expect(meta.guild).toEqual({ name: "Sage", path: "/guild/us/dreamscythe/Sage" });
  });

  it("says nothing of a guild for a personal log", () => {
    expect(mapReportMeta(makeReport({ guild: null })).guild).toBeUndefined();
    expect(mapReportMeta(makeReport()).guild).toBeUndefined();
  });
});
