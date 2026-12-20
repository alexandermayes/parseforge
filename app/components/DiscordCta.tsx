"use client";

import type { ComponentProps } from "react";
import posthog from "posthog-js";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { normalizeRoute } from "@/lib/ads";
import { getConsentGatePath } from "@/lib/consent";
import {
  DISCORD_INVITE_REL,
  buildDiscordInviteUrl,
  type CrossPromoDestination,
  type CrossPromoPlacement,
} from "@/lib/cross-promo";
import { cn } from "@/lib/utils";

/**
 * One event for every link that leaves for the Discord or LootList+. `route`
 * goes through `normalizeRoute`, so a report code never reaches PostHog.
 */
export function captureCrossPromoClick(
  destination: CrossPromoDestination,
  placement: CrossPromoPlacement,
) {
  posthog.capture("cross_promo_click", {
    destination,
    placement,
    route: normalizeRoute(window.location.pathname),
    consent_gate_path: getConsentGatePath(),
  });
}

/**
 * The invite link itself: a real anchor that opens Discord in a new tab and
 * counts the click. Takes whatever else an anchor takes, so a menu item or a
 * `Button` can wrap it with `asChild`.
 */
export function DiscordLink({
  placement,
  onClick,
  ...props
}: { placement: CrossPromoPlacement } & Omit<ComponentProps<"a">, "href" | "target" | "rel">) {
  return (
    <a
      {...props}
      href={buildDiscordInviteUrl(placement)}
      target="_blank"
      rel={DISCORD_INVITE_REL}
      onClick={(event) => {
        captureCrossPromoClick("discord", placement);
        onClick?.(event);
      }}
    />
  );
}

// A sentence link is as tall as a button, so a thumb can hit it.
const IN_TEXT = "link inline-flex min-h-11 items-center";
const LINE = "text-sm text-muted-foreground";

/**
 * The way to the ParseForge Discord, worded for where it sits. Every one is
 * the same invite and the same `cross_promo_click` event; only `placement`
 * differs.
 */
export default function DiscordCta({
  placement,
  className,
}: {
  placement: CrossPromoPlacement;
  className?: string;
}) {
  switch (placement) {
    case "nav":
      return (
        // The word would wrap the other links at tablet widths, so it waits for room.
        <DiscordLink placement={placement} title="Discord" className={className}>
          <MessageCircle aria-hidden className="size-4" />
          <span className="sr-only lg:not-sr-only">Discord</span>
        </DiscordLink>
      );
    case "footer":
      return (
        <DiscordLink placement={placement} className={className}>
          <MessageCircle aria-hidden className="size-4" />
          Join the Discord
        </DiscordLink>
      );
    case "home":
      return (
        <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-3", className)}>
          <p className="text-muted-foreground">Found a bug or have an idea?</p>
          <Button asChild variant="outline" className="h-11 sm:h-10">
            <DiscordLink placement={placement}>
              <MessageCircle aria-hidden />
              Tell us in Discord
            </DiscordLink>
          </Button>
        </div>
      );
    case "report":
      return (
        <p className={cn(LINE, className)}>
          Looks wrong?{" "}
          <DiscordLink placement={placement} className={IN_TEXT}>
            Tell us in Discord
          </DiscordLink>
          .
        </p>
      );
    case "error":
      return (
        <p className={cn(LINE, className)}>
          Still stuck?{" "}
          <DiscordLink placement={placement} className={IN_TEXT}>
            Ask in Discord
          </DiscordLink>
          .
        </p>
      );
  }
}
