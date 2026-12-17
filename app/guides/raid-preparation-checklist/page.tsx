import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import GuideFooter from "@/app/components/GuideFooter";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  title: "WoW Forever & Classic Raid Prep Checklist",
  description:
    "Complete raid prep checklist for WoW Forever and WoW Classic: consumables, enchants, gems, talents, world buffs, and how to verify it all before raid night.",
  path: "/guides/raid-preparation-checklist",
});

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: "https://parseforge.gg",
    },
    {
      "@type": "ListItem",
      position: 2,
      name: "Guides",
      item: "https://parseforge.gg/guides",
    },
    {
      "@type": "ListItem",
      position: 3,
      name: "WoW Forever & Classic Raid Preparation Checklist",
      item: "https://parseforge.gg/guides/raid-preparation-checklist",
    },
  ],
};

export default function RaidPrepGuide() {
  return (
    <main className="mx-auto max-w-[40rem] py-10 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <article className="space-y-10">
        <header className="space-y-3">
          <Link
            href="/guides"
            className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft aria-hidden className="size-4" />
            All guides
          </Link>
          <h1 className="text-3xl font-semibold tracking-tight text-balance">
            WoW Forever &amp; Classic Raid Preparation Checklist
          </h1>
          <p className="text-muted-foreground text-lg">
            A no-nonsense checklist for everything you should have sorted before
            the first pull. Use ParseForge after your raid to verify you
            didn&apos;t miss anything.
          </p>
        </header>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">Gear</h2>
          <ul className="space-y-2 text-muted-foreground">
            <li className="flex items-start gap-2">
              <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-muted-foreground" />
              <span>
                All slots have the best available gear equipped — check your
                bank and bags for upgrades you forgot to swap in.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-muted-foreground" />
              <span>
                Every piece is fully repaired. Broken gear mid-boss is an
                avoidable wipe.
              </span>
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">Enchants</h2>
          <ul className="space-y-2 text-muted-foreground">
            <li className="flex items-start gap-2">
              <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-muted-foreground" />
              <span>
                Every enchantable slot has an enchant: head, shoulders, cloak,
                chest, wrists, gloves, legs, boots, and weapons. WoW Forever
                adds the neck.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-muted-foreground" />
              <span>
                Enchants match your spec&apos;s stat priority (spell power for
                casters, attack power or agility for melee, etc.).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-muted-foreground" />
              <span>
                Temporary weapon enchants (sharpening stones, oils, poisons) are
                stocked in your bags.
              </span>
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">Gems (TBC and later)</h2>
          <ul className="space-y-2 text-muted-foreground">
            <li className="flex items-start gap-2">
              <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-muted-foreground" />
              <span>
                No empty gem sockets. Even a cheap gem beats an empty slot.
                (WoW Forever and Classic Era gear has no sockets.)
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-muted-foreground" />
              <span>
                Socket bonuses are evaluated — sometimes ignoring the bonus for
                a pure stat gem is better.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-muted-foreground" />
              <span>
                Meta gem is active (check that color requirements are met).
              </span>
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">Talents</h2>
          <ul className="space-y-2 text-muted-foreground">
            <li className="flex items-start gap-2">
              <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-muted-foreground" />
              <span>
                Talent build matches the current raid tier. Some bosses reward
                different builds.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-muted-foreground" />
              <span>
                Glyphs (Wrath and later) are correctly set for PvE content.
              </span>
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">Consumables</h2>
          <ul className="space-y-2 text-muted-foreground">
            <li className="flex items-start gap-2">
              <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-muted-foreground" />
              <span>
                Flask or elixirs for the full raid duration (bring extras for
                wipes).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-muted-foreground" />
              <span>
                Stat food — at least 20 portions for a full clear night.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-muted-foreground" />
              <span>
                Potions for pre-pot and in-combat use (haste potions, mana
                potions, etc.).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-muted-foreground" />
              <span>
                Healthstones and bandages as emergency survivability tools.
              </span>
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">World Buffs (Classic Era / SoD)</h2>
          <ul className="space-y-2 text-muted-foreground">
            <li className="flex items-start gap-2">
              <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-muted-foreground" />
              <span>
                Coordinate with your guild for buff timing — Rallying Cry of the
                Dragonslayer, Songflower, DMF buff, etc.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-muted-foreground" />
              <span>
                Log out in the instance or use Chronoboon to preserve buffs
                until raid time.
              </span>
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">Logging</h2>
          <ul className="space-y-2 text-muted-foreground">
            <li className="flex items-start gap-2">
              <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-muted-foreground" />
              <span>
                Enable combat logging with{" "}
                <code className="rounded bg-surface-2 px-1.5 py-0.5 text-sm break-all">
                  /combatlog
                </code>{" "}
                before the first pull.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-muted-foreground" />
              <span>
                Upload to Warcraft Logs after the raid and paste the URL into{" "}
                <Link href="/" className="link">
                  ParseForge
                </Link>{" "}
                to verify your prep was solid.
              </span>
            </li>
          </ul>
        </section>

        <section className="space-y-3 border-t border-border pt-8">
          <h2 className="text-heading">Related Guides</h2>
          <ul className="space-y-2">
            <li>
              <Link href="/guides/how-to-analyze-wow-classic-logs" className="link">
                How to Analyze WoW Forever &amp; Classic Logs
              </Link>
            </li>
            <li>
              <Link href="/guides/improve-dps-wow-classic" className="link">
                How to Improve Your DPS in WoW Classic
              </Link>
            </li>
          </ul>
        </section>

        <GuideFooter />
      </article>
    </main>
  );
}
