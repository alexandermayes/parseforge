import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Stands in for Next: keeps what was scheduled for after the response.
const scheduled = vi.hoisted(() => ({ tasks: [] as Array<() => Promise<void>> }));
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (task: () => Promise<void>) => {
    scheduled.tasks.push(task);
  },
}));

// Stands in for Redis: the total every server has counted, or null when it can't answer.
const cacheAdd = vi.hoisted(() => vi.fn<(key: string, by: number, ttlMs: number) => Promise<number | null>>());
vi.mock("./kv-cache", async (original) => ({ ...(await original<typeof import("./kv-cache")>()), cacheAdd }));

const session = vi.hoisted(() => ({ id: null as string | null }));
vi.mock("./session", async (original) => ({
  ...(await original<typeof import("./session")>()),
  readSession: () => (session.id ? { id: session.id } : null),
}));

const ADDRESS = "203.0.113.7";
const HOUR = Math.floor(Date.parse("2027-01-01T15:20:00Z") / 3_600_000);

const headers = (values: Record<string, string>) => new Headers(values);

async function load() {
  vi.resetModules();
  return import("./caller");
}

/** Ends the request, so what was left for afterwards runs. */
async function respond() {
  for (const task of scheduled.tasks.splice(0)) await task();
}

beforeEach(() => {
  Reflect.deleteProperty(globalThis, "parseforgeCallerLedger");
  scheduled.tasks = [];
  session.id = null;
  cacheAdd.mockReset().mockResolvedValue(null);
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-01T15:20:00Z"));
  vi.stubEnv("WCL_CLIENT_SECRET", "test-client-secret");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("callerOf", () => {
  it("is the address the request came from", async () => {
    const { callerOf } = await load();
    expect(callerOf(headers({ "x-forwarded-for": `${ADDRESS}, 10.0.0.1` }))).toBe(ADDRESS);
    expect(callerOf(headers({}))).toBeUndefined();
  });

  it("counts every address in an IPv6 /64 as one caller", async () => {
    const { callerOf } = await load();
    const from = (address: string) => callerOf(headers({ "x-forwarded-for": address }));
    expect(from("2001:db8:1:2::1")).toBe("2001:db8:1:2::/64");
    expect(from("2001:0DB8:0001:0002:aaaa:bbbb:cccc:dddd")).toBe("2001:db8:1:2::/64");
    expect(from("2001:db8:1:3::1")).toBe("2001:db8:1:3::/64");
    expect(from("::1")).toBe("0:0:0:0::/64");
  });

  it("is the member, for someone signed in or asking through the Discord bot", async () => {
    const key = "k".repeat(32);
    vi.stubEnv("BOT_INTERNAL_API_KEY", key);
    const { callerOf } = await load();
    const bot = { "x-forwarded-for": ADDRESS, "x-parseforge-bot-key": key };
    expect(callerOf(headers({ ...bot, "x-discord-user-id": "123456789012345678" }))).toBe("discord:123456789012345678");
    expect(callerOf(headers(bot))).toBe("discord-bot");
    // Without the bot's key the header is anyone's to send.
    expect(callerOf(headers({ "x-forwarded-for": ADDRESS, "x-discord-user-id": "123456789012345678" }))).toBe(ADDRESS);

    session.id = "876543210987654321";
    expect(callerOf(headers({ "x-forwarded-for": ADDRESS }))).toBe("discord:876543210987654321");
  });
});

describe("callerTag", () => {
  it("is the same all day, different tomorrow, and never the address", async () => {
    const { callerTag } = await load();
    const today = callerTag(ADDRESS);
    expect(today).toMatch(/^[0-9a-f]{8}$/);
    expect(callerTag(ADDRESS)).toBe(today);
    expect(callerTag("203.0.113.8")).not.toBe(today);

    vi.setSystemTime(new Date("2027-01-02T00:00:01Z"));
    expect(callerTag(ADDRESS)).not.toBe(today);
  });

  it("needs the server's secret, and says nothing without it", async () => {
    vi.stubEnv("WCL_CLIENT_SECRET", "");
    const { callerTag } = await load();
    expect(callerTag(ADDRESS)).toBe("untagged");
  });
});

describe("a caller's share of the hour", () => {
  it("runs out after its allowance, for that caller alone, until the hour is up", async () => {
    const { callerHasToWait, noteCallerQuery } = await load();
    expect(callerHasToWait(ADDRESS, 3)).toBeNull();
    for (let i = 0; i < 3; i++) noteCallerQuery(ADDRESS);

    // 15:20, so forty minutes.
    expect(callerHasToWait(ADDRESS, 3)).toBe(2400);
    expect(callerHasToWait(ADDRESS, 4)).toBeNull();
    expect(callerHasToWait("203.0.113.8", 3)).toBeNull();

    vi.advanceTimersByTime(2_400_000);
    expect(callerHasToWait(ADDRESS, 3)).toBeNull();
  });

  it("counts what other servers sent for the caller, from its first query", async () => {
    cacheAdd.mockResolvedValueOnce(250);
    const { callerHasToWait, noteCallerQuery } = await load();
    noteCallerQuery(ADDRESS);
    expect(callerHasToWait(ADDRESS, 250)).toBeNull();

    await respond();
    expect(cacheAdd).toHaveBeenCalledExactlyOnceWith(`wcl:caller:${HOUR}:${ADDRESS}`, 1, 3_600_000);
    expect(callerHasToWait(ADDRESS, 250)).toBe(2400);
  });

  it("tells Redis in batches of ten, not once a query", async () => {
    cacheAdd.mockResolvedValueOnce(1).mockResolvedValueOnce(11);
    const { noteCallerQuery } = await load();
    noteCallerQuery(ADDRESS);
    await respond();

    for (let i = 0; i < 9; i++) noteCallerQuery(ADDRESS);
    await respond();
    expect(cacheAdd).toHaveBeenCalledTimes(1);

    noteCallerQuery(ADDRESS);
    await respond();
    expect(cacheAdd).toHaveBeenCalledTimes(2);
    expect(cacheAdd).toHaveBeenLastCalledWith(`wcl:caller:${HOUR}:${ADDRESS}`, 10, 3_600_000);
  });

  it("keeps what came in while Redis was answering", async () => {
    let answer: (total: number) => void = () => {};
    cacheAdd.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const { callerHasToWait, noteCallerQuery } = await load();
    noteCallerQuery(ADDRESS);
    const told = respond();
    noteCallerQuery(ADDRESS);
    noteCallerQuery(ADDRESS);
    answer(40);
    await told;

    expect(callerHasToWait(ADDRESS, 42)).toBe(2400);
    expect(callerHasToWait(ADDRESS, 43)).toBeNull();
  });

  it("goes by this server's own count when Redis can't answer", async () => {
    const { callerHasToWait, noteCallerQuery } = await load();
    for (let i = 0; i < 25; i++) {
      noteCallerQuery(ADDRESS);
      await respond();
    }
    expect(callerHasToWait(ADDRESS, 25)).toBe(2400);
    expect(callerHasToWait(ADDRESS, 26)).toBeNull();
    // Asked at the first query, then once for every ten.
    expect(cacheAdd).toHaveBeenCalledTimes(3);
  });
});
