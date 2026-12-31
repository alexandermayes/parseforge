import type { MetadataRoute } from "next";
import { getRecentReports } from "@/lib/kv-cache";
import { DEMO_REPORT } from "@/lib/demo-report";
import { GUIDES, guidePath } from "@/lib/guides";
import { hourly } from "@/lib/hourly";
import { patreonUrl } from "@/lib/supporter-config";

const BASE = "https://parseforge.gg";

// Regenerate hourly so newly-analyzed public reports enter the sitemap without
// a redeploy.
export const revalidate = 3600;

const STATIC_ROUTES: MetadataRoute.Sitemap = [
  { url: BASE, changeFrequency: "weekly", priority: 1 },
  { url: `${BASE}/wow-forever`, changeFrequency: "weekly", priority: 0.9 },
  { url: `${BASE}/tbc-audit`, changeFrequency: "monthly", priority: 0.9 },
  { url: `${BASE}/guides`, changeFrequency: "monthly", priority: 0.8 },
  ...GUIDES.map((guide) => ({
    url: `${BASE}${guidePath(guide)}`,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  })),
  ...(patreonUrl() ? [{ url: `${BASE}/support`, changeFrequency: "yearly" as const, priority: 0.3 }] : []),
  { url: `${BASE}/privacy`, changeFrequency: "yearly", priority: 0.3 },
  { url: `${BASE}/terms`, changeFrequency: "yearly", priority: 0.3 },
  // The landing-page "See a live example" report. Hardcoded so at least one
  // real, indexable report page is always crawlable even when the recent-reports
  // pipeline below is empty (e.g. Redis unconfigured, or no public report
  // rendered since deploy). Canonical form (no query params) to match the page.
  { url: `${BASE}/analyze/${DEMO_REPORT.code}`, changeFrequency: "weekly", priority: 0.6 },
];

// Cap well under the 50k-URL sitemap limit; these are the freshest public
// reports we've server-rendered.
const loadReports = hourly("sitemap-reports", async () => {
  const recent = await getRecentReports(10_000);
  return { value: recent ?? [], complete: recent !== null };
});

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticRoutes = STATIC_ROUTES.map((r) => ({ ...r, lastModified: now }));

  // Skip the demo report — it's already a static route above, so this avoids
  // emitting it twice.
  const reportRoutes: MetadataRoute.Sitemap = (await loadReports())
    .filter((r) => r.code !== DEMO_REPORT.code)
    .map((r) => ({
      url: `${BASE}/analyze/${r.code}`,
      lastModified: new Date(r.ts),
      changeFrequency: "weekly",
      priority: 0.5,
    }));

  return [...staticRoutes, ...reportRoutes];
}
