import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { WCLFight, WCLReportData } from "./wcl-types";

// Hoisted mocks: lib/discord-announce.ts imports `usingSharedCache` and
// `markAnnouncedOnce` from lib/kv-cache, and `logEvent` from
// lib/observability. Mocking both lets every test control the Redis gate and
// the dedup claim without touching a real Redis instance, and lets tests
// assert on exactly what gets logged (never the webhook URL).
const { kvCacheMock, logEventMock } = vi.hoisted(() => ({
  kvCacheMock: {
    usingSharedCache: true,
    markAnnouncedOnce: vi.fn<(code: string) => Promise<boolean>>(),
  },
  logEventMock: vi.fn(),
}));

vi.mock("@/lib/kv-cache", () => kvCacheMock);
vi.mock("@/lib/observability", () => ({ logEvent: logEventMock }));

import {
  discordAnnounceEnabled,
  pickFeaturedFight,
  sanitizeEmbedText,
  buildAnnouncementEmbed,
  maybeAnnounceReport,
  ANNOUNCE_EMBED_COLOR,
} from "./discord-announce";

const WEBHOOK_URL = "https://discord.com/api/webhooks/123456789/some-real-looking-token";

function makeFight(overrides: Partial<WCLFight>): WCLFight {
  return {
    id: 1,
    name: "Trash",
    encounterID: 0,
    kill: false,
    startTime: 0,
    endTime: 1000,
    difficulty: 5,
    bossPercentage: 0,
    fightPercentage: 0,
    ...overrides,
  };
}

function makeReport(fights: WCLFight[], overrides: Partial<WCLReportData> = {}): WCLReportData {
  return {
    title: "Guild Night",
    owner: { name: "Someone" },
    startTime: 0,
    endTime: 1,
    zone: { id: 1, name: "Gruul's Lair" },
    fights,
    masterData: { actors: [] },
    ...overrides,
  };
}

describe("pickFeaturedFight", () => {
  it("returns the kill with the greatest startTime, even when it is not last in the array", () => {
    const lateKill = makeFight({ id: 3, name: "Kael'thas", encounterID: 10, kill: true, startTime: 5000, endTime: 8000 });
    const fights = [
      lateKill,
      makeFight({ id: 1, name: "Void Reaver", encounterID: 11, kill: true, startTime: 1000, endTime: 3000 }),
      makeFight({ id: 2, name: "A'lar", encounterID: 12, kill: false, startTime: 3500, endTime: 4500 }),
    ];
    expect(pickFeaturedFight(fights)).toBe(lateKill);
  });

  it("returns the wipe with the greatest duration when no fight has kill: true", () => {
    const longestWipe = makeFight({ id: 2, name: "B", encounterID: 5, kill: false, startTime: 2000, endTime: 5000 });
    const fights = [
      makeFight({ id: 1, name: "A", encounterID: 5, kill: false, startTime: 0, endTime: 1000 }),
      longestWipe,
    ];
    expect(pickFeaturedFight(fights)).toBe(longestWipe);
  });

  it("ignores every fight whose encounterID is 0 (trash)", () => {
    const trashOnly = [makeFight({ id: 1, encounterID: 0, kill: true, startTime: 9999, endTime: 9999 })];
    expect(pickFeaturedFight(trashOnly)).toBeNull();
  });

  it("returns null for an empty array", () => {
    expect(pickFeaturedFight([])).toBeNull();
  });
});

describe("sanitizeEmbedText", () => {
  it("strips ASCII control characters", () => {
    expect(sanitizeEmbedText("Hello\u0001\u0002World", 50)).toBe("HelloWorld");
  });

  it("collapses whitespace runs to a single space and trims", () => {
    expect(sanitizeEmbedText("  Hello    \t\n World  ", 50)).toBe("Hello World");
  });

  it("truncates to the supplied maximum", () => {
    expect(sanitizeEmbedText("abcdefgh", 3)).toBe("abc");
  });

  it("returns an empty string for null, undefined, or whitespace-only input", () => {
    expect(sanitizeEmbedText(null, 10)).toBe("");
    expect(sanitizeEmbedText(undefined, 10)).toBe("");
    expect(sanitizeEmbedText("   \t  ", 10)).toBe("");
  });
});

