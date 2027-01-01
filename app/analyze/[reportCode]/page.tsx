import { Suspense } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ForgeBeat } from "@/app/components/ForgeLoader";
import ReportLoading from "@/app/components/ReportLoading";
import AnalyzeClient from "./AnalyzeClient";
import ReportSummary from "./ReportSummary";
import { getReportMeta, announceAnalyzeRender, isAnonymousReport } from "@/lib/report-meta";
import { classifyUserAgent, isSearchEngine } from "@/lib/crawler-ua";
import { reportHeadline, reportPageTitle, reportSubject } from "@/lib/report-title";
import { inLane, laneFor } from "@/lib/quota";
import { readSelection } from "@/lib/report-url";

type Params = Promise<{ reportCode: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/** Next hands a page its params still encoded, so an anonymous `a:CODE` arrives as `a%3ACODE`. */
async function readReportCode(params: Params): Promise<string> {
  return (await params).reportCode.replace("%3A", ":");
}

async function loadReportMeta(reportCode: string) {
  const lane = laneFor(await headers(), "page");
  return inLane(lane, () => getReportMeta(reportCode));
}

// generateMetadata fetches report meta via the request-cached getReportMeta, so
// it shares a single WCL call with the page render below. A report is indexed
// when it is public and has a boss pull in it. Without one the page has nothing
// to say about the raid. Private and archived reports are noindex, and missing
// ones 404 in the page component. One that failed to load this time says nothing
// about indexing: "noindex" would take a good page out of search.
export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}): Promise<Metadata> {
  const reportCode = await readReportCode(params);
  const sp = await searchParams;
  const fight = first(sp.fight);
  const source = first(sp.source);
  const view = first(sp.view);

  const ogParams = new URLSearchParams({ report: reportCode });
  if (fight) ogParams.set("fight", fight);
  if (source) ogParams.set("source", source);
  if (view) ogParams.set("view", view);
  const ogUrl = `/og?${ogParams.toString()}`;

  const result = await loadReportMeta(reportCode);
  const canonical = `https://parseforge.gg/analyze/${reportCode}`;

  const generic =
    "WoW Forever and Classic raid performance analysis: DPS percentiles, gear audits, buff tracking, and improvement suggestions.";

  if (result.status !== "ok") {
    return {
      title: `Report ${reportCode}`,
      description: generic,
      // Its own address, or it inherits the home page's from the layout.
      alternates: { canonical },
      ...((result.status !== "error" || isAnonymousReport(reportCode)) && { robots: { index: false } }),
      openGraph: {
        type: "website",
        siteName: "ParseForge",
        title: "ParseForge raid analysis",
        description: generic,
        images: [{ url: ogUrl, width: 1200, height: 630, alt: "ParseForge analysis" }],
      },
      twitter: {
        card: "summary_large_image",
        title: "ParseForge raid analysis",
        description: generic,
        images: [ogUrl],
      },
    };
  }

  const { meta } = result;
  const title = reportPageTitle(meta);
  const description = `Player-by-player analysis of ${reportSubject(meta)}: DPS/HPS percentiles, gear and enchant audits, buff uptime, and improvement tips for ${meta.players.length} raiders.`;

  return {
    title,
    description,
    // Canonical without query params folds every ?fight=&source= permutation
    // into one indexable URL.
    alternates: { canonical },
    robots: { index: !isAnonymousReport(reportCode) && meta.fights.length > 0, follow: true },
    openGraph: {
      type: "website",
      siteName: "ParseForge",
      url: canonical,
      title,
      description,
      images: [{ url: ogUrl, width: 1200, height: 630, alt: `${reportHeadline(meta)} raid analysis` }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogUrl],
    },
  };
}

/** A report that is ready this soon is shown at once, without the loading screen flashing by. */
const QUICK_MS = 200;

/**
 * Shows the loading screen while Warcraft Logs answers. Doing that sends the
 * status code before the report is known, so a missing one can't be a 404 any
 * more, nor one that didn't load a server error. That matters only to a crawler,
 * so crawlers wait for the report instead.
 */
export default async function AnalyzePage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const reportCode = await readReportCode(params);
  if (classifyUserAgent((await headers()).get("user-agent")).uaClass === "bot") return Report({ reportCode });

  // Shared with the render below and with generateMetadata: one lookup in all.
  const lookup = loadReportMeta(reportCode).then(() => true);
  const isQuick = await Promise.race([lookup, new Promise<false>((done) => setTimeout(done, QUICK_MS, false))]);
  if (isQuick) return Report({ reportCode });

  // The loading screen is the one the link opens on, so the report fills it in
  // instead of replacing it.
  const sp = await searchParams;
  const { tab, source } = readSelection({ get: (key) => first(sp[key]) ?? null });

  return (
    <>
      {/* So the report's first loader picks up the swing of this screen's. */}
      <ForgeBeat />
      <Suspense fallback={<ReportLoading tab={tab} source={source} />}>
        <Report reportCode={reportCode} />
      </Suspense>
    </>
  );
}

async function Report({ reportCode }: { reportCode: string }) {
  const result = await loadReportMeta(reportCode);

  // A report that genuinely doesn't exist (usually deleted) returns a real 404
  // so search engines drop it cleanly instead of indexing an error shell.
  if (result.status === "not_found") {
    notFound();
  }

  // Warcraft Logs gave no answer this time, most often because the hour's quota
  // is spent. People get the page, which says so and can try again. A search
  // engine would index that empty page in place of the good one, so it gets a
  // server error: it keeps the copy it has, slows down and comes back later.
  if (result.status === "error" && isSearchEngine((await headers()).get("user-agent"))) {
    throw new Error(`Report ${reportCode} is unavailable for now, so search engines are asked to come back`);
  }

  // This page render is the only place a Discord auto-post can start
  // (G-05-16) — the homepage and any build/revalidation render never post.
  if (result.status === "ok") {
    await announceAnalyzeRender(reportCode, result.report);
  }

  return (
    <>
      {/* Keyed by reportCode, so going from one report to another
          (ReportUrlForm's router.push) starts afresh instead of showing the
          old report's results under the new report's heading. */}
      <AnalyzeClient
        key={reportCode}
        reportCode={reportCode}
        initialReport={result.status === "ok" ? result.meta : undefined}
      />
      {result.status === "ok" && (
        <ReportSummary meta={result.meta} reportCode={reportCode} />
      )}
    </>
  );
}
