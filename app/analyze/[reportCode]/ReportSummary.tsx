import Link from "next/link";
import LinkPending from "@/app/components/LinkPending";
import { classColor } from "@/lib/constants";
import { buildLogsUrl } from "@/lib/game-versions";
import { describePull } from "@/lib/pull-label";
import { describeRaid, formatDuration } from "@/lib/report-recap";
import { reportPageTitle, reportSubject } from "@/lib/report-title";
import type { ReportMeta } from "@/lib/wcl-types";

// Server-rendered summary of a public report. This is the crawlable content
// that makes analyze pages indexable: what happened in the raid, in sentences
// written from its own numbers (lib/report-recap.ts), then the pulls and the
// roster they came from. Rendered below the interactive app (see page.tsx);
// the client experience is unchanged.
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
  const recap = describeRaid(meta);

  const stats = [
    { label: pulls.length === 1 ? "Boss pull" : "Boss pulls", value: pulls.length },
    ...(pulls.length > 0 ? [{ label: kills === 1 ? "Kill" : "Kills", value: kills }] : []),
    ...(combatMs > 0 ? [{ label: "In combat", value: formatDuration(combatMs) }] : []),
    { label: meta.players.length === 1 ? "Raider" : "Raiders", value: meta.players.length },
  ];

  return (
    <section aria-labelledby="summary-heading" className="mt-10 space-y-6 border-t border-border pt-8">
      <div className="space-y-2">
        <h2 id="summary-heading" className="text-heading">
          {reportPageTitle(meta)}
        </h2>
        <p className="text-muted-foreground">
          {reportSubject(meta)}, logged by {meta.owner}
        </p>
        {recap.bosses.length > 0 && (
          <div className="max-w-measure space-y-2 pt-2 text-base">
            <p>{recap.bosses.join(" ")}</p>
            {recap.roster && <p>{recap.roster}</p>}
          </div>
        )}
        <dl className="flex flex-wrap gap-x-8 gap-y-3 pt-2">
          {stats.map(({ label, value }) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="text-xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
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
                  <LinkPending />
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
