// Root drift gate (build boundary, 05.1-05): bot/Dockerfile only COPYs
// bot/src into the image, so bot/src/generated/discord-roles.ts is the only
// copy of the role data the running bot ever sees. This test runs the same
// `--check` scripts/build-bot-data.mjs uses in CI/local verification and
// fails the whole root `npm test` the moment that generated file stops
// matching lib/discord-roles.json — the single source of truth
// scripts/discord-bot.mjs also reads (D-08).

import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import discordRoles from "./discord-roles.json";

const REPO_ROOT = path.dirname(fileURLToPath(new URL(".", import.meta.url)));

describe("bot-data drift check", () => {
  it("bot/src/generated/discord-roles.ts matches lib/discord-roles.json", () => {
    expect(() => {
      execFileSync(process.execPath, ["scripts/build-bot-data.mjs", "--check"], {
        cwd: REPO_ROOT,
        stdio: "pipe",
      });
    }).not.toThrow();
  });
});

// Anything in this file can be picked in #welcome, and the supporter role is paid for.
it("the role picker never offers the supporter role", () => {
  expect(JSON.stringify(discordRoles)).not.toMatch(/supporter/i);
});