describe("buildAnnouncementEmbed", () => {
  const killFight = makeFight({ id: 42, name: "Gruul the Dragonkiller", encounterID: 10, kill: true, startTime: 100, endTime: 500 });
  const wipeFight = makeFight({ id: 43, name: "Gruul the Dragonkiller", encounterID: 10, kill: false, startTime: 600, endTime: 900 });
  const report = makeReport([killFight], { title: "T's <script>Guild</script> Night" });

  it("puts the fight name in title, sanitized report title in author.name, and brand gold in color", () => {
    const embed = buildAnnouncementEmbed({ code: "ABC123XYZ0", report, fight: killFight });
    expect(embed.title).toBe("Gruul the Dragonkiller");
    expect(embed.author.name).toBe("T's <script>Guild</script> Night");
    expect(embed.color).toBe(ANNOUNCE_EMBED_COLOR);
  });

  it("footer reads '<zone> · Kill' for a kill and '<zone> · Wipe' for a wipe", () => {
    const killEmbed = buildAnnouncementEmbed({ code: "ABC123XYZ0", report, fight: killFight });
    expect(killEmbed.footer.text).toBe("Gruul's Lair · Kill");

    const wipeEmbed = buildAnnouncementEmbed({
      code: "ABC123XYZ0",
      report: makeReport([wipeFight]),
      fight: wipeFight,
    });
    expect(wipeEmbed.footer.text).toBe("Gruul's Lair · Wipe");
  });

  it("names the game when the report carries no zone, as dungeon logs do", () => {
    const noZoneReport = makeReport([killFight], {
      zone: null as unknown as WCLReportData["zone"],
      masterData: { gameVersion: 7 } as WCLReportData["masterData"],
    });
    const embed = buildAnnouncementEmbed({ code: "ABC123XYZ0", report: noZoneReport, fight: killFight });
    expect(embed.footer.text).toBe("WoW Forever · Kill");
  });

  it("url ends with ref=discord and image.url contains view=awards, neither carrying source or tab", () => {
    const embed = buildAnnouncementEmbed({ code: "ABC123XYZ0", report, fight: killFight });
    expect(embed.url).toMatch(/ref=discord$/);
    expect(embed.image.url).toContain("view=awards");
    expect(embed.url).not.toContain("source=");
    expect(embed.url).not.toContain("tab=");
    expect(embed.image.url).not.toContain("source=");
    expect(embed.image.url).not.toContain("tab=");
  });
});

describe("discordAnnounceEnabled", () => {
  const ORIGINAL_WEBHOOK = process.env.DISCORD_ANNOUNCEMENTS_WEBHOOK_URL;

  afterEach(() => {
    process.env.DISCORD_ANNOUNCEMENTS_WEBHOOK_URL = ORIGINAL_WEBHOOK;
    kvCacheMock.usingSharedCache = true;
  });

  it("is false when the webhook env var is unset", () => {
    delete process.env.DISCORD_ANNOUNCEMENTS_WEBHOOK_URL;
    kvCacheMock.usingSharedCache = true;
    expect(discordAnnounceEnabled()).toBe(false);
  });

  it("is false when the webhook env var is an empty string", () => {
    process.env.DISCORD_ANNOUNCEMENTS_WEBHOOK_URL = "";
    kvCacheMock.usingSharedCache = true;
    expect(discordAnnounceEnabled()).toBe(false);
  });

  it("is false when shared Redis is unconfigured, even with the webhook set", () => {
    process.env.DISCORD_ANNOUNCEMENTS_WEBHOOK_URL = WEBHOOK_URL;
    kvCacheMock.usingSharedCache = false;
    expect(discordAnnounceEnabled()).toBe(false);
  });

  it("is true only when both the webhook is set and shared Redis is configured", () => {
    process.env.DISCORD_ANNOUNCEMENTS_WEBHOOK_URL = WEBHOOK_URL;
    kvCacheMock.usingSharedCache = true;
    expect(discordAnnounceEnabled()).toBe(true);
  });
});

