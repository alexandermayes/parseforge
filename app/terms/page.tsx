import Link from "next/link";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  title: "Terms of Service",
  description:
    "The terms for using ParseForge, a free, informational raid-log analyzer for WoW Forever and WoW Classic that is not affiliated with Blizzard or Warcraft Logs.",
  path: "/terms",
});

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: "https://parseforge.gg",
    },
    {
      "@type": "ListItem",
      position: 2,
      name: "Terms of Service",
      item: "https://parseforge.gg/terms",
    },
  ],
};

export default function TermsOfServicePage() {
  return (
    <main className="mx-auto max-w-[36rem] py-10 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <article className="space-y-10">
        <header className="space-y-3">
          <h1 className="text-3xl font-semibold tracking-tight text-balance">
            Terms of Service
          </h1>
          <p className="text-sm text-muted-foreground">
            Last updated: 2026-09-06
          </p>
          <p className="text-muted-foreground text-lg">
            Short and plain-language, because ParseForge is a small free tool,
            not a business you&apos;re signing a contract with.
          </p>
        </header>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">The service</h2>
          <p className="text-muted-foreground">
            ParseForge is a free tool, operated by an individual, provided
            &quot;as is&quot; with no service-level commitment. It may
            change, break, or go away at any time without notice.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">
            Not affiliated with Blizzard or Warcraft Logs
          </h2>
          <p className="text-muted-foreground">
            ParseForge is not affiliated with, endorsed by, or sponsored by
            Blizzard Entertainment or Warcraft Logs (RPGLogs). World of
            Warcraft and related marks are trademarks of Blizzard
            Entertainment.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">Analysis is informational</h2>
          <p className="text-muted-foreground">
            The DPS/HPS comparisons, gear and consumable audits, and
            improvement suggestions ParseForge produces are informational
            only. We make no warranty that they are accurate, complete, or
            right for your character or situation. Use them at your own
            risk.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">Acceptable use</h2>
          <p className="text-muted-foreground">
            Don&apos;t scrape the site, run automated bulk queries against
            it, try to circumvent rate limits, or otherwise use it in a way
            that disrupts or abuses the service or the upstream Warcraft
            Logs API. Report data itself is Warcraft Logs&apos; public data
            and remains subject to Warcraft Logs&apos; own terms.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">Limitation of liability</h2>
          <p className="text-muted-foreground">
            To the maximum extent permitted by law, the operator is not
            liable for any damages arising out of your use of ParseForge.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">Governing law</h2>
          <p className="text-muted-foreground">
            These terms are governed by the laws of the State of California,
            USA.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">Changes to these terms</h2>
          <p className="text-muted-foreground">
            If these terms change, we&apos;ll post the update here with a new
            &quot;Last updated&quot; date at the top of the page.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">Contact</h2>
          <p className="text-muted-foreground">
            Questions about these terms? Email{" "}
            <a
              href="mailto:info@lootlistplus.com"
              className="link"
            >
              info@lootlistplus.com
            </a>
            .
          </p>
        </section>

        <section className="space-y-3 border-t border-border pt-8">
          <h2 className="text-heading">Related</h2>
          <p className="text-sm">
            <Link href="/privacy" className="link">
              Privacy Policy
            </Link>
          </p>
        </section>
      </article>
    </main>
  );
}
