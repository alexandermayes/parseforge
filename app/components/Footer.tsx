"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { CROSS_PROMO_LINKS } from "@/lib/cross-promo";
import DiscordCta, { captureCrossPromoClick } from "./DiscordCta";

// The UI-SPEC describes this footer as having exactly one render state — no
// loading/empty/error/partial variant — but it is still a client component:
// OPS-01 requires these clicks to be PostHog-instrumented, and in this
// codebase that only happens inside a client boundary since there is no
// server-side capture path.

const CROSS_PROMO_LINK =
  "inline-flex items-center gap-2 min-h-11 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline";

const SITE_LINKS = [
  { href: "/wow-forever", label: "WoW Forever" },
  { href: "/tbc-audit", label: "TBC Audit" },
  { href: "/guides", label: "Guides" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

export default function Footer() {
  return (
    <footer className="mt-12 border-t border-border">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-2">
        <nav aria-label="Footer" className="flex flex-wrap items-center justify-center gap-x-5 text-sm">
          {SITE_LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="inline-flex items-center min-h-11 text-muted-foreground hover:text-foreground transition-interactive"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-center justify-center gap-x-5 text-sm">
          {CROSS_PROMO_LINKS.map((link) =>
            link.destination === "discord" ? (
              <DiscordCta key={link.destination} placement="footer" className={CROSS_PROMO_LINK} />
            ) : (
              <a
                key={link.destination}
                href={link.href}
                target="_blank"
                rel={link.rel}
                onClick={() => captureCrossPromoClick(link.destination, "footer")}
                className={CROSS_PROMO_LINK}
              >
                <ExternalLink className="w-4 h-4" aria-hidden />
                {link.label}
              </a>
            ),
          )}
        </div>
      </div>
    </footer>
  );
}
