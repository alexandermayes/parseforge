import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import {
  CROSS_PROMO_LINKS,
  PARSEFORGE_DISCORD_INVITE_URL,
  PARSEFORGE_INBOUND_URL_FOR_LOOTLISTPLUS,
  buildCrossPromoUrl,
} from "./cross-promo";

describe("CROSS_PROMO_LINKS", () => {
  it("has exactly two entries, discord then lootlistplus", () => {
    expect(CROSS_PROMO_LINKS.length).toBe(2);
    expect(CROSS_PROMO_LINKS[0].destination).toBe("discord");
    expect(CROSS_PROMO_LINKS[1].destination).toBe("lootlistplus");
  });

  it("the discord entry's href equals the invite constant, starts with the Discord host, and carries no query string", () => {
    const discord = CROSS_PROMO_LINKS[0];
    expect(discord.href).toBe(PARSEFORGE_DISCORD_INVITE_URL);
    expect(discord.href.startsWith("https://discord.gg/")).toBe(true);
    expect(discord.href).not.toContain("?");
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
    // Repo root: this file lives at lib/cross-promo.test.ts, so ".." is the root.
    const repoRoot = fileURLToPath(new URL("..", import.meta.url));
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

describe("buildCrossPromoUrl", () => {
  it("appends the three UTM parameters in a stable order and preserves an existing path", () => {
    expect(buildCrossPromoUrl("https://example.com/foo", "parseforge")).toBe(
      "https://example.com/foo?utm_source=parseforge&utm_medium=footer&utm_campaign=cross_promo",
    );
  });

  it("appends rather than replaces when the base already has a query string, and never emits a doubled ?", () => {
    const result = buildCrossPromoUrl("https://example.com/foo?ref=abc", "parseforge");
    expect(result).toBe(
      "https://example.com/foo?ref=abc&utm_source=parseforge&utm_medium=footer&utm_campaign=cross_promo",
    );
    expect((result.match(/\?/g) ?? []).length).toBe(1);
  });
});
