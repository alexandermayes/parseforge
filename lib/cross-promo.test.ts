import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import {
  CROSS_PROMO_LINKS,
  CROSS_PROMO_PLACEMENTS,
  DISCORD_INVITE_REL,
  PARSEFORGE_DISCORD_INVITE_URL,
  PARSEFORGE_INBOUND_URL_FOR_LOOTLISTPLUS,
  buildCrossPromoUrl,
  buildDiscordInviteUrl,
} from "./cross-promo";

// Repo root: this file lives at lib/cross-promo.test.ts, so ".." is the root.
const repoRoot = fileURLToPath(new URL("..", import.meta.url));

describe("CROSS_PROMO_LINKS", () => {
  it("has exactly two entries, discord then lootlistplus", () => {
    expect(CROSS_PROMO_LINKS.length).toBe(2);
    expect(CROSS_PROMO_LINKS[0].destination).toBe("discord");
    expect(CROSS_PROMO_LINKS[1].destination).toBe("lootlistplus");
  });

  it("the discord entry's href is the invite as linked from the footer", () => {
    const discord = CROSS_PROMO_LINKS[0];
    expect(discord.href).toBe(buildDiscordInviteUrl("footer"));
    expect(discord.href.startsWith(`${PARSEFORGE_DISCORD_INVITE_URL}?`)).toBe(true);
    expect(discord.rel).toBe(DISCORD_INVITE_REL);
  });

  it("the lootlistplus entry's href carries the three UTM params and the production origin", () => {
    const lootlistplus = CROSS_PROMO_LINKS[1];
    expect(lootlistplus.href).toContain("utm_source=parseforge");
    expect(lootlistplus.href).toContain("utm_medium=footer");
    expect(lootlistplus.href).toContain("utm_campaign=cross_promo");
    expect(new URL(lootlistplus.href).origin).toBe("https://www.lootlistplus.com");
  });

  it("every entry's rel contains both noopener and noreferrer", () => {
    for (const link of CROSS_PROMO_LINKS) {
      expect(link.rel).toContain("noopener");
      expect(link.rel).toContain("noreferrer");
    }
  });

  it("the discord entry's rel additionally contains nofollow; the lootlistplus entry's rel does not", () => {
    const [discord, lootlistplus] = CROSS_PROMO_LINKS;
    expect(discord.rel).toContain("nofollow");
    expect(lootlistplus.rel).not.toContain("nofollow");
  });

  it("the labels are exactly the copy-contract strings", () => {
    const [discord, lootlistplus] = CROSS_PROMO_LINKS;
    expect(discord.label).toBe("Join the Discord");
    expect(lootlistplus.label).toBe("Also by us — LootList+");
  });
});

describe("PARSEFORGE_DISCORD_INVITE_URL", () => {
  it("is a bare discord.gg invite with no query string", () => {
    expect(PARSEFORGE_DISCORD_INVITE_URL).toMatch(/^https:\/\/discord\.gg\/[A-Za-z0-9-]+$/);
  });
});

describe("buildDiscordInviteUrl", () => {
  it("covers exactly the five placements", () => {
    expect([...CROSS_PROMO_PLACEMENTS]).toEqual(["nav", "home", "report", "error", "footer"]);
  });

  it.each(CROSS_PROMO_PLACEMENTS)("links the same invite from %s, with the placement as the medium", (placement) => {
    const href = buildDiscordInviteUrl(placement);
    expect(href).toBe(
      `${PARSEFORGE_DISCORD_INVITE_URL}?utm_source=parseforge&utm_medium=${placement}&utm_campaign=cross_promo`,
    );
    const url = new URL(href);
    expect(url.origin + url.pathname).toBe(PARSEFORGE_DISCORD_INVITE_URL);
  });

  it("gives every placement its own URL", () => {
    const hrefs = CROSS_PROMO_PLACEMENTS.map(buildDiscordInviteUrl);
    expect(new Set(hrefs).size).toBe(CROSS_PROMO_PLACEMENTS.length);
  });

  it("every Discord link's rel has noopener, noreferrer and nofollow", () => {
    expect(DISCORD_INVITE_REL.split(" ").sort()).toEqual(["nofollow", "noopener", "noreferrer"]);
  });
});

