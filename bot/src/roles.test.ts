// D-05 tracer: a tap on an existing #welcome picker button toggles that role
// through the gateway bot — one path, proven end to end against fakes.
// Task 2 extends this file with the rate-limit, failure, scope and logging
// hardening tests.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./util/log.js", () => ({ logEvent: vi.fn() }));

import { logEvent } from "./util/log.js";
import {
  pickerCustomId,
  parsePickerCustomId,
  roleNameFor,
  handleRoleButton,
  type RoleCapableMember,
  type RoleButtonInteraction,
} from "./roles.js";
import { DISCORD_ROLES } from "./generated/discord-roles.js";
import { createStore, type KvClient } from "./util/store.js";

interface RoleEntry {
  name: string;
  id: string;
}

const GUILD_ID = DISCORD_ROLES.guildId as string;
// Widened to a plain RoleEntry[] — DISCORD_ROLES is generated with `as const`
// (deterministic, literal-typed output per scripts/build-bot-data.mjs), which
// would otherwise collapse a mixed-group .find()/.map() into unusable literal
// unions here in the test file.
const ALL_ROLES: RoleEntry[] = DISCORD_ROLES.groups.flatMap((g) =>
  g.roles.map((r) => ({ name: r.name as string, id: r.id as string })),
);
const MAGE = ALL_ROLES.find((r) => r.name === "Mage")!;

// Public ids, not in lib/discord-roles.json by design — test fixtures only,
// the same ids plan 05.1-10's test suite (lib/discord-interactions.test.ts)
// uses for the allowlist-refusal cases.
const DEVELOPER_ROLE_ID = "1553974788224192533";
const BUG_HUNTER_ROLE_ID = "1553974789226496043";
const UNKNOWN_ROLE_ID = "9999999999999999999";

const ENV_KEYS = ["KV_REST_API_URL", "KV_REST_API_TOKEN"] as const;
const savedEnv: Partial<Record<string, string>> = {};

beforeEach(() => {
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
  vi.mocked(logEvent).mockClear();
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
  vi.restoreAllMocks();
});

// ─── Minimal in-memory KvClient fake — same shape as the rest of bot/src's
// tests (feedback.test.ts), duplicated here per the established pattern of
// keeping shared fakes inside test files rather than src/. ────────────────

class FakeKv implements KvClient {
  private strings = new Map<string, { value: string; expiresAt?: number }>();

  async get<T = string>(key: string): Promise<T | null> {
    const entry = this.strings.get(key);
    return entry ? (entry.value as unknown as T) : null;
  }
  async set(
    key: string,
    value: string,
    opts?: { nx?: boolean; px?: number; ex?: number },
  ): Promise<string | null> {
    if (opts?.nx && this.strings.has(key)) return null;
    this.strings.set(key, { value });
    return "OK";
  }
  async del(...keys: string[]): Promise<number> {
    let n = 0;
    for (const k of keys) if (this.strings.delete(k)) n++;
    return n;
  }
  async expire(): Promise<number> {
    return 1;
  }
  async incr(key: string): Promise<number> {
    const current = Number((await this.get<string>(key)) ?? "0");
    const next = current + 1;
    this.strings.set(key, { value: String(next) });
    return next;
  }
  async hgetall<T extends Record<string, unknown> = Record<string, string>>(): Promise<T | null> {
    return null;
  }
  async hset(): Promise<number> {
    return 0;
  }
  async sadd(): Promise<number> {
    return 0;
  }
  async srem(): Promise<number> {
    return 0;
  }
  async smembers(): Promise<string[]> {
    return [];
  }
  async zadd(): Promise<number | null> {
    return null;
  }
  async zcount(): Promise<number> {
    return 0;
  }
  async zremrangebyscore(): Promise<number> {
    return 0;
  }
}

function makeMember(initialRoles: string[] = []): RoleCapableMember {
  const held = new Set(initialRoles);
  return {
    roles: {
      cache: { has: (roleId: string) => held.has(roleId) },
      add: vi.fn(async (roleId: string) => {
        held.add(roleId);
      }),
      remove: vi.fn(async (roleId: string) => {
        held.delete(roleId);
      }),
    },
  };
}

function makeInteraction(
  overrides: Partial<{
    customId: string;
    guildId: string | null;
    member: RoleCapableMember | null;
    user: { id: string };
    reply: RoleButtonInteraction["reply"];
    deferReply: RoleButtonInteraction["deferReply"];
    editReply: RoleButtonInteraction["editReply"];
  }> = {},
): RoleButtonInteraction {
  return {
    customId: pickerCustomId(MAGE.id),
    guildId: GUILD_ID,
    member: makeMember(),
    user: { id: "555666777" },
    reply: vi.fn(async () => undefined),
    deferReply: vi.fn(async () => undefined),
    editReply: vi.fn(async () => undefined),
    ...overrides,
  };
}

// ─── parsePickerCustomId / pickerCustomId ──────────────────────────────

