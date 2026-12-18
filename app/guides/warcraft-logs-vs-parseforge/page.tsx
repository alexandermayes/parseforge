import { Check, Minus } from "lucide-react";
import GuidePage, { GuideSection } from "@/app/components/GuidePage";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  title: "Warcraft Logs vs ParseForge",
  description:
    "Warcraft Logs stores your raid data. ParseForge tells you what to change. A side-by-side comparison for WoW Forever and WoW Classic raids.",
  path: "/guides/warcraft-logs-vs-parseforge",
});

interface Cell {
  /** Whether this is the place to go for it. */
  best?: boolean;
  text: string;
}

const ROWS: { feature: string; logs: Cell; forge: Cell }[] = [
  { feature: "Log hosting & upload", logs: { best: true, text: "Yes" }, forge: { text: "No, reads theirs" } },
  { feature: "Raw event timeline", logs: { best: true, text: "Everything" }, forge: { text: "Your casts and deaths" } },
  { feature: "Global rankings", logs: { best: true, text: "Yes" }, forge: { text: "Uses theirs" } },
  { feature: "Gear & enchant audit", logs: { text: "Basic" }, forge: { best: true, text: "Every slot, compared" } },
  { feature: "Consumable uptime", logs: { text: "Look it up" }, forge: { best: true, text: "Automatic" } },
  { feature: "Talent comparison", logs: { text: "No" }, forge: { best: true, text: "Against top players" } },
  { feature: "Raid-wide overview", logs: { text: "Separate tabs" }, forge: { best: true, text: "One screen" } },
  { feature: "What to fix", logs: { text: "No" }, forge: { best: true, text: "Most important first" } },
];

function CompareCell({ best, text }: Cell) {
  const Icon = best ? Check : Minus;
  return (
    <td className="px-3 py-2.5 align-top sm:px-4">
      <span className={`flex items-start gap-1.5 ${best ? "font-medium text-foreground" : "text-muted-foreground"}`}>
        <Icon aria-hidden className={`mt-0.5 size-4 shrink-0 ${best ? "text-status-good" : ""}`} />
        {text}
      </span>
    </td>
  );
}

export default function WCLvsParseForgeGuide() {
  return (
    <GuidePage
      slug="warcraft-logs-vs-parseforge"
      intro="Warcraft Logs stores your raid and shows you what happened. ParseForge reads that log and tells you what to change."
      related={["how-to-analyze-wow-classic-logs", "improve-dps-wow-classic"]}
    >
      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">Side by side</h2>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-1 text-left">
                <th scope="col" className="px-3 py-2.5 font-medium sm:px-4">
                  <span className="sr-only">Feature</span>
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium sm:px-4">
                  Warcraft Logs
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium sm:px-4">
                  ParseForge
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {ROWS.map(({ feature, logs, forge }) => (
                <tr key={feature}>
                  <th scope="row" className="px-3 py-2.5 text-left align-top font-normal sm:px-4">
                    {feature}
                  </th>
                  <CompareCell {...logs} />
                  <CompareCell {...forge} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <GuideSection title="When to use Warcraft Logs">
        <p>
          When you need to know exactly what happened at 2:34 of your Kel&apos;Thuzad kill. It has every hit, heal, buff
          and death.
        </p>
      </GuideSection>

      <GuideSection title="When to use ParseForge">
        <p>
          When you want to know what to change for next raid. Upload to Warcraft Logs as usual, then paste the link
          here.
        </p>
      </GuideSection>
    </GuidePage>
  );
}
