import Link from "next/link";
import { BreadcrumbJsonLd } from "@/app/components/AuditSections";
import { GUIDES, guidePath } from "@/lib/guides";
import { pageMetadata } from "@/lib/page-metadata";
import { BookOpen, TrendingUp, Shield, Crown, GitCompareArrows, type LucideIcon } from "lucide-react";

export const metadata = pageMetadata({
  title: "WoW Forever & Classic Raid Guides",
  description:
    "Free guides to improve your WoW Forever and WoW Classic raids: log analysis tutorials, DPS optimization tips, and raid preparation checklists.",
  path: "/guides",
});

const ICONS: Record<string, LucideIcon> = {
  "how-to-analyze-wow-classic-logs": BookOpen,
  "improve-dps-wow-classic": TrendingUp,
  "raid-preparation-checklist": Shield,
  "wow-classic-loot-council-tools": Crown,
  "warcraft-logs-vs-parseforge": GitCompareArrows,
};

export default function GuidesIndex() {
  return (
    <main className="mx-auto max-w-3xl py-16 space-y-10">
      <BreadcrumbJsonLd name="Guides" path="/guides" />
      <div className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-gradient-gold">
          WoW Forever & Classic Guides
        </h1>
        <p className="text-muted-foreground">
          Practical guides to help you get more out of your raid logs and improve
          your performance in WoW Forever and WoW Classic.
        </p>
      </div>

      <div className="grid gap-4">
        {GUIDES.map((g) => {
          const Icon = ICONS[g.slug] ?? BookOpen;
          return (
          <Link
            key={g.slug}
            href={guidePath(g)}
            className="group rounded-xl border border-white/[0.06] bg-surface-1 p-5 transition-colors hover:border-gold-from/30 hover:bg-surface-2"
          >
            <div className="flex items-start gap-4">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-gold-from" aria-hidden />
              <div className="space-y-1">
                <h2 className="font-semibold group-hover:text-gold-from transition-colors">
                  {g.title}
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {g.description}
                </p>
              </div>
            </div>
          </Link>
          );
        })}
      </div>

      <div className="pt-4 text-center">
        <Link href="/" className="text-sm text-gold-from hover:underline">
          &larr; Back to ParseForge
        </Link>
      </div>
    </main>
  );
}
