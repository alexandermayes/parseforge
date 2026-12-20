import Link from "next/link";
import { BreadcrumbJsonLd } from "@/app/components/AuditSections";
import GameSlot from "@/app/components/GameSlot";
import PosterHeading from "@/app/components/PosterHeading";
import ReportUrlForm from "@/app/components/ReportUrlForm";
import { displayFont } from "@/app/fonts";
import { GUIDES, LOG_GUIDE_ICONS, guidePath } from "@/lib/guides";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  title: "WoW Forever & Classic Raid Guides",
  description:
    "Free guides to improve your WoW Forever and WoW Classic raids: log analysis tutorials, DPS optimization tips, and raid preparation checklists.",
  path: "/guides",
});

export default function GuidesIndex() {
  return (
    <main className="space-y-10 py-10 sm:py-14 lg:space-y-14">
      <BreadcrumbJsonLd name="Guides" path="/guides" />
      <PosterHeading as="h1">WoW Forever & Classic Guides</PosterHeading>

      {/* The first guide is the one to start with, so it gets the width and shows its steps. */}
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {GUIDES.map((g, i) => (
          <li key={g.slug} className={i === 0 ? "sm:col-span-2" : undefined}>
            <Link
              href={guidePath(g)}
              className={`${displayFont.variable} group panel press flex h-full flex-col gap-5`}
            >
              {i === 0 ? (
                <span className="grid max-w-[31rem] grid-cols-7 gap-1.5 sm:gap-2">
                  {LOG_GUIDE_ICONS.map((icon, step) => (
                    <GameSlot key={icon} icon={icon} size="bar" hotkey={step + 1} className="[--slot:4rem]" />
                  ))}
                </span>
              ) : (
                <GameSlot icon={g.icon} />
              )}
              <div className="mt-auto space-y-3">
                <h2 className="type-panel decoration-2 underline-offset-4 group-hover:underline">{g.title}</h2>
                <p className="max-w-measure leading-relaxed text-muted-foreground">{g.description}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <section className="max-w-3xl space-y-4">
        <h2 className="text-heading">Or start with your own log</h2>
        <ReportUrlForm compact />
      </section>
    </main>
  );
}
