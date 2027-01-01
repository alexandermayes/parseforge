import Link from "next/link";
import { getRecentReports } from "@/lib/kv-cache";
import { getReportMeta } from "@/lib/report-meta";
import { DEMO_REPORT } from "@/lib/demo-report";
import { hourly } from "@/lib/hourly";
import { reportPageTitle } from "@/lib/report-title";
import BentoPanel from "./BentoPanel";
import LinkPending from "./LinkPending";

// Server-rendered list of public report pages, so crawlers reach `/analyze/*`
// from the homepage (the client `RecentReports` in the hero is localStorage-only
// and invisible to bots). The demo report is always attempted first so there is
// at least one real, indexable report link even when the recent-reports set is
// empty (e.g. Redis unconfigured). Enriched with WCL meta for descriptive anchor
// text; `hourly` keeps the homepage ISR-cached (see `revalidate` in page.tsx), so
// this fans out to WCL at most once per revalidation window, not per request.

const MAX_SHOWN = 5;
// Over-fetch candidates so transient meta failures don't shrink the list below
// MAX_SHOWN when there are enough reports to fill it.
const MAX_ATTEMPTS = MAX_SHOWN + 2;

const loadReports = hourly("featured-reports", async () => {
  const recent = await getRecentReports(MAX_ATTEMPTS * 2);
  const candidates = [
    DEMO_REPORT.code,
    ...(recent ?? []).map((r) => r.code).filter((c) => c !== DEMO_REPORT.code),
  ].slice(0, MAX_ATTEMPTS);

  // getReportMeta never throws (it returns a discriminated status), so Promise.all
  // is safe; private/errored/missing reports drop out.
  const lookups = await Promise.all(candidates.map(async (code) => ({ code, res: await getReportMeta(code) })));
  const value = lookups
    .flatMap(({ code, res }) =>
      res.status === "ok"
        ? [{ code, title: reportPageTitle(res.meta), zone: res.meta.zone, raiders: res.meta.players.length }]
        : [],
    )
    .slice(0, MAX_SHOWN);

  // A report that is gone or private is an answer. An error is not, and matters
  // only if it left the list short.
  const cutShort = value.length < MAX_SHOWN && lookups.some(({ res }) => res.status === "error");
  return { value, complete: recent !== null && !cutShort };
});

export default async function FeaturedReports() {
  const shown = await loadReports();

  if (shown.length === 0) return null;

  return (
    <BentoPanel title="Recently analyzed reports">
      <ul className="divide-y divide-border">
        {shown.map(({ code, title, zone, raiders }) => (
          <li key={code}>
            <Link href={`/analyze/${code}`} className="group block min-w-0 py-3">
              <span className="block truncate font-medium underline-offset-4 group-hover:underline">
                {title}
              </span>
              <span className="block truncate text-sm text-muted-foreground">
                {zone} &middot; {raiders} raiders
              </span>
              <LinkPending />
            </Link>
          </li>
        ))}
      </ul>
    </BentoPanel>
  );
}
