import { Children, isValidElement, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { GUIDES, guidePath } from "@/lib/guides";
import GameSlot from "./GameSlot";
import GuideFooter from "./GuideFooter";
import PosterHeading from "./PosterHeading";

const ORIGIN = "https://parseforge.gg";

interface GuideSectionProps {
  title: string;
  /** The game icon that stands for it, by its name on Wowhead. */
  icon: string;
  /** Which versions of the game it is for, if not all of them. */
  note?: string;
  className?: string;
  children: ReactNode;
}

/** "Step 4: Read your DPS" and "4. Follow your rotation" both carry their number. */
function readTitle(title: string): { id: string; label: string; step?: number } {
  const numbered = title.match(/^(?:Step )?(\d+)[:.] (.+)$/);
  if (numbered) return { id: `step-${numbered[1]}`, label: numbered[2], step: Number(numbered[1]) };
  const id = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return { id, label: title };
}

/**
 * What every guide shares: the way back, the title, its sections as an action
 * bar, related guides and a link field at the end. The bar is read from the
 * `GuideSection`s passed in, so it can't list a step the guide doesn't have.
 */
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

  const sections = Children.toArray(children).flatMap((child) =>
    isValidElement<GuideSectionProps>(child) && child.type === GuideSection
      ? [{ ...readTitle(child.props.title), icon: child.props.icon }]
      : [],
  );
  // Without numbers, a row of icons on a phone says nothing.
  const numbered = sections.some((s) => s.step !== undefined);

  return (
    <main className="mx-auto max-w-[36rem] py-10 sm:py-14 lg:max-w-[54rem]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article>
        <header className="space-y-5 pb-10 lg:pb-16">
          <Link
            href="/guides"
            className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft aria-hidden className="size-4" />
            All guides
          </Link>
          <GameSlot icon={guide.icon} size="lg" className="block" />
          <PosterHeading as="h1">{guide.title}</PosterHeading>
          <p className="max-w-[36rem] text-lg leading-relaxed text-muted-foreground">{intro}</p>
        </header>

        <div className="gap-x-12 lg:grid lg:grid-cols-[15rem_minmax(0,36rem)]">
          <nav aria-label="On this page" className={numbered ? "mb-10 lg:mb-0" : "hidden lg:block"}>
            <ol className="flex gap-1.5 lg:sticky lg:top-24 lg:flex-col lg:gap-1">
              {sections.map(({ id, label, step, icon }) => (
                <li key={id} className="min-w-0 flex-1">
                  <a
                    href={`#${id}`}
                    className="flex items-center gap-3 rounded-md text-sm leading-tight text-muted-foreground hover:text-foreground lg:min-h-12"
                  >
                    <GameSlot icon={icon} size="bar" hotkey={step} className="lg:w-10" />
                    <span className="sr-only lg:not-sr-only">{label}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="space-y-12">
            {children}

            <section className="space-y-4 border-t border-border pt-8">
              <h2 className="text-heading">Read next</h2>
              <ul className="space-y-3">
                {GUIDES.filter((g) => related.includes(g.slug)).map((g) => (
                  <li key={g.slug}>
                    <Link
                      href={guidePath(g)}
                      className="flex w-fit items-center gap-3 font-medium underline-offset-4 hover:underline"
                    >
                      <GameSlot icon={g.icon} />
                      {g.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            <GuideFooter />
          </div>
        </div>
      </article>
    </main>
  );
}

export function GuideSection({ title, icon, note, className = "", children }: GuideSectionProps) {
  return (
    <section
      id={readTitle(title).id}
      className={`scroll-mt-24 space-y-4 leading-relaxed text-muted-foreground ${className}`}
    >
      <div className="flex items-center gap-3.5">
        <GameSlot icon={icon} />
        <h2 className="text-xl leading-tight font-semibold tracking-tight text-balance text-foreground">
          {title}
          {note && <span className="ml-3 text-sm font-normal tracking-normal text-muted-foreground">{note}</span>}
        </h2>
      </div>
      {children}
    </section>
  );
}
