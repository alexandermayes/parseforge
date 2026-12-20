import GuidePage, { GuideSection } from "@/app/components/GuidePage";
import { PercentileFigure, TooltipFigure, UptimeFigure } from "@/app/components/GuideFigures";
import { LOG_GUIDE_ICONS } from "@/lib/guides";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  title: "How to Read WoW Forever, Classic & TBC Logs",
  description:
    "Confused by your Warcraft Logs report? A 7-step walkthrough: read your DPS and HPS parses, then audit gear, enchants, gems, consumables, and raid buffs.",
  path: "/guides/how-to-analyze-wow-classic-logs",
  shareDescription: "How to read a Warcraft Logs report for WoW Forever, Classic and TBC, in seven steps.",
});

const CODE = "rounded bg-surface-2 px-1.5 py-0.5 text-sm break-all text-foreground";

export default function AnalyzeLogsGuide() {
  return (
    <GuidePage
      slug="how-to-analyze-wow-classic-logs"
      intro="Warcraft Logs records everything that happens in a raid. Seven steps get you to the few things worth changing."
      related={["improve-dps-wow-classic", "raid-preparation-checklist"]}
    >
      <GuideSection title="Step 1: Upload your log to Warcraft Logs" icon={LOG_GUIDE_ICONS[0]}>
        <p>
          Type <code className={CODE}>/combatlog</code> before the raid. Afterwards, upload the file with the{" "}
          <a
            href="https://www.warcraftlogs.com/client/download"
            target="_blank"
            rel="noopener noreferrer"
            className="link"
          >
            Warcraft Logs Uploader
          </a>
          . You get a link like <code className={CODE}>classic.warcraftlogs.com/reports/ZjKgNYxVcAqR8pGJ</code>, or
          forever.warcraftlogs.com for WoW Forever.
        </p>
      </GuideSection>

      <GuideSection title="Step 2: Paste the link into ParseForge" icon={LOG_GUIDE_ICONS[1]}>
        <p>
          Use the field on the home page, or the one at the end of this guide. ParseForge works out which game the log
          is from.
        </p>
      </GuideSection>

      <GuideSection title="Step 3: Pick a fight and your character" icon={LOG_GUIDE_ICONS[2]}>
        <p>Choose a pull at the top of the report, then click your name in the roster on the Raid tab.</p>
      </GuideSection>

      <GuideSection title="Step 4: Read your DPS or HPS" icon={LOG_GUIDE_ICONS[3]}>
        <p>
          The percentile comes from Warcraft Logs and ranks you against everyone who logged a kill. At the 50th, half
          did more damage than you and half did less. Wipes aren&apos;t ranked.
        </p>
        <PercentileFigure />
      </GuideSection>

      <GuideSection title="Step 5: Check your gear, enchants and gems" icon={LOG_GUIDE_ICONS[4]}>
        <p>
          The Gear section lists every slot next to what a top player wears, and flags missing enchants, empty sockets
          and gems that don&apos;t suit your role. Start here, because an enchant takes minutes to fix. In WoW Forever,
          check your neck too.
        </p>
        <TooltipFigure />
      </GuideSection>

      <GuideSection title="Step 6: Check consumables and buffs" icon={LOG_GUIDE_ICONS[5]}>
        <p>Anything well short of 100% went up late or ran out. Refresh it before that pull next time.</p>
        <UptimeFigure />
      </GuideSection>

      <GuideSection title="Step 7: Look at the whole raid" icon={LOG_GUIDE_ICONS[6]}>
        <p>
          The Raid tab puts everyone&apos;s damage, healing, deaths, consumables and activity on one screen. If half the
          raid dropped food on the same pull, that&apos;s a raid problem and not twelve separate ones.
        </p>
      </GuideSection>

      <GuideSection title="What to fix first" icon="inv_hammer_05">
        <p>
          Work from the top of the list. A missing enchant or a dropped flask costs you more than one lost cast. Change
          one thing, log the next raid, and compare.
        </p>
      </GuideSection>
    </GuidePage>
  );
}
