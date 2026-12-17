import type { LucideIcon } from "lucide-react";

// The building blocks the game pages (/wow-forever, /tbc-audit) share.

export interface GearCheck {
  label: string;
  severity: "CRITICAL" | "WARNING" | "NOTE";
  detail: string;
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
        <li key={c.label} className="space-y-1 py-4">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <span className="font-medium">{c.label}</span>
            <span className={`text-sm font-medium ${SEVERITY[c.severity].text}`}>{SEVERITY[c.severity].label}</span>
          </div>
          <p className="max-w-measure leading-relaxed text-muted-foreground">{c.detail}</p>
        </li>
      ))}
    </ul>
  );
}

export interface CheckCard {
  icon: LucideIcon;
  title: string;
  body: string;
}

export function CheckCards({ cards }: { cards: readonly CheckCard[] }) {
  return (
    <ul className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
      {cards.map((c) => (
        <li key={c.title} className="space-y-1.5">
          <h3 className="flex items-center gap-2 font-medium">
            <c.icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            {c.title}
          </h3>
          <p className="leading-relaxed text-muted-foreground">{c.body}</p>
        </li>
      ))}
    </ul>
  );
}

export interface FaqItem {
  q: string;
  a: string;
}

/** Visible questions plus the FAQPage structured data that describes them. */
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
    <section className="space-y-5">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <h2 className="text-xl font-semibold tracking-tight">
        Frequently asked questions
      </h2>
      <div className="space-y-6">
        {items.map((f) => (
          <div key={f.q} className="space-y-1.5">
            <h3 className="font-medium">{f.q}</h3>
            <p className="max-w-measure leading-relaxed text-muted-foreground">{f.a}</p>
          </div>
        ))}
      </div>
    </section>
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
