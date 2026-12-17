import Link from "next/link";
import { ChevronRight } from "lucide-react";
import GameIcon from "./GameIcon";

// The building blocks the game pages (/wow-forever, /tbc-audit) share.

export interface GearCheck {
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
        <li key={c.label} className="space-y-0.5 py-3">
          <div className="flex items-baseline justify-between gap-x-3">
            <span className="font-medium">{c.label}</span>
            <span className={`text-sm font-medium ${SEVERITY[c.severity].text}`}>{SEVERITY[c.severity].label}</span>
          </div>
          {c.detail && <p className="text-sm leading-relaxed text-muted-foreground">{c.detail}</p>}
        </li>
      ))}
    </ul>
  );
}

export interface CheckCard {
  /** A game icon's name on Wowhead. */
  icon: string;
  title: string;
  body: string;
}

export function CheckCards({ cards }: { cards: readonly CheckCard[] }) {
  return (
    <ul className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
      {cards.map((c) => (
        <li key={c.title} className="flex gap-3">
          <GameIcon name={c.icon} />
          <div className="min-w-0 space-y-0.5">
            <h3 className="font-medium">{c.title}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">{c.body}</p>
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
    <section className="space-y-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <h2 className="text-xl font-semibold tracking-tight">Questions</h2>
      <div className="divide-y divide-border border-y border-border">
        {items.map((f) => (
          <details key={f.q} className="group">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-2 [&::-webkit-details-marker]:hidden">
              <h3 className="font-medium">{f.q}</h3>
              <ChevronRight
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
              />
            </summary>
            <p className="max-w-measure pb-4 leading-relaxed text-muted-foreground">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function RelatedLinks({ links }: { links: readonly { href: string; label: string }[] }) {
  return (
    <nav aria-label="Related pages" className="flex flex-wrap gap-x-6 border-t border-border pt-6">
      {links.map(({ href, label }) => (
        <Link key={href} href={href} className="link inline-flex min-h-11 items-center">
          {label}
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
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}
