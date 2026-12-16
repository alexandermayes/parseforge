// D-07 store contract + source gate: every key the bot touches is prefixed
// pf:bot:, only util/store.ts constructs the Upstash client, and no bot
// source file mentions the site's own sitemap/cache/announce/rate-limit
// keys or reaches outside bot/.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { botKey, createStore, type KvClient } from "./util/store.js";

// ─── botKey ──────────────────────────────────────────────────────────────

describe("botKey", () => {
  it("prefixes every key with pf:bot:", () => {
    expect(botKey("feedback", "abc")).toBe("pf:bot:feedback:abc");
    expect(botKey("a", 1, "b")).toBe("pf:bot:a:1:b");
  });

  it("throws on an empty key part", () => {
    expect(() => botKey("feedback", "")).toThrow();
  });

  it("throws on a key part containing whitespace", () => {
    expect(() => botKey("feedback", "has space")).toThrow();
  });
});

// ─── BotStore primitives write only prefixed keys ──────────────────────

class RecordingKv implements KvClient {
  touchedKeys: string[] = [];

  async get<T = string>(key: string): Promise<T | null> {
    this.touchedKeys.push(key);
    return null;
  }
  async set(key: string): Promise<string | null> {
    this.touchedKeys.push(key);
    return "OK";
  }
  async del(...keys: string[]): Promise<number> {
    this.touchedKeys.push(...keys);
    return keys.length;
  }
  async expire(key: string): Promise<number> {
    this.touchedKeys.push(key);
    return 1;
  }
  async incr(key: string): Promise<number> {
    this.touchedKeys.push(key);
    return 1;
  }
  async hgetall<T extends Record<string, unknown> = Record<string, string>>(
    key: string,
  ): Promise<T | null> {
    this.touchedKeys.push(key);
    return null;
  }
  async hset(key: string): Promise<number> {
    this.touchedKeys.push(key);
    return 1;
  }
  async sadd(key: string): Promise<number> {
    this.touchedKeys.push(key);
    return 1;
  }
  async srem(key: string): Promise<number> {
    this.touchedKeys.push(key);
    return 1;
  }
  async smembers(key: string): Promise<string[]> {
    this.touchedKeys.push(key);
    return [];
  }
  async zadd(key: string): Promise<number | null> {
    this.touchedKeys.push(key);
    return 1;
  }
  async zcount(key: string): Promise<number> {
    this.touchedKeys.push(key);
    return 0;
  }
  async zremrangebyscore(key: string): Promise<number> {
    this.touchedKeys.push(key);
    return 0;
  }
}

describe("createStore — every primitive routes through botKey", () => {
  it("touches only pf:bot: prefixed keys across every method", async () => {
    const kv = new RecordingKv();
    const store = createStore(kv);

    await store.getString(["p", "1"]);
    await store.setString(["p", "2"], "v");
    await store.setIfAbsent(["p", "3"], "v", 1000);
    await store.remove(["p", "4"]);
    await store.expire(["p", "5"], 10);
    await store.incrementWithExpiry(["p", "6"], 10);
    await store.getHash(["p", "7"]);
    await store.setHash(["p", "8"], { x: 1 });
    await store.setAdd(["p", "9"], "m1");
    await store.setRemove(["p", "10"], "m1");
    await store.setMembers(["p", "11"]);
    await store.sortedAdd(["p", "12"], 1, "m1");
    await store.sortedCount(["p", "13"], 0, 10);
    await store.sortedTrimBefore(["p", "14"], 100);

    await store.claimFeedback("msg-1");
    await store.releaseFeedbackClaim("msg-1");
    await store.getFeedback("msg-1");
    await store.recordFeedback("msg-1", {
      issue_number: 1,
      channel_id: "c1",
      guild_id: "g1",
      source: "forum",
      kind: "bug",
      filed_at: "2026-01-01T00:00:00.000Z",
      closure_announced_at: null,
    });
    await store.getMessageIdForIssue(1);
    await store.markClosureAnnounced("msg-1", "2026-01-01T00:00:00.000Z");
    await store.setReporter("msg-1", "user-1");
    await store.getReporter("msg-1");
    await store.deleteReporter("msg-1");

    expect(kv.touchedKeys.length).toBeGreaterThan(0);
    for (const key of kv.touchedKeys) {
      expect(key.startsWith("pf:bot:")).toBe(true);
    }
  });
});

// ─── Source gate over bot/src (D-02/D-07) ──────────────────────────────

const SRC_DIR = dirname(fileURLToPath(import.meta.url)); // this file lives at bot/src/store.test.ts

function listNonTestTsFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listNonTestTsFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts")) {
      files.push(fullPath);
    }
  }
  return files;
}

const NON_TEST_TS_FILES = listNonTestTsFiles(SRC_DIR);

// A literal match for "rl:" would false-positive on ordinary code containing
// "url:"/"html_url:" (both contain the substring "rl:"). Require "rl:" not be
// preceded by a word character, so it only matches the site's own bare
// `rl:${bucket}` limiter-prefix construction.
const BARE_RL_PREFIX_RE = /(?<![A-Za-z0-9_])rl:/;

describe("source gate over bot/src (D-02/D-07)", () => {
  it("found bot/src source files to scan (a silent empty walk would pass vacuously)", () => {
    expect(NON_TEST_TS_FILES.length).toBeGreaterThan(5);
  });

  it("never mentions the site's sitemap/cache/announce/rate-limit keys", () => {
    for (const file of NON_TEST_TS_FILES) {
      const content = readFileSync(file, "utf8");
      expect(content, `${file} mentions pf:recent_reports`).not.toContain(
        "pf:recent_reports",
      );
      expect(content, `${file} mentions usingSharedCache`).not.toContain(
        "usingSharedCache",
      );
      expect(content, `${file} mentions pf:discord_posted:`).not.toContain(
        "pf:discord_posted:",
      );
      expect(
        BARE_RL_PREFIX_RE.test(content),
        `${file} mentions the site's bare rl: rate-limit prefix`,
      ).toBe(false);
    }
  });

  it("constructs the Upstash Redis client only in util/store.ts", () => {
    for (const file of NON_TEST_TS_FILES) {
      if (file.endsWith(join("util", "store.ts"))) continue;
      const content = readFileSync(file, "utf8");
      expect(content, `${file} constructs a Redis client`).not.toMatch(/new Redis\(/);
    }
  });

  it("never imports from outside bot/ (the root app's lib/ or loot-list-plus)", () => {
    const importRe = /from\s+["']([^"']+)["']/g;
    for (const file of NON_TEST_TS_FILES) {
      const content = readFileSync(file, "utf8");
      let match: RegExpExecArray | null;
      while ((match = importRe.exec(content)) !== null) {
        const spec = match[1];
        expect(spec, `${file} imports "${spec}"`).not.toMatch(/loot-list-plus/);
        expect(spec, `${file} imports "${spec}"`).not.toMatch(/^(\.\.\/){2,}/);
        expect(spec, `${file} imports "${spec}"`).not.toMatch(/^@\/lib\//);
      }
    }
  });
});
