import Link from "next/link";
import { classColor } from "@/lib/constants";
import { buildLogsUrl } from "@/lib/game-versions";
import { describePull } from "@/lib/pull-label";
import { reportPageTitle, reportSubject } from "@/lib/report-title";
import type { ReportMeta } from "@/lib/wcl-types";

function formatDuration(ms: number): string {
  const totalMin = Math.round(ms / 60_000);
  if (totalMin < 60) return `${totalMin}m`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

// Server-rendered summary of a public report. This is the crawlable content
// that makes analyze pages indexable — real boss/player/zone entities in the
// HTML rather than a fully client-rendered shell. Rendered below the
// interactive app (see page.tsx); the client experience is unchanged.
export default function ReportSummary({
  meta,
  reportCode,
}: {
  meta: ReportMeta;
  reportCode: string;
}) {
  const pulls = meta.fights;
  const kills = pulls.filter((f) => f.kill).length;
  const combatMs = pulls.reduce((sum, f) => sum + (f.duration || 0), 0);

  return (
    <section aria-labelledby="summary-heading" className="mt-10 space-y-6 border-t border-border pt-8">
      <div className="space-y-2">
        <h2 id="summary-heading" className="text-heading">
          {reportPageTitle(meta)}
        </h2>
        <p className="max-w-measure leading-relaxed text-muted-foreground">
          Performance analysis of <span className="text-foreground">{reportSubject(meta)}</span>, logged by {meta.owner}
          . This report covers {pulls.length} boss {pulls.length === 1 ? "pull" : "pulls"}
          {pulls.length > 0 && (
            <>
              {" "}
              ({kills} {kills === 1 ? "kill" : "kills"})
            </>
          )}
          {combatMs > 0 && <>, {formatDuration(combatMs)} of combat</>} and {meta.players.length}{" "}
          {meta.players.length === 1 ? "raider" : "raiders"}. ParseForge compares each player&apos;s DPS, HPS, gear,
          enchants, and consumable usage against the top-ranked parses and generates specific improvement suggestions.
        </p>
      </div>

      {pulls.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-medium">Encounters</h3>
          <ul className="grid gap-x-8 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {pulls.map((f) => (
              <li key={f.id} className="border-t border-border">
                <Link
                  href={`/analyze/${reportCode}?fight=${f.id}&tab=raid`}
                  prefetch={false}
                  rel="nofollow"
                  className="flex min-h-10 flex-wrap items-center gap-x-2 py-1.5 underline-offset-4 hover:underline"
                >
                  {f.name}
                  <span className={f.kill ? "text-status-good" : "text-muted-foreground"}>
                    {describePull(pulls, f)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {meta.players.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-medium">Roster</h3>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {meta.players.map((p) => (
              <li key={p.id} className="break-all" style={{ color: classColor(p.type) }}>
                {p.name}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        Source:{" "}
        <a
          href={buildLogsUrl(meta.gameVersion, reportCode)}
          target="_blank"
          rel="noopener noreferrer"
          className="link break-all"
        >
          Warcraft Logs report {reportCode}
        </a>
      </p>
    </section>
  );
}
