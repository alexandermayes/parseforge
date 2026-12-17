import Link from "next/link";
import { getRecentReports } from "@/lib/kv-cache";
import { getReportMeta } from "@/lib/report-meta";
import { DEMO_REPORT } from "@/lib/demo-report";
import { reportPageTitle } from "@/lib/report-title";

// Server-rendered list of public report pages, so crawlers reach `/analyze/*`
// from the homepage (the client `RecentReports` in the hero is localStorage-only
// and invisible to bots). The demo report is always attempted first so there is
// at least one real, indexable report link even when the recent-reports set is
// empty (e.g. Redis unconfigured). Enriched with WCL meta for descriptive anchor
// text; the homepage is ISR-cached (see `revalidate` in page.tsx) so this fans
// out to WCL at most once per revalidation window, not per request.

const MAX_SHOWN = 5;
// Over-fetch candidates so transient meta failures don't shrink the list below
// MAX_SHOWN when there are enough reports to fill it.
const MAX_ATTEMPTS = MAX_SHOWN + 2;

export default async function FeaturedReports() {
  const recent = await getRecentReports(MAX_ATTEMPTS * 2);
  const candidates = [
    DEMO_REPORT.code,
    ...recent.map((r) => r.code).filter((c) => c !== DEMO_REPORT.code),
  ].slice(0, MAX_ATTEMPTS);

  // getReportMeta never throws (it returns a discriminated status), so Promise.all
  // is safe; private/errored/missing reports resolve to null and drop out.
  const resolved = await Promise.all(
    candidates.map(async (code) => {
      const res = await getReportMeta(code);
      return res.status === "ok" ? { code, meta: res.meta } : null;
    }),
  );
  const shown = resolved
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .slice(0, MAX_SHOWN);

  if (shown.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold tracking-tight">Recently analyzed reports</h2>
      <ul className="divide-y divide-border border-y border-border">
        {shown.map(({ code, meta }) => (
          <li key={code}>
            <Link href={`/analyze/${code}`} className="group block min-w-0 py-2.5">
              <span className="block truncate underline-offset-4 group-hover:underline">{reportPageTitle(meta)}</span>
              <span className="block truncate text-sm text-muted-foreground">
                {meta.zone} &middot; {meta.players.length} raiders
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
