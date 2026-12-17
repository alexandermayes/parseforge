// 05.1 D-02/D-08: the bot is a separate package that duplicates two root
// pieces by hand, and parseforge.gg's old interactions endpoint is gone while
// its roles data stays. These tests keep each promise honest from the root.

import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { buildLogsUrl as rootBuild, GAME_VERSIONS } from "./game-versions";
import { parseWCLUrl as rootParse } from "./url-parser";
import { buildLogsUrl as botBuild, parseWCLUrl as botParse } from "../bot/src/util/parse-url";

const ROOT = path.dirname(fileURLToPath(new URL(".", import.meta.url)));

describe("bot URL parser stays behaviourally identical to the site's (documented duplicate)", () => {
  const inputs = [
    "ZjKgNYxVcAqR8pGJ",
    "https://forever.warcraftlogs.com/reports/ZjKgNYxVcAqR8pGJ?fight=5&source=12",
    "https://classic.warcraftlogs.com/reports/ZjKgNYxVcAqR8pGJ",
    "https://classic.warcraftlogs.com/reports/ZjKgNYxVcAqR8pGJ#fight=5&source=12",
    "https://www.warcraftlogs.com/reports/ZjKgNYxVcAqR8pGJ?fight=5&source=12",
    "https://classic.warcraftlogs.com/reports/ZjKgNYxVcAqR8pGJ#fight=last&source=3",
    "check this out https://classic.warcraftlogs.com/reports/ZjKgNYxVcAqR8pGJ#fight=2 gg",
    "classic.warcraftlogs.com/reports/ZjKgNYxVcAqR8pGJ",
    "a:ZjKgNYxVcAqR8pGJ",
    "https://www.warcraftlogs.com/reports/a:ZjKgNYxVcAqR8pGJ?fight=5&source=12",
    "check this out https://classic.warcraftlogs.com/reports/a:ZjKgNYxVcAqR8pGJ#fight=last, gg",
    "https://example.com/not-a-report",
    "short",
    "",
    "https://classic.warcraftlogs.com/reports/ZjKgNYxVcAqR8pGJ#fight=abc&source=xyz",
  ];

  it.each(inputs)("parses %j the same way in both copies", (input) => {
    expect(botParse(input)).toEqual(rootParse(input));
  });

  it.each(Object.keys(GAME_VERSIONS))("builds the same %s link in both copies", (version) => {
    const cases: Array<[string, number?, number?]> = [
      ["ZjKgNYxVcAqR8pGJ"],
      ["ZjKgNYxVcAqR8pGJ", 5],
      ["ZjKgNYxVcAqR8pGJ", 5, 12],
      ["ZjKgNYxVcAqR8pGJ", undefined, 12],
    ];
    for (const args of cases) expect(botBuild(version, ...args)).toBe(rootBuild(version, ...args));
  });
});

describe("interactions cutover end state (D-08)", () => {
  it("the old interactions route and its library are gone from parseforge.gg", () => {
    expect(existsSync(path.join(ROOT, "app/api/discord/interactions"))).toBe(false);
    expect(existsSync(path.join(ROOT, "lib/discord-interactions.ts"))).toBe(false);
  });

  it("the shared roles data and announce helper the bot and scripts still read are kept", () => {
    expect(existsSync(path.join(ROOT, "lib/discord-roles.json"))).toBe(true);
    expect(existsSync(path.join(ROOT, "lib/discord-announce.ts"))).toBe(true);
  });

  it("the site's rate-limit table no longer carries the retired discord-roles bucket but keeps the bot lane", () => {
    const constants = readFileSync(path.join(ROOT, "lib/constants.ts"), "utf8");
    expect(constants).not.toMatch(/["']discord-roles["']/);
    expect(constants).toMatch(/bot-member/);
    expect(constants).toMatch(/bot-aggregate/);
  });
});
