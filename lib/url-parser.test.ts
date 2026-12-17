import { describe, it, expect } from "vitest";
import { invalidLinkReason, parseWCLUrl } from "./url-parser";

const CODE = "aBcD1234EfGh5678"; // 16 chars, valid

describe("parseWCLUrl", () => {
  it("parses a bare report code", () => {
    expect(parseWCLUrl(CODE)).toEqual({ code: CODE });
  });

  it("parses hash-style fight/source", () => {
    expect(
      parseWCLUrl(`https://classic.warcraftlogs.com/reports/${CODE}#fight=5&source=12`),
    ).toEqual({ code: CODE, fightId: 5, sourceId: 12 });
  });

  it("parses a WoW Forever report link", () => {
    expect(
      parseWCLUrl(`https://forever.warcraftlogs.com/reports/${CODE}?fight=15&type=damage-done&source=3`),
    ).toEqual({ code: CODE, fightId: 15, sourceId: 3 });
  });

  it("parses query-style fight/source", () => {
    expect(
      parseWCLUrl(`https://www.warcraftlogs.com/reports/${CODE}?fight=5&source=12`),
    ).toEqual({ code: CODE, fightId: 5, sourceId: 12 });
  });

  it("parses a URL with no params", () => {
    expect(parseWCLUrl(`https://www.warcraftlogs.com/reports/${CODE}`)).toEqual({ code: CODE });
  });

  it("parses a scheme-less URL", () => {
    expect(parseWCLUrl(`classic.warcraftlogs.com/reports/${CODE}`)).toEqual({ code: CODE });
  });

  it("says when a link asks for the last pull, and gives it no number", () => {
    const last = { code: CODE, lastFight: true };
    expect(parseWCLUrl(`https://classic.warcraftlogs.com/reports/${CODE}#fight=last`)).toEqual(last);
    expect(parseWCLUrl(`https://classic.warcraftlogs.com/reports/${CODE}?fight=last&source=3`)).toEqual({
      ...last,
      sourceId: 3,
    });
    expect(parseWCLUrl(`look: https://classic.warcraftlogs.com/reports/${CODE}#fight=last, gg`)).toEqual(last);
  });

  it("keeps the a: of an anonymous report, which is part of its code", () => {
    const code = `a:${CODE}`;
    expect(parseWCLUrl(code)).toEqual({ code });
    expect(parseWCLUrl(`https://www.warcraftlogs.com/reports/${code}`)).toEqual({ code });
    expect(parseWCLUrl(`classic.warcraftlogs.com/reports/${code}/#fight=5&source=12`)).toEqual({
      code,
      fightId: 5,
      sourceId: 12,
    });
    expect(parseWCLUrl(`https://fresh.warcraftlogs.com/reports/${code}?fight=last`)).toEqual({ code, lastFight: true });
    expect(parseWCLUrl(`our log https://classic.warcraftlogs.com/reports/${code}#fight=2 gg`)).toEqual({
      code,
      fightId: 2,
    });
  });

  it("takes no other prefix", () => {
    expect(parseWCLUrl(`b:${CODE}`)).toBeNull();
    expect(parseWCLUrl(`https://www.warcraftlogs.com/reports/b:${CODE}`)).toBeNull();
    expect(parseWCLUrl("https://www.warcraftlogs.com/reports/a:")).toBeNull();
  });

  it("extracts a report URL embedded in surrounding text", () => {
    expect(
      parseWCLUrl(`check this out https://classic.warcraftlogs.com/reports/${CODE}#fight=2&source=7 gg`),
    ).toEqual({ code: CODE, fightId: 2, sourceId: 7 });
  });

  it("returns null for junk / non-report input", () => {
    expect(parseWCLUrl("not a url")).toBeNull();
    expect(parseWCLUrl("")).toBeNull();
    expect(parseWCLUrl("short")).toBeNull();
    expect(parseWCLUrl("https://example.com/foo")).toBeNull();
  });
});

describe("invalidLinkReason", () => {
  it.each([
    ["https://classic.warcraftlogs.com/character/us/whitemane/samkin", "character_page"],
    ["https://www.warcraftlogs.com/character/id/12345678?zone=1047", "character_page"],
    ["warcraftlogs.com/character/eu/firemaw/samkin", "character_page"],
    ["my logs: https://fresh.warcraftlogs.com/character/us/dreamscythe/samkin#x gg", "character_page"],
    ["https://classic.warcraftlogs.com/guild/id/12345", "no_code"],
    ["https://classic.warcraftlogs.com/reports/short", "no_code"],
    ["https://classic.warcraftlogs.com/characters", "no_code"],
    ["https://www.warcraftlogs.com", "no_code"],
    ["https://example.com/character/us/whitemane/samkin", "wrong_site"],
    ["https://notwarcraftlogs.com/character/us/whitemane/samkin", "wrong_site"],
    ["https://warcraftlogs.com.example.net/character/us/whitemane/samkin", "wrong_site"],
    ["discord.gg/abc", "wrong_site"],
    ["https://", "no_host"],
    ["not a url", "no_host"],
    ["short", "no_host"],
  ])("%j is %s", (input, reason) => {
    expect(parseWCLUrl(input)).toBeNull();
    expect(invalidLinkReason(input)).toBe(reason);
  });
});