describe("parsePickerCustomId", () => {
  it("round-trips an allowlisted role id through pickerCustomId", () => {
    expect(parsePickerCustomId(pickerCustomId(MAGE.id))).toBe(MAGE.id);
  });

  it("refuses the Developer role id", () => {
    expect(parsePickerCustomId(pickerCustomId(DEVELOPER_ROLE_ID))).toBeNull();
  });

  it("refuses the Bug Hunter role id", () => {
    expect(parsePickerCustomId(pickerCustomId(BUG_HUNTER_ROLE_ID))).toBeNull();
  });

  it("refuses the guild id (@everyone)", () => {
    expect(parsePickerCustomId(pickerCustomId(GUILD_ID))).toBeNull();
  });

  it("refuses an unknown snowflake", () => {
    expect(parsePickerCustomId(pickerCustomId(UNKNOWN_ROLE_ID))).toBeNull();
  });

  it("refuses the wrong prefix", () => {
    expect(parsePickerCustomId(`not-pf-role:${MAGE.id}`)).toBeNull();
  });

  it("refuses extra segments after the role id", () => {
    expect(parsePickerCustomId(`${pickerCustomId(MAGE.id)}:extra`)).toBeNull();
  });

  it("refuses non-digit characters in place of the role id", () => {
    expect(parsePickerCustomId("pf-role:not-a-snowflake")).toBeNull();
  });

  it("every picker custom id is at most 100 characters (Discord's own limit)", () => {
    for (const role of ALL_ROLES) {
      expect(pickerCustomId(role.id).length).toBeLessThanOrEqual(100);
    }
  });
});

describe("the generated role table", () => {
  it("holds exactly the fifteen picker roles, none Developer or Bug Hunter", () => {
    expect(ALL_ROLES).toHaveLength(15);
    const names = ALL_ROLES.map((r) => r.name);
    expect(names).not.toContain("Developer");
    expect(names).not.toContain("Bug Hunter");
    expect(ALL_ROLES.map((r) => r.id)).not.toContain(GUILD_ID);
  });

  it("roleNameFor resolves every allowlisted id and nothing else", () => {
    for (const role of ALL_ROLES) {
      expect(roleNameFor(role.id)).toBe(role.name);
    }
    expect(roleNameFor(DEVELOPER_ROLE_ID)).toBeUndefined();
    expect(roleNameFor(UNKNOWN_ROLE_ID)).toBeUndefined();
  });
});

// ─── handleRoleButton: toggle (Task 1 tracer) ──────────────────────────

describe("handleRoleButton toggle", () => {
  it("adds the role and replies 'Added Mage.' when the member lacks it", async () => {
    const member = makeMember();
    const interaction = makeInteraction({ member });

    await handleRoleButton(interaction);

    expect(interaction.deferReply).toHaveBeenCalledWith({ flags: 64 });
    expect(member.roles.add).toHaveBeenCalledTimes(1);
    expect(member.roles.add).toHaveBeenCalledWith(MAGE.id, "ParseForge role picker");
    expect(member.roles.remove).not.toHaveBeenCalled();
    expect(interaction.editReply).toHaveBeenCalledWith(
      expect.objectContaining({ content: "Added Mage." }),
    );
    expect(logEvent).toHaveBeenCalledWith(
      "role_toggle",
      expect.objectContaining({ outcome: "added", role: "Mage" }),
    );
  });

  it("removes the role and replies 'Removed Mage.' when the member holds it", async () => {
    const member = makeMember([MAGE.id]);
    const interaction = makeInteraction({ member });

    await handleRoleButton(interaction);

    expect(member.roles.remove).toHaveBeenCalledTimes(1);
    expect(member.roles.remove).toHaveBeenCalledWith(MAGE.id, "ParseForge role picker");
    expect(member.roles.add).not.toHaveBeenCalled();
    expect(interaction.editReply).toHaveBeenCalledWith(
      expect.objectContaining({ content: "Removed Mage." }),
    );
    expect(logEvent).toHaveBeenCalledWith(
      "role_toggle",
      expect.objectContaining({ outcome: "removed", role: "Mage" }),
    );
  });

  it("every editReply carries allowedMentions parse:[]", async () => {
    const interaction = makeInteraction();
    await handleRoleButton(interaction);
    expect(interaction.editReply).toHaveBeenCalledWith(
      expect.objectContaining({ allowedMentions: { parse: [] } }),
    );
  });
});

// ─── handleRoleButton: allowlist refusals ──────────────────────────────

describe("handleRoleButton allowlist refusals", () => {
  const cases: Array<[string, string]> = [
    ["Developer role id", pickerCustomId(DEVELOPER_ROLE_ID)],
    ["Bug Hunter role id", pickerCustomId(BUG_HUNTER_ROLE_ID)],
    ["the guild id (@everyone)", pickerCustomId(GUILD_ID)],
    ["an unknown snowflake", pickerCustomId(UNKNOWN_ROLE_ID)],
    ["the wrong prefix", `not-pf-role:${MAGE.id}`],
    ["extra segments", `${pickerCustomId(MAGE.id)}:extra`],
    ["non-digit characters", "pf-role:not-a-snowflake"],
  ];

  it.each(cases)("never defers or touches the role API for %s", async (_label, customId) => {
    const member = makeMember();
    const interaction = makeInteraction({ customId, member });

    await handleRoleButton(interaction);

    expect(interaction.deferReply).not.toHaveBeenCalled();
    expect(member.roles.add).not.toHaveBeenCalled();
    expect(member.roles.remove).not.toHaveBeenCalled();
    expect(interaction.reply).toHaveBeenCalledWith(
      expect.objectContaining({ content: "That action isn't available.", flags: 64 }),
    );
    expect(logEvent).toHaveBeenCalledWith(
      "role_toggle",
      expect.objectContaining({ outcome: "refused" }),
    );
  });
});

