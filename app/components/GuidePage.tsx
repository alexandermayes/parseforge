import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { GUIDES, guidePath } from "@/lib/guides";
import GuideFooter from "./GuideFooter";

const ORIGIN = "https://parseforge.gg";

/** What every guide shares: the way back, the title, related guides and a link field at the end. */
export default function GuidePage({
  slug,
  intro,
  related,
  children,
}: {
  slug: string;
  intro: string;
  /** Slugs of the guides to read next. */
  related: readonly string[];
  children: ReactNode;
}) {
  const guide = GUIDES.find((g) => g.slug === slug);
  if (!guide) throw new Error(`No guide called ${slug}`);
  const path = guidePath(guide);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: ORIGIN },
      { "@type": "ListItem", position: 2, name: "Guides", item: `${ORIGIN}/guides` },
      { "@type": "ListItem", position: 3, name: guide.title, item: `${ORIGIN}${path}` },
    ],
  };

  return (
    <main className="mx-auto max-w-[36rem] py-10 sm:py-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="space-y-9">
        <header className="space-y-3">
          <Link
            href="/guides"
            className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft aria-hidden className="size-4" />
            All guides
          </Link>
          <h1 className="text-3xl font-semibold tracking-tight text-balance">{guide.title}</h1>
          <p className="text-lg text-muted-foreground">{intro}</p>
        </header>

        {children}

        <section className="space-y-3 border-t border-border pt-8">
          <h2 className="text-heading">Read next</h2>
          <ul className="space-y-2">
            {GUIDES.filter((g) => related.includes(g.slug)).map((g) => (
              <li key={g.slug}>
                <Link href={guidePath(g)} className="link">
                  {g.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <GuideFooter />
      </article>
    </main>
  );
}

export function GuideSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 leading-relaxed text-muted-foreground">
      <h2 className="text-xl leading-tight font-semibold tracking-tight text-foreground">{title}</h2>
      {children}
    </section>
  );
}
