import Link from "next/link";
import { BreadcrumbJsonLd } from "@/app/components/AuditSections";
import { GUIDES, guidePath } from "@/lib/guides";
import { pageMetadata } from "@/lib/page-metadata";
import ReportUrlForm from "@/app/components/ReportUrlForm";

export const metadata = pageMetadata({
  title: "WoW Forever & Classic Raid Guides",
  description:
    "Free guides to improve your WoW Forever and WoW Classic raids: log analysis tutorials, DPS optimization tips, and raid preparation checklists.",
  path: "/guides",
});

export default function GuidesIndex() {
  return (
    <main className="mx-auto max-w-3xl space-y-8 py-10 sm:py-14">
      <BreadcrumbJsonLd name="Guides" path="/guides" />
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          WoW Forever & Classic Guides
        </h1>
        <p className="text-muted-foreground">
          Practical guides to help you get more out of your raid logs and improve
          your performance in WoW Forever and WoW Classic.
        </p>
      </div>

      <ul className="divide-y divide-border border-y border-border">
        {GUIDES.map((g) => (
          <li key={g.slug}>
            <Link href={guidePath(g)} className="group block space-y-1 py-5">
              <h2 className="text-heading underline-offset-4 group-hover:underline">{g.title}</h2>
              <p className="max-w-measure leading-relaxed text-muted-foreground">{g.description}</p>
            </Link>
          </li>
        ))}
      </ul>

      <section className="space-y-4">
        <h2 className="text-heading">Or start with your own log</h2>
        <ReportUrlForm compact />
      </section>
    </main>
  );
}
