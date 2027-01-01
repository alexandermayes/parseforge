import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement, type MouseEvent, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  CROSS_PROMO_LINKS,
  CROSS_PROMO_PLACEMENTS,
  DISCORD_INVITE_REL,
  buildDiscordInviteUrl,
} from "@/lib/cross-promo";

const capture = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ default: { capture } }));

import DiscordCta, { DiscordLink, captureCrossPromoClick } from "./DiscordCta";

const REPORT_PATH = "/analyze/ZjKgNYxVcAqR8pGJ";

beforeEach(() => {
  capture.mockClear();
  vi.stubGlobal("window", { location: { pathname: REPORT_PATH } });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DiscordCta", () => {
  it.each(CROSS_PROMO_PLACEMENTS)("%s is one real link to the invite, opened in a new tab", (placement) => {
    const html = renderToStaticMarkup(createElement(DiscordCta, { placement }));
    const anchors = html.match(/<a\b[^>]*>/g) ?? [];
    expect(anchors).toHaveLength(1);

    const [anchor] = anchors;
    expect(anchor).toContain(`href="${buildDiscordInviteUrl(placement).replaceAll("&", "&amp;")}"`);
    expect(anchor).toContain('target="_blank"');
    expect(anchor).toContain(`rel="${DISCORD_INVITE_REL}"`);
  });

  it.each(CROSS_PROMO_PLACEMENTS)("%s names Discord in the link itself", (placement) => {
    const html = renderToStaticMarkup(createElement(DiscordCta, { placement }));
    const linkText = html
      .replace(/^[\s\S]*<a\b[^>]*>/, "")
      .replace(/<\/a>[\s\S]*$/, "")
      .replace(/<[^>]+>/g, "");
    expect(linkText).toContain("Discord");
  });

  it("the footer link keeps the label the footer's link list gives it", () => {
    const html = renderToStaticMarkup(createElement(DiscordCta, { placement: "footer" }));
    expect(html).toContain(`${CROSS_PROMO_LINKS[0].label}</a>`);
  });

  it.each(["home", "report", "error"] as const)("%s says one short sentence", (placement) => {
    const html = renderToStaticMarkup(createElement(DiscordCta, { placement }));
    const text = html
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    expect(text.length).toBeLessThanOrEqual(50);
  });
});

describe("captureCrossPromoClick", () => {
  it("sends the placement with the three properties the event already had", () => {
    captureCrossPromoClick("discord", "report");
    expect(capture).toHaveBeenCalledExactlyOnceWith("cross_promo_click", {
      destination: "discord",
      placement: "report",
      route: "/analyze/[reportCode]",
      consent_gate_path: null,
    });
  });

  it("never sends the report code", () => {
    captureCrossPromoClick("discord", "error");
    expect(JSON.stringify(capture.mock.calls)).not.toContain("ZjKgNYxVcAqR8pGJ");
  });
});

describe("DiscordLink", () => {
  it.each(CROSS_PROMO_PLACEMENTS)("a click from %s is counted once, then handed on", (placement) => {
    const onClick = vi.fn();
    // No hooks inside, so it can be called as a function to reach its handler.
    const anchor = DiscordLink({ placement, onClick }) as ReactElement<{
      onClick: (event: MouseEvent<HTMLAnchorElement>) => void;
    }>;
    const event = {} as MouseEvent<HTMLAnchorElement>;
    anchor.props.onClick(event);

    expect(capture).toHaveBeenCalledTimes(1);
    expect(capture.mock.calls[0][0]).toBe("cross_promo_click");
    expect(capture.mock.calls[0][1]).toMatchObject({ destination: "discord", placement });
    expect(onClick).toHaveBeenCalledExactlyOnceWith(event);
  });

  it("can't be pointed anywhere else", () => {
    const stray = { href: "https://example.com", target: "_self", rel: "" } as object;
    const html = renderToStaticMarkup(createElement(DiscordLink, { placement: "nav", ...stray }));
    expect(html).toContain('href="https://discord.gg/');
    expect(html).toContain('target="_blank"');
    expect(html).toContain(`rel="${DISCORD_INVITE_REL}"`);
  });
});
