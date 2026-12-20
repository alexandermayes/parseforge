import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// next/font only exists once Next's compiler has rewritten it.
vi.mock("@/app/fonts", () => ({ displayFont: { variable: "font-var" } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({}), usePathname: () => "/" }));

import TbcAuditPage from "@/app/tbc-audit/page";
import WowForeverPage from "@/app/wow-forever/page";
import { FOREVER_RAIDS } from "@/lib/game-versions";

const pages = {
  "/tbc-audit": renderToStaticMarkup(createElement(TbcAuditPage)),
  "/wow-forever": renderToStaticMarkup(createElement(WowForeverPage)),
};

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

const headings = (html: string) =>
  [...html.matchAll(/<(h[1-6])\b[^>]*>(.*?)<\/\1>/g)].map(([, tag, inner]) => `${tag} ${text(inner)}`);

/** What a visitor sees before the questions, without the boss list: that is data, not copy. */
function wordsOnShow(html: string) {
  const [above] = html.split(/<h2[^>]*>Questions</);
  const visible = above
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<(\w+)[^>]*class="sr-only[^>]*>[\s\S]*?<\/\1>/g, " ");
  const bosses = new Set(FOREVER_RAIDS.flatMap((raid) => raid.bosses.map((boss) => boss.name)));
  const listed = [...visible.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)]
    .map(([, inner]) => text(inner).replace(/^\d+ /, ""))
    .filter((name) => bosses.has(name))
    .flatMap((name) => name.split(" "));
  return (text(visible).match(/\S*[A-Za-z]\S*/g) ?? []).length - listed.length;
}

describe("landing pages", () => {
  it.each(Object.entries(pages))("%s stays within its 180 words above the questions", (_, html) => {
    const words = wordsOnShow(html);
    expect(words).toBeGreaterThan(100);
    expect(words).toBeLessThanOrEqual(180);
  });

  // Search knows these pages by their headings, so the words and order are fixed.
  it("keeps the TBC audit's headings", () => {
    expect(headings(pages["/tbc-audit"]).slice(0, 9)).toEqual([
      "h1 WoW TBC Raid Audit",
      "h2 How to audit your TBC raid",
      "h2 Gear checks",
      "h2 Consumable, buff & talent checks",
      "h3 Flasks & elixirs",
      "h3 Food buffs & scrolls",
      "h3 Raid buffs",
      "h3 Talent builds",
      "h2 Questions",
    ]);
  });

  it("keeps WoW Forever's headings", () => {
    expect(headings(pages["/wow-forever"]).slice(0, 12)).toEqual([
      "h1 WoW Forever Log Analyzer",
      "h2 How it works",
      "h2 Gear checks",
      "h2 Consumables, buffs & talents",
      "h3 Flasks & elixirs",
      "h3 Food & scrolls",
      "h3 Raid buffs",
      "h3 Talents",
      "h2 Raids and bosses",
      "h3 Onyxia's Lair",
      "h3 Hyjal Summit",
      "h3 The Barrow Deeps",
    ]);
  });

  it("has an icon for every raid", () => {
    expect(pages["/wow-forever"]).not.toContain("large/undefined.jpg");
  });
});
