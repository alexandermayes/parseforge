import type { LucideIcon } from "lucide-react";

// The building blocks the game pages (/wow-forever, /tbc-audit) share.

export interface GearCheck {
  label: string;
  severity: "CRITICAL" | "WARNING" | "NOTE";
  detail: string;
}

const SEVERITY_CLASS: Record<GearCheck["severity"], string> = {
  CRITICAL: "badge-bad",
  WARNING: "badge-warn",
  NOTE: "badge-info",
};

export function GearCheckList({ checks }: { checks: readonly GearCheck[] }) {
  return (
    <ul className="space-y-3">
      {checks.map((c) => (
        <li key={c.label} className="rounded-xl border border-white/[0.06] bg-surface-1 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-foreground">{c.label}</span>
            <span className={SEVERITY_CLASS[c.severity]}>{c.severity}</span>
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{c.detail}</p>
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
    <div className="grid gap-4 sm:grid-cols-2">
      {cards.map((c) => (
        <div key={c.title} className="rounded-xl border border-white/[0.06] bg-surface-1 p-5">
          <div className="flex items-start gap-3">
            <c.icon className="mt-0.5 h-5 w-5 shrink-0 text-gold-from" aria-hidden />
            <div className="space-y-1">
              <h3 className="font-semibold text-foreground">{c.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{c.body}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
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
      <h2 className="text-xl font-bold tracking-tight text-foreground">
        Frequently asked questions
      </h2>
      <div className="space-y-4">
        {items.map((f) => (
          <div key={f.q} className="space-y-1.5">
            <h3 className="font-semibold text-foreground">{f.q}</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">{f.a}</p>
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
