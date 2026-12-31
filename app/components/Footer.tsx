"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { CROSS_PROMO_LINKS } from "@/lib/cross-promo";
import { GAME_PAGES } from "@/lib/games";
import { patreonUrl } from "@/lib/supporter-config";
import DiscordCta, { captureCrossPromoClick } from "./DiscordCta";

const LINK =
  "inline-flex min-h-11 items-center gap-2 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline";

const SITE_LINKS = [
  ...GAME_PAGES,
  { href: "/guides", label: "Guides" },
  ...(patreonUrl() ? [{ href: "/support", label: "Support ParseForge" }] : []),
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

/** A client component because PostHog only captures clicks in the browser. */
export default function Footer() {
  return (
    <footer className="relative mt-16 overflow-hidden border-t border-border">
      <div aria-hidden className="forge-glow absolute inset-x-0 bottom-0 h-40 lg:h-56" />
      <div className="relative mx-auto max-w-7xl space-y-8 px-4 pt-8 sm:px-6 lg:space-y-10 lg:px-8 lg:pt-12">
        <div className="flex flex-wrap justify-between gap-x-10 text-sm">
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6">
            {SITE_LINKS.map(({ href, label }) => (
              <Link key={href} href={href} className={LINK}>
                {label}
              </Link>
            ))}
          </nav>
          <div className="flex flex-wrap gap-x-6">
            {CROSS_PROMO_LINKS.map((link) =>
              link.destination === "discord" ? (
                <DiscordCta key={link.destination} placement="footer" className={LINK} />
              ) : (
                <a
                  key={link.destination}
                  href={link.href}
                  target="_blank"
                  rel={link.rel}
                  onClick={() => captureCrossPromoClick(link.destination, "footer")}
                  className={LINK}
                >
                  <ExternalLink aria-hidden className="size-4" />
                  {link.label}
                </a>
              ),
            )}
          </div>
        </div>
        <div aria-hidden className="wordmark" />
      </div>
    </footer>
  );
}