// ─── handleRoleButton: scope refusals ──────────────────────────────────

describe("handleRoleButton scope refusals", () => {
  it("refuses a tap from another guild", async () => {
    const member = makeMember();
    const interaction = makeInteraction({ guildId: "999888777666555444", member });

    await handleRoleButton(interaction);

    expect(member.roles.add).not.toHaveBeenCalled();
    expect(interaction.reply).toHaveBeenCalledWith(
      expect.objectContaining({ content: "That action isn't available." }),
    );
  });

  it("refuses when member is absent (a DM)", async () => {
    const interaction = makeInteraction({ member: null });

    await handleRoleButton(interaction);

    expect(interaction.deferReply).not.toHaveBeenCalled();
    expect(interaction.reply).toHaveBeenCalledWith(
      expect.objectContaining({ content: "That action isn't available." }),
    );
  });
});

// ─── handleRoleButton: never throws ────────────────────────────────────

describe("handleRoleButton never throws", () => {
  it("swallows a reply failure without throwing", async () => {
    const interaction = makeInteraction({
      deferReply: vi.fn().mockRejectedValue(new Error("discord down")),
    });
    await expect(handleRoleButton(interaction)).resolves.toBeUndefined();
  });
});

// ─── logging never carries a user id ───────────────────────────────────

describe("handleRoleButton logging", () => {
  it("never logs the tapping member's user id", async () => {
    const userId = "999000111222333444";
    const interaction = makeInteraction({ user: { id: userId } });

    await handleRoleButton(interaction);

    for (const call of vi.mocked(logEvent).mock.calls) {
      const [, props] = call as [string, Record<string, unknown> | undefined];
      expect(JSON.stringify(props ?? {})).not.toContain(userId);
    }
  });
});

// ─── Rate limit (Task 2) ────────────────────────────────────────────────

describe("handleRoleButton rate limit", () => {
  it("allows the tap when no store is configured (fails open)", async () => {
    const interaction = makeInteraction();
    await handleRoleButton(interaction, { store: null });
    expect(interaction.deferReply).toHaveBeenCalled();
  });

  it("limits the 11th tap in one 60-second window and makes no role call", async () => {
    const store = createStore(new FakeKv());
    const member = makeMember();

    for (let i = 0; i < 10; i++) {
      const interaction = makeInteraction({ member: makeMember() });
      await handleRoleButton(interaction, { store });
    }

    const eleventh = makeInteraction({ member });
    await handleRoleButton(eleventh, { store });

    expect(eleventh.deferReply).not.toHaveBeenCalled();
    expect(member.roles.add).not.toHaveBeenCalled();
    expect(eleventh.reply).toHaveBeenCalledWith(
      expect.objectContaining({
        content: "You're doing that too fast — wait a moment and try again.",
      }),
    );
    expect(logEvent).toHaveBeenCalledWith(
      "role_toggle",
      expect.objectContaining({ outcome: "rate_limited" }),
    );
  });

  it("a store error allows the tap (fails open)", async () => {
    const throwingStore = {
      incrementWithExpiry: vi.fn().mockRejectedValue(new Error("redis down")),
    } as unknown as import("./util/store.js").BotStore;
    const interaction = makeInteraction();

    await handleRoleButton(interaction, { store: throwingStore });

    expect(interaction.deferReply).toHaveBeenCalled();
  });
});

// ─── Role-call failures (Task 2) ───────────────────────────────────────

describe("handleRoleButton role-call failures", () => {
  it.each([403, 429, 0])(
    "edits the reply to the error copy and logs role_error for status %d",
    async (status) => {
      const interaction = makeInteraction();
      const toggleRole = vi.fn().mockResolvedValue({ ok: false, status });

      await handleRoleButton(interaction, { toggleRole });

      expect(interaction.editReply).toHaveBeenCalledWith(
        expect.objectContaining({
          content: "The role could not be changed right now — try again in a minute or ask in #feedback.",
        }),
      );
      expect(logEvent).toHaveBeenCalledWith(
        "role_toggle",
        expect.objectContaining({ outcome: "role_error", role: "Mage" }),
      );
    },
  );

  it("never throws even when the role call rejects unexpectedly", async () => {
    const interaction = makeInteraction();
    const toggleRole = vi.fn().mockRejectedValue(new Error("timeout"));

    await expect(handleRoleButton(interaction, { toggleRole })).resolves.toBeUndefined();
  });
});