describe("maybeAnnounceReport", () => {
  const killFight = makeFight({ id: 7, name: "Prince Malchezaar", encounterID: 10, kill: true, startTime: 100, endTime: 500 });

  beforeEach(() => {
    process.env.DISCORD_ANNOUNCEMENTS_WEBHOOK_URL = WEBHOOK_URL;
    kvCacheMock.usingSharedCache = true;
    kvCacheMock.markAnnouncedOnce.mockReset();
    logEventMock.mockReset();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("performs exactly one fetch when the claim succeeds, and zero more on a later call whose claim fails", async () => {
    kvCacheMock.markAnnouncedOnce.mockResolvedValueOnce(true);
    (fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      status: 204,
      json: async () => ({}),
    });
    await maybeAnnounceReport("CODE0000001", makeReport([killFight]));
    expect(fetch).toHaveBeenCalledTimes(1);

    kvCacheMock.markAnnouncedOnce.mockResolvedValueOnce(false);
    await maybeAnnounceReport("CODE0000001", makeReport([killFight]));
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("never calls the claim helper when there is no featured fight — a fightless report must not burn its claim", async () => {
    await maybeAnnounceReport("CODE0000002", makeReport([]));
    expect(kvCacheMock.markAnnouncedOnce).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("never throws on a rejected fetch, a 500, or a 400, and logs ok:false for each", async () => {
    kvCacheMock.markAnnouncedOnce.mockResolvedValue(true);
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;

    fetchMock.mockRejectedValueOnce(new Error("network down"));
    await expect(maybeAnnounceReport("CODE0000003", makeReport([killFight]))).resolves.toBeUndefined();

    fetchMock.mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) });
    await expect(maybeAnnounceReport("CODE0000004", makeReport([killFight]))).resolves.toBeUndefined();

    fetchMock.mockResolvedValueOnce({ ok: false, status: 400, json: async () => ({}) });
    await expect(maybeAnnounceReport("CODE0000005", makeReport([killFight]))).resolves.toBeUndefined();

    const okFalseCalls = logEventMock.mock.calls.filter(
      ([event, props]) => event === "discord_report_announced" && (props as { ok?: boolean }).ok === false,
    );
    expect(okFalseCalls.length).toBe(3);

    for (const call of logEventMock.mock.calls) {
      expect(JSON.stringify(call)).not.toContain(WEBHOOK_URL);
    }
  });

  it("retries exactly once on a 429 and succeeds on the retry", async () => {
    kvCacheMock.markAnnouncedOnce.mockResolvedValue(true);
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce({ ok: false, status: 429, json: async () => ({ retry_after: 0 }) })
      .mockResolvedValueOnce({ ok: true, status: 204, json: async () => ({}) });

    await maybeAnnounceReport("CODE0000006", makeReport([killFight]));
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("gives up without throwing after a second consecutive 429", async () => {
    kvCacheMock.markAnnouncedOnce.mockResolvedValue(true);
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
    fetchMock
      .mockResolvedValueOnce({ ok: false, status: 429, json: async () => ({ retry_after: 0 }) })
      .mockResolvedValueOnce({ ok: false, status: 429, json: async () => ({ retry_after: 0 }) });

    await expect(maybeAnnounceReport("CODE0000007", makeReport([killFight]))).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(2);

    for (const call of logEventMock.mock.calls) {
      expect(JSON.stringify(call)).not.toContain(WEBHOOK_URL);
    }
  });

  it("never includes the webhook URL in any logEvent call on a successful post", async () => {
    kvCacheMock.markAnnouncedOnce.mockResolvedValue(true);
    (fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      status: 204,
      json: async () => ({}),
    });
    await maybeAnnounceReport("CODE0000008", makeReport([killFight]));
    for (const call of logEventMock.mock.calls) {
      expect(JSON.stringify(call)).not.toContain(WEBHOOK_URL);
    }
  });
});
