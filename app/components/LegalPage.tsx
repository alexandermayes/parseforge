import type { ReactNode } from "react";
import Link from "next/link";
import { BreadcrumbJsonLd } from "./AuditSections";
import GameSlot from "./GameSlot";
import PosterHeading from "./PosterHeading";

/**
 * Privacy and terms. The words are what the page is for, so only the title is
 * loud: from `lg` the section names run down the left and can be skimmed alone.
 */
export default function LegalPage({
  title,
  icon,
  path,
  updated,
  intro,
  related,
  children,
}: {
  title: string;
  /** The game icon that stands for it, by its name on Wowhead. */
  icon: string;
  path: string;
  /** The date the words last changed, as 2026-12-16. Restyling the page doesn't count. */
  updated: string;
  intro: ReactNode;
  related: { href: string; label: string; icon: string };
  children: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-[36rem] py-10 sm:py-14 lg:max-w-[54rem]">
      <BreadcrumbJsonLd name={title} path={path} />
      <article>
        <header className="space-y-4 pb-12 lg:pb-16">
          <GameSlot icon={icon} size="lg" className="block" />
          <PosterHeading as="h1">{title}</PosterHeading>
          <p className="text-sm text-muted-foreground">Last updated: {updated}</p>
          <p className="max-w-[36rem] text-lg leading-relaxed text-muted-foreground">{intro}</p>
        </header>

        {children}

        <LegalSection title="Related" icon={related.icon}>
          <p>
            <Link href={related.href} className="link">
              {related.label}
            </Link>
          </p>
        </LegalSection>
      </article>
    </main>
  );
}

export function LegalSection({ title, icon, children }: { title: string; icon: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-12 gap-y-3 border-t border-border py-8 lg:grid-cols-[15rem_minmax(0,36rem)]">
      <div className="flex items-start gap-3">
        <GameSlot icon={icon} size="sm" />
        <h2 className="text-heading pt-0.5 text-balance">{title}</h2>
      </div>
      <div className="space-y-4 leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}
