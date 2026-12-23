import { describe, expect, it } from "vitest";
import { guildPath, makeGuildRef, parseGuildInput, readGuildParams, realmLabel, realmSlug } from "./guild-links";

describe("realmSlug", () => {
  it("writes a realm the way Warcraft Logs links it", () => {
    expect(realmSlug("Old Blanchy")).toBe("old-blanchy");
    expect(realmSlug("Kel'Thuzad")).toBe("kelthuzad");
    expect(realmSlug("  Dreamscythe ")).toBe("dreamscythe");
    expect(realmSlug("Zandalar Tribe")).toBe("zandalar-tribe");
    expect(realmSlug("Lakeshire")).toBe("lakeshire");
    expect(realmSlug("Everlook")).toBe("everlook");
  });

  it("drops accents and leaves a slug unchanged", () => {
    expect(realmSlug("Ragnaros’")).toBe("ragnaros");
    expect(realmSlug("Thekal")).toBe("thekal");
    expect(realmSlug("old-blanchy")).toBe("old-blanchy");
  });
});

describe("makeGuildRef", () => {
  it("takes a typed realm and region", () => {
    expect(makeGuildRef("US", "Old Blanchy", "  Big   Yikes ")).toEqual({
      region: "us",
      server: "old-blanchy",
      name: "Big Yikes",
    });
  });

  it("turns down what can't be a guild", () => {
    expect(makeGuildRef("na", "Dreamscythe", "Sage")).toBeNull();
    expect(makeGuildRef("us", "", "Sage")).toBeNull();
    expect(makeGuildRef("us", "Dreamscythe", "")).toBeNull();
    expect(makeGuildRef("us", "Dreamscythe", "<script>")).toBeNull();
    expect(makeGuildRef("us", "Dreamscythe", "x".repeat(49))).toBeNull();
    expect(makeGuildRef(undefined, "Dreamscythe", "Sage")).toBeNull();
  });
});

describe("guildPath and readGuildParams", () => {
  it("round-trip a name with spaces and accents", () => {
    const ref = { region: "eu", server: "mirage-raceway", name: "Les Pâtissiers" } as const;
    const [, , region, server, name] = guildPath(ref).split("/");
    expect(readGuildParams({ region, server, name })).toEqual(ref);
  });

  it("marks a Forever guild, and only a Forever guild", () => {
    const ref = { region: "us", server: "dreamscythe", name: "Sage" } as const;
    expect(guildPath(ref)).toBe("/guild/us/dreamscythe/Sage");
    expect(guildPath(ref, "classic")).toBe("/guild/us/dreamscythe/Sage");
    expect(guildPath(ref, "forever")).toBe("/guild/us/dreamscythe/Sage?site=forever");
  });

  it("turns down params that don't decode", () => {
    expect(readGuildParams({ region: "us", server: "dreamscythe", name: "%E0%A4%A" })).toBeNull();
  });
});

describe("parseGuildInput", () => {
  it("reads a plain name, even one shaped like a report code", () => {
    expect(parseGuildInput(" Sage ")).toEqual({ kind: "name", name: "Sage" });
    expect(parseGuildInput("Sagebrushwind")).toEqual({ kind: "name", name: "Sagebrushwind" });
  });

  it("reads a guild page by realm and name, with its site", () => {
    expect(parseGuildInput("https://classic.warcraftlogs.com/guild/us/dreamscythe/sage")).toEqual({
      kind: "guild",
      ref: { region: "us", server: "dreamscythe", name: "sage" },
      site: "classic",
    });
    expect(parseGuildInput("forever.warcraftlogs.com/guild/eu/some-realm/Big%20Yikes?zone=1")).toEqual({
      kind: "guild",
      ref: { region: "eu", server: "some-realm", name: "Big Yikes" },
      site: "forever",
    });
    expect(parseGuildInput("https://fresh.warcraftlogs.com/guild/us/dreamscythe/sage")).toMatchObject({
      site: "classic",
    });
    expect(parseGuildInput("https://www.warcraftlogs.com/guild/us/dreamscythe/sage")).toMatchObject({ site: null });
  });

  it("reads a guild page by id", () => {
    expect(parseGuildInput("https://classic.warcraftlogs.com/guild/id/816114")).toEqual({
      kind: "guild-id",
      id: 816114,
      site: "classic",
    });
    expect(parseGuildInput("classic.warcraftlogs.com/guild/reports-list/816114#page=2")).toMatchObject({
      kind: "guild-id",
      id: 816114,
    });
  });

  it("reads a report link, in a sentence too", () => {
    expect(parseGuildInput("gg https://classic.warcraftlogs.com/reports/bPf2HzGKDNjqv4xd#fight=3")).toEqual({
      kind: "report",
      code: "bPf2HzGKDNjqv4xd",
    });
    expect(parseGuildInput("/reports/bPf2HzGKDNjqv4xd")).toEqual({ kind: "report", code: "bPf2HzGKDNjqv4xd" });
  });

  it("knows a link it can't use", () => {
    expect(parseGuildInput("https://classic.warcraftlogs.com/character/us/dreamscythe/someone")).toEqual({
      kind: "other-link",
    });
  });
});

describe("realmLabel", () => {
  it("writes a slug the way the realm list does, until Warcraft Logs says otherwise", () => {
    expect(realmLabel("dreamscythe")).toBe("Dreamscythe");
    expect(realmLabel("old-blanchy")).toBe("Old Blanchy");
  });

  it("keeps the capitals in a realm named for its rules, as WoW Forever names them", () => {
    expect(realmLabel("pvp")).toBe("PvP");
    expect(realmLabel("pve")).toBe("PvE");
    expect(realmLabel("rp-pvp")).toBe("RP PvP");
  });
});
