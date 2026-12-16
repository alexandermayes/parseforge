"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import posthog from "posthog-js";
import { MessageCircle, ExternalLink } from "lucide-react";
import { CROSS_PROMO_LINKS, type CrossPromoDestination } from "@/lib/cross-promo";
import { normalizeRoute } from "@/lib/ads";
import { getConsentGatePath } from "@/lib/consent";

// The UI-SPEC describes this footer as having exactly one render state — no
// loading/empty/error/partial variant — but it is still a client component:
// OPS-01 requires these clicks to be PostHog-instrumented, and in this
// codebase that only happens inside a client boundary since there is no
// server-side capture path.

const ICONS: Record<CrossPromoDestination, typeof MessageCircle> = {
  discord: MessageCircle,
  lootlistplus: ExternalLink,
};

const SITE_LINKS = [
  { href: "/wow-forever", label: "WoW Forever" },
  { href: "/tbc-audit", label: "TBC Audit" },
  { href: "/guides", label: "Guides" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

export default function Footer() {
  const pathname = usePathname();

  return (
    <footer className="border-t border-border mt-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-2">
        <nav aria-label="Footer" className="flex flex-wrap items-center justify-center gap-x-4 text-xs">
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
        <div className="flex flex-wrap items-center justify-center gap-4 text-xs">
          {CROSS_PROMO_LINKS.map((link) => {
            const Icon = ICONS[link.destination];
            return (
              <a
                key={link.destination}
                href={link.href}
                target="_blank"
                rel={link.rel}
                onClick={() =>
                  posthog.capture("cross_promo_click", {
                    destination: link.destination,
                    route: normalizeRoute(pathname ?? "/"),
                    consent_gate_path: getConsentGatePath(),
                  })
                }
                className="inline-flex items-center gap-2 min-h-11 text-gold-from hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring transition-interactive"
              >
                <Icon className="w-4 h-4" aria-hidden />
                {link.label}
              </a>
            );
          })}
        </div>
      </div>
    </footer>
  );
}
