import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const HOUR = 3600;

// Stands in for Next's cache: notes what was saved and for how long. A loader
// that throws saves nothing, which is what makes Next keep the older value.
const saved = vi.hoisted(() => new Map<string, number>());
vi.mock("next/cache", () => ({
  unstable_cache:
    (load: () => Promise<unknown>, [key]: string[], { revalidate }: { revalidate: number }) =>
    async () => {
      const value = await load();
      saved.set(key, revalidate);
      return value;
    },
}));
vi.mock("@/app/fonts", () => ({ displayFont: { variable: "font-var" } }));

const getRecentReports = vi.hoisted(() => vi.fn());
vi.mock("@/lib/kv-cache", () => ({ getRecentReports }));

const getReportMeta = vi.hoisted(() => vi.fn());
vi.mock("@/lib/report-meta", () => ({ getReportMeta }));

import FeaturedReports from "@/app/components/FeaturedReports";
import sitemap from "@/app/sitemap";
import { DEMO_REPORT } from "@/lib/demo-report";

const CODES = ["a", "b", "c", "d", "e", "f"].map((letter) => letter.repeat(16));
const recent = CODES.map((code, i) => ({ code, ts: 1_000 - i }));
const ok = (code: string) => ({
  status: "ok",
  meta: { title: `Raid ${code}`, zone: "Hyjal Summit", gameVersion: "tbc", fights: [], players: [{}, {}] },
});

/** The report codes the home page links to. */
async function homeList() {
  const html = renderToStaticMarkup(await FeaturedReports());
  return [...html.matchAll(/href="\/analyze\/(\w+)"/g)].map(([, code]) => code);
}

async function sitemapReports() {
  return (await sitemap()).map(({ url }) => url.split("/analyze/")[1]).filter(Boolean);
}

beforeEach(() => {
  saved.clear();
  vi.spyOn(console, "error").mockImplementation(() => {});
  getRecentReports.mockReset().mockResolvedValue(recent);
  getReportMeta.mockReset().mockImplementation(async (code: string) => ok(code));
});

describe("the home page's recent reports", () => {
  it("saves a full list for an hour", async () => {
    expect(await homeList()).toEqual([DEMO_REPORT.code, ...CODES.slice(0, 4)]);
    expect([...saved]).toEqual([["featured-reports", HOUR]]);
  });

  it("does not save the example on its own when Redis cannot answer, and rebuilds sooner", async () => {
    getRecentReports.mockResolvedValue(null);
    expect(await homeList()).toEqual([DEMO_REPORT.code]);
    expect([...saved.keys()]).toEqual(["rebuild-soon"]);
    expect(saved.get("rebuild-soon")).toBeLessThan(HOUR);
  });

  it("does not save a list that failed lookups cut short", async () => {
    getReportMeta.mockImplementation(async (code: string) =>
      CODES.slice(0, 3).includes(code) ? { status: "error" } : ok(code),
    );
    expect(await homeList()).toHaveLength(4);
    expect([...saved.keys()]).toEqual(["rebuild-soon"]);
  });

  it("saves the list when a spare report covers for a failed one", async () => {
    getReportMeta.mockImplementation(async (code: string) => (code === CODES[0] ? { status: "error" } : ok(code)));
    expect(await homeList()).toHaveLength(5);
    expect([...saved.keys()]).toEqual(["featured-reports"]);
  });

  it("saves a short list when reports went private, since asking again will not bring them back", async () => {
    getReportMeta.mockImplementation(async (code: string) =>
      code === DEMO_REPORT.code ? ok(code) : { status: "private" },
    );
    expect(await homeList()).toEqual([DEMO_REPORT.code]);
    expect([...saved.keys()]).toEqual(["featured-reports"]);
  });
});

describe("the sitemap", () => {
  it("saves the reports for an hour", async () => {
    expect(await sitemapReports()).toEqual([DEMO_REPORT.code, ...CODES]);
    expect([...saved]).toEqual([["sitemap-reports", HOUR]]);
  });

  it("does not save an empty list when Redis cannot answer", async () => {
    getRecentReports.mockResolvedValue(null);
    expect(await sitemapReports()).toEqual([DEMO_REPORT.code]);
    expect([...saved.keys()]).toEqual(["rebuild-soon"]);
  });
});
