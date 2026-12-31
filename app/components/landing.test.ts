import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// next/font only exists once Next's compiler has rewritten it.
vi.mock("@/app/fonts", () => ({ displayFont: { variable: "font-var" } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({}), usePathname: () => "/" }));
// Asks Warcraft Logs for other people's reports.
vi.mock("./FeaturedReports", () => ({ default: () => null }));

import Home from "@/app/page";
import TbcAuditPage from "@/app/tbc-audit/page";
import WowForeverPage from "@/app/wow-forever/page";
import { CLASS_COLORS } from "@/lib/constants";
import { FOREVER_RAIDS } from "@/lib/game-versions";
import { spacedName } from "@/lib/utils";

const pages = {
  "/tbc-audit": renderToStaticMarkup(createElement(TbcAuditPage)),
  "/wow-forever": renderToStaticMarkup(createElement(WowForeverPage)),
};

const home = renderToStaticMarkup(createElement(Home));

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

describe("home", () => {
  it("stays within its 120 words, outside its lists and the two raiders waiting their turn", () => {
    const visible = home
      .replace(/<script[\s\S]*?<\/script>/g, " ")
      .replace(/<(\w+)[^>]*class="sr-only[^>]*>[\s\S]*?<\/\1>/g, " ")
      .replace(/<ul\b[\s\S]*?<\/ul>/g, " ");
    const [shown] = visible.split(/<div class="[^"]*\binvisible\b/);
    const afterStage = visible.slice(visible.indexOf("How did I do?"));
    const words = (html: string) => (text(html).match(/\S*[A-Za-z]\S*/g) ?? []).length;
    expect(words(shown)).toBeGreaterThan(40);
    expect(words(shown) + words(afterStage)).toBeLessThanOrEqual(120);
  });

  it("keeps its headings", () => {
    expect(headings(home).filter((h) => !h.startsWith("h3"))).toEqual([
      "h1 Paste a log & fix your parse.",
      "h2 A real pull on The Lurker Below",
      "h2 How did I do?",
      "h2 Who do I talk to?",
      "h2 Who was missing what?",
      "h2 Guides",
      "h2 Bug? Idea? Tell us.",
    ]);
  });

  it("links to every game's page without JavaScript", () => {
    for (const path of ["/wow-forever", "/tbc-audit", "/guides/how-to-analyze-wow-classic-logs"]) {
      expect(home).toContain(`href="${path}"`);
    }
  });
});

describe("class names", () => {
  const classes = Object.keys(CLASS_COLORS).map((name) => spacedName(name).toLowerCase());
  const lowercase = new RegExp(`\\b(${classes.join("|")})s?\\b`);

  it.each(Object.entries({ "/": home, ...pages }))("%s writes them with a capital, as the game does", (_, html) => {
    expect(text(html.replace(/<script[\s\S]*?<\/script>/g, " "))).not.toMatch(lowercase);
  });
});
