import type { NextRequest } from "next/server";
import { isValidReportCode } from "@/lib/api-utils";
import { computeAwards, MIN_AWARDS_FOR_CARD } from "@/lib/awards-engine";
import type { AnalysisResult, RaidOverviewResult, ReportMeta } from "@/lib/wcl-types";
import {
  awardIcons,
  AwardsCard,
  PlayerCard,
  playerIcons,
  ReportCard,
  reportIcons,
  SITE_ICONS,
  SiteCard,
} from "./cards";
import { loadIcons, renderCard } from "./kit";

// Dynamic Open Graph image for shared analyze links. Only hit by link unfurlers
// (Discord/Reddit/etc.) and by the raid view's preview of its own card, so the
// analysis fetch here is fine: it reuses the shared result cache, so a
// freshly-viewed report is warm.
//
// The API is told who wants the image. Left unsaid, this server's own request
// looks like a visitor's, and a link preview could spend Warcraft Logs points
// that crawlers are never meant to (lib/quota.ts).

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(url, init);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const headers = { "cache-control": "public, max-age=600, s-maxage=600, stale-while-revalidate=86400" };
  // A card drawn because something failed must not be what everyone who shares
  // the link sees for the next day.
  const fallbackHeaders = { "cache-control": "public, max-age=60, s-maxage=60" };
  const siteCard = async (cache: typeof headers) =>
    renderCard(<SiteCard icons={await loadIcons(SITE_ICONS)} />, cache);

  try {
    const { searchParams } = new URL(request.url);
    const reportCode = searchParams.get("report");
    const fightRaw = searchParams.get("fight");
    const sourceRaw = searchParams.get("source");
    const view = searchParams.get("view");
    // Fetch our own API by an absolute origin. Pin to the canonical host in
    // production (an attacker can't steer us via a spoofed Host/origin), and
    // only fall back to the request origin in local dev.
    const origin =
      process.env.NODE_ENV === "production"
        ? "https://parseforge.gg"
        : new URL(request.url).origin;

    const asker = { "user-agent": request.headers.get("user-agent") ?? "" };

    // Invalid/absent code → the site's own card, and no fetch for a report.
    if (!isValidReportCode(reportCode)) {
      return await siteCard(headers);
    }

    const fightId = fightRaw != null ? Number.parseInt(fightRaw, 10) : NaN;
    const sourceId = sourceRaw != null ? Number.parseInt(sourceRaw, 10) : NaN;

    // Awards card: an exact-literal check on `view`, before any fetch (ASVS
    // V5 — an unrecognised value falls through to the branches below rather
    // than reaching a network call).
    if (view === "awards" && Number.isInteger(fightId) && fightId >= 0) {
      const [overview, meta] = await Promise.all([
        fetchJson<RaidOverviewResult>(`${origin}/api/raid-overview`, {
          method: "POST",
          headers: { ...asker, "content-type": "application/json" },
          body: JSON.stringify({ reportCode, fightId }),
        }),
        fetchJson<ReportMeta>(`${origin}/api/report/${reportCode}`, { headers: asker }),
      ]);
      const fightMeta = meta?.fights.find((f) => f.id === fightId);
      const outcome = fightMeta ? { kill: fightMeta.kill, bossPercentage: fightMeta.bossPercentage } : null;
      const encounterName = fightMeta?.name ?? overview?.encounterName ?? "";
      const awards = computeAwards(overview, { name: encounterName, outcome });
      if (overview && awards.awards.length >= MIN_AWARDS_FOR_CARD) {
        const icons = await loadIcons(awardIcons(awards));
        return await renderCard(<AwardsCard awards={awards} duration={overview.fightDuration} icons={icons} />, headers);
      }
      // Falls through to the existing ReportCard branch below — the awards
      // card never fails the unfurl, it just isn't ready yet.
    }

    // Player scorecard only when fight + source are valid non-negative integers.
    if (
      Number.isInteger(fightId) && fightId >= 0 &&
      Number.isInteger(sourceId) && sourceId >= 0
    ) {
      // Two fetches in parallel: the player analysis, and report meta to
      // resolve the fight outcome for the D-10 Kill/Wipe receipt. A failed
      // meta fetch (or no matching fight) degrades to `outcome: null` — it
      // never turns into a thrown error or a changed branch (RESEARCH Pitfall 3).
      const [data, meta] = await Promise.all([
        fetchJson<AnalysisResult>(`${origin}/api/analyze`, {
          method: "POST",
          headers: { ...asker, "content-type": "application/json" },
          body: JSON.stringify({ reportCode, fightId, sourceId }),
        }),
        fetchJson<ReportMeta>(`${origin}/api/report/${reportCode}`, { headers: asker }),
      ]);
      if (data?.playerName) {
        const fightMeta = meta?.fights.find((f) => f.id === fightId);
        const outcome = fightMeta
          ? { kill: fightMeta.kill, bossPercentage: fightMeta.bossPercentage }
          : null;
        const icons = await loadIcons(playerIcons(data));
        return await renderCard(<PlayerCard data={data} outcome={outcome} icons={icons} />, headers);
      }
    }

    // Otherwise (raid/cla view, or analysis unavailable): report-level card.
    const meta = await fetchJson<ReportMeta>(`${origin}/api/report/${reportCode}`, { headers: asker });
    if (!meta) return await siteCard(fallbackHeaders);
    const wantedScorecard = view === "awards" || Number.isInteger(sourceId);
    const icons = await loadIcons(reportIcons(meta));
    return await renderCard(<ReportCard meta={meta} icons={icons} />, wantedScorecard ? fallbackHeaders : headers);
  } catch {
    // Never fail an unfurl: fall back to the site's own card.
    return siteCard(fallbackHeaders);
  }
}
