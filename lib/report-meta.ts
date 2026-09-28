import { cache } from "react";
import { after, connection } from "next/server";
import { wclQuery, WCLError } from "@/lib/wcl-client";
import { REPORT_META_QUERY } from "@/lib/wcl-queries";
import { recordRecentReport } from "@/lib/kv-cache";
import { maybeAnnounceReport } from "@/lib/discord-announce";
import type { WCLReportData, ReportMeta } from "@/lib/wcl-types";

/**
 * Map a raw WCL report payload into our ReportMeta shape. Shared by the
 * `/api/report/[code]` route and server-side rendering (see `getReportMeta`)
 * so the mapping lives in exactly one place.
 */
export function mapReportMeta(report: WCLReportData): ReportMeta {
  return {
    title: report.title,
    owner: report.owner?.name ?? "Unknown",
    zone: report.zone?.name ?? "Unknown",
    zoneExpansionId: report.zone?.expansion?.id,
    fights: report.fights
      .filter((f) => f.encounterID > 0)
      .map((f) => ({
        id: f.id,
        name: f.name,
        encounterID: f.encounterID,
        kill: f.kill,
        difficulty: f.difficulty,
        bossPercentage: f.bossPercentage,
        duration: f.endTime - f.startTime,
      })),
    players: report.masterData.actors
      .filter((a) => a.type === "Player")
      .map((a) => ({
        id: a.id,
        name: a.name,
        type: a.subType,
        subType: a.subType,
        icon: a.icon ?? a.subType,
      })),
  };
}

export type ReportMetaResult =
  | { status: "ok"; meta: ReportMeta; report: WCLReportData }
  | { status: "not_found" }
  | { status: "private" }
  | { status: "error" };
// `report` is the raw server-only WCL payload, kept alongside `meta` because
// `mapReportMeta` drops each fight's `startTime` — the announce trigger's
// fight selection (lib/discord-announce.ts pickFeaturedFight) needs it.

/**
 * Server-side report fetch for rendering + metadata, returning a discriminated
 * result instead of throwing so the page can choose to render, noindex, or 404.
 *
 * Wrapped in React `cache()` so `generateMetadata` and the page component share
 * a single call per request; the underlying `wclQuery` also caches for 5 min.
 *
 * Has no Discord side effect by design (G-05-16): the ISR homepage
 * (`app/components/FeaturedReports.tsx`) calls this for every featured report
 * on each hourly revalidation, which is exactly why it must never announce —
 * see `announceAnalyzeRender` below for the one and only trigger.
 */
export const getReportMeta = cache(
  async (code: string): Promise<ReportMetaResult> => {
    if (!/^[a-zA-Z0-9]{10,20}$/.test(code)) return { status: "not_found" };

    try {
      const data = await wclQuery<{ reportData: { report: WCLReportData | null } }>(
        REPORT_META_QUERY,
        { code },
      );
      const report = data.reportData.report;
      if (!report) return { status: "not_found" };
      // Record this public report so the sitemap can surface it for crawling.
      await recordRecentReport(code, Date.now());
      return { status: "ok", meta: mapReportMeta(report), report };
    } catch (err) {
      if (err instanceof WCLError) {
        if (err.kind === "not_found") return { status: "not_found" };
        if (err.kind === "private") return { status: "private" };
      }
      // Transient (rate limit / timeout / upstream) — don't 404 or index, let
      // the client retry.
      return { status: "error" };
    }
  },
);

/**
 * The one and only Discord auto-post trigger in the app (G-05-16). Called
 * only by the `/analyze/[reportCode]` page component — never from
 * `generateMetadata`, a layout, a route handler, or any other component —
 * so exactly one `after()` callback is ever scheduled per real report render.
 *
 * Awaits `connection()` before scheduling anything: `connection()` resolves
 * immediately during a real incoming request, but throws (legacy prerender)
 * or hangs (other prerenders) during a build or ISR revalidation render,
 * which is Next's own signal that the route is dynamic. That guarantees a
 * build/revalidation render can never reach the `after()` call below — no
 * try/catch here, because swallowing that throw would defeat the guarantee.
 *
 * Uses `after()` rather than a dangling promise so the serverless invocation
 * stays alive until the webhook POST settles, since the platform may
 * otherwise kill an un-awaited promise once the response has streamed. Takes
 * the raw report (not `ReportMeta`) because `pickFeaturedFight` needs each
 * fight's `startTime`, which `mapReportMeta` drops.
 *
 * `maybeAnnounceReport` never throws, so this can only reject when
 * `connection()` itself signals a non-request render.
 */
export async function announceAnalyzeRender(
  code: string,
  report: WCLReportData,
): Promise<void> {
  await connection();
  after(() => maybeAnnounceReport(code, report));
}
