import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AnalyzeClient from "./AnalyzeClient";
import ReportSummary from "./ReportSummary";
import { getReportMeta, announceAnalyzeRender, isAnonymousReport } from "@/lib/report-meta";
import { reportHeadline, reportPageTitle, reportSubject } from "@/lib/report-title";

type Params = Promise<{ reportCode: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/** Next hands a page its params still encoded, so an anonymous `a:CODE` arrives as `a%3ACODE`. */
async function readReportCode(params: Params): Promise<string> {
  return (await params).reportCode.replace("%3A", ":");
}

// generateMetadata fetches report meta via the request-cached getReportMeta, so
// it shares a single WCL call with the page render below. Indexing is enabled
// only when the report loads publicly and has a boss pull in it. Without one the
// page has nothing to say about the raid. Private/errored/missing reports stay
// noindex (and missing ones 404 in the page component).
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

  const result = await getReportMeta(reportCode);
  const canonical = `https://parseforge.gg/analyze/${reportCode}`;

  const generic =
    "WoW Forever and Classic raid performance analysis: DPS percentiles, gear audits, buff tracking, and improvement suggestions.";

  if (result.status !== "ok") {
    return {
      title: `Report ${reportCode}`,
      description: generic,
      robots: { index: false },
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

export default async function AnalyzePage({ params }: { params: Params }) {
  const reportCode = await readReportCode(params);
  const result = await getReportMeta(reportCode);

  // A report that genuinely doesn't exist (usually deleted) returns a real 404
  // so search engines drop it cleanly instead of indexing an error shell.
  if (result.status === "not_found") {
    notFound();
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