describe("PARSEFORGE_INBOUND_URL_FOR_LOOTLISTPLUS", () => {
  it("carries the three UTM params and the parseforge.gg origin", () => {
    expect(PARSEFORGE_INBOUND_URL_FOR_LOOTLISTPLUS).toContain("utm_source=lootlistplus");
    expect(PARSEFORGE_INBOUND_URL_FOR_LOOTLISTPLUS).toContain("utm_medium=footer");
    expect(PARSEFORGE_INBOUND_URL_FOR_LOOTLISTPLUS).toContain("utm_campaign=cross_promo");
    expect(new URL(PARSEFORGE_INBOUND_URL_FOR_LOOTLISTPLUS).origin).toBe("https://parseforge.gg");
  });
});

describe("the two cross-promo directions never share a utm_source", () => {
  it("lootlistplus-bound and parseforge-bound utm_source values differ", () => {
    const lootlistplusBound = new URL(CROSS_PROMO_LINKS[1].href).searchParams.get("utm_source");
    const parseforgeBound = new URL(PARSEFORGE_INBOUND_URL_FOR_LOOTLISTPLUS).searchParams.get(
      "utm_source",
    );
    expect(lootlistplusBound).not.toBe(parseforgeBound);
  });
});

describe("docs/DISCORD.md invite drift", () => {
  it("docs/DISCORD.md and lib/cross-promo.ts disagree about the invite if this fails", () => {
    const text = readFileSync(join(repoRoot, "docs/DISCORD.md"), "utf8");

    const heading = "## Invite link";
    const headingIndex = text.indexOf(heading);
    expect(headingIndex).toBeGreaterThan(-1);

    const afterHeading = text.slice(headingIndex + heading.length);
    const nextHeadingOffset = afterHeading.search(/\n## /);
    const section =
      nextHeadingOffset === -1 ? afterHeading : afterHeading.slice(0, nextHeadingOffset);

    const match = section.match(/https:\/\/discord\.gg\/[A-Za-z0-9-]+/);
    expect(match).not.toBeNull();
    expect(match![0]).toBe(PARSEFORGE_DISCORD_INVITE_URL);
  });
});

describe("the invite is written down once", () => {
  // Every link to the Discord goes through buildDiscordInviteUrl, so a new
  // invite is one edit. A second copy in a component would keep the old one.
  const SOURCE_DIRS = ["app", "components", "lib"];
  const OWNERS = new Set(["lib/cross-promo.ts", "lib/cross-promo.test.ts"]);

  function sourceFiles(dir: string): string[] {
    return readdirSync(join(repoRoot, dir), { withFileTypes: true }).flatMap((entry) => {
      const path = `${dir}/${entry.name}`;
      if (entry.isDirectory()) return sourceFiles(path);
      return /\.(ts|tsx|mjs|css)$/.test(entry.name) ? [path] : [];
    });
  }

  it("no source file outside lib/cross-promo.ts holds a discord.gg invite to this server", () => {
    const code = PARSEFORGE_DISCORD_INVITE_URL.split("/").pop()!;
    const offenders = SOURCE_DIRS.flatMap(sourceFiles)
      .filter((path) => !OWNERS.has(path))
      .filter((path) => readFileSync(join(repoRoot, path), "utf8").includes(code));
    expect(offenders).toEqual([]);
  });
});

describe("buildCrossPromoUrl", () => {
  it("appends the three UTM parameters in a stable order and preserves an existing path", () => {
    expect(buildCrossPromoUrl("https://example.com/foo", "parseforge", "footer")).toBe(
      "https://example.com/foo?utm_source=parseforge&utm_medium=footer&utm_campaign=cross_promo",
    );
  });

  it.each(CROSS_PROMO_PLACEMENTS)("uses the %s placement as the medium", (placement) => {
    const url = new URL(buildCrossPromoUrl("https://example.com/foo", "parseforge", placement));
    expect(url.searchParams.get("utm_medium")).toBe(placement);
  });

  it("appends rather than replaces when the base already has a query string, and never emits a doubled ?", () => {
    const result = buildCrossPromoUrl("https://example.com/foo?ref=abc", "parseforge", "footer");
    expect(result).toBe(
      "https://example.com/foo?ref=abc&utm_source=parseforge&utm_medium=footer&utm_campaign=cross_promo",
    );
    expect((result.match(/\?/g) ?? []).length).toBe(1);
  });
});
