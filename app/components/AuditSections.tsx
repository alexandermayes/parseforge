import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import GameSlot from "./GameSlot";
import PosterHeading from "./PosterHeading";

// The building blocks the game pages (/wow-forever, /tbc-audit) share.

/** The page itself: open between its sections, less so around an ad. */
export function LandingPage({ children }: { children: ReactNode }) {
  return (
    <main className="space-y-24 pt-10 pb-16 sm:pt-14 lg:space-y-32 lg:pb-24 [&>:has(+[data-ad-slot])]:mb-12 [&>[data-ad-slot]]:mb-12 [&>header]:mb-12 lg:[&>header]:mb-16">
      {children}
    </main>
  );
}

export function LandingSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-8 lg:space-y-12">
      <PosterHeading>{title}</PosterHeading>
      {children}
    </section>
  );
}

/** Steps as the buttons of an action bar, with what to do beside each. */
export function ActionSteps({ steps }: { steps: readonly { icon: string; text: string }[] }) {
  return (
    <ol className="grid gap-x-10 gap-y-5 md:grid-cols-3">
      {steps.map(({ icon, text }, i) => (
        <li key={text} className="flex items-center gap-4">
          <GameSlot icon={icon} size="lg" hotkey={i + 1} />
          <p className="text-lg leading-snug font-medium text-balance">{text}</p>
        </li>
      ))}
    </ol>
  );
}

export interface GearCheck {
  /** A game icon's name on Wowhead. */
  icon: string;
  label: string;
  severity: "CRITICAL" | "WARNING" | "NOTE";
  /** Only what the label doesn't already say. */
  detail?: string;
}

// The same words and colours the audit itself uses.
const SEVERITY: Record<GearCheck["severity"], { label: string; text: string }> = {
  CRITICAL: { label: "Critical", text: "text-status-bad" },
  WARNING: { label: "Warning", text: "text-status-warn" },
  NOTE: { label: "Note", text: "text-muted-foreground" },
};

export function GearCheckList({ checks }: { checks: readonly GearCheck[] }) {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {checks.map((c) => (
        <li key={c.label} className="flex items-start gap-4 py-5">
          <GameSlot icon={c.icon} />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-baseline justify-between gap-x-4">
              <span className="text-lg leading-snug font-medium text-balance">{c.label}</span>
              <span className={`text-sm font-medium ${SEVERITY[c.severity].text}`}>{SEVERITY[c.severity].label}</span>
            </div>
            {c.detail && <p className="leading-relaxed text-muted-foreground">{c.detail}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

export interface FaqItem {
  q: string;
  a: string;
}

/**
 * Questions that open on a click, plus the FAQPage structured data that
 * describes them. The answers are in the HTML either way, so search engines
 * read them and find-in-page opens them.
 */
export function FaqSection({ items }: { items: readonly FaqItem[] }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  return (
    <section className="grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PosterHeading>Questions</PosterHeading>
      <div className="divide-y divide-border border-y border-border">
        {items.map((f) => (
          <details key={f.q} className="group">
            <summary className="group/question flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
              <h3 className="text-lg leading-snug font-medium underline-offset-4 group-hover/question:underline">{f.q}</h3>
              <ChevronRight
                aria-hidden
                className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 group-hover/question:text-foreground"
              />
            </summary>
            <p className="max-w-measure pt-1 pb-6 leading-relaxed text-muted-foreground">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function RelatedLinks({ links }: { links: readonly { href: string; label: string; icon: string }[] }) {
  return (
    <nav aria-label="Related pages" className="grid gap-x-10 border-t border-border pt-6 sm:grid-cols-2">
      {links.map(({ href, label, icon }) => (
        <Link key={href} href={href} className="group flex min-h-16 items-center gap-4 py-2 font-medium">
          <GameSlot icon={icon} />
          <span className="underline-offset-4 group-hover:underline">{label}</span>
        </Link>
      ))}
    </nav>
  );
}

/** Home > this page, for search results. */
export function BreadcrumbJsonLd({ name, path }: { name: string; path: string }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://parseforge.gg" },
      { "@type": "ListItem", position: 2, name, item: `https://parseforge.gg${path}` },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />;
}
