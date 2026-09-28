import { describe, it, expect, vi, beforeEach } from "vitest";
import { generateKeyPairSync, sign } from "node:crypto";

// Hoisted mock: lib/discord-interactions.ts imports `logEvent` from
// lib/observability. Mocking it lets every test assert on exactly what gets
// logged — never a user id — the same pattern lib/discord-announce.test.ts
// already uses for the same module.
const { logEventMock } = vi.hoisted(() => ({ logEventMock: vi.fn() }));
vi.mock("@/lib/observability", () => ({ logEvent: logEventMock }));

import {
  verifyDiscordSignature,
  handleInteraction,
  pickerCustomId,
  parsePickerCustomId,
  type InteractionDeps,
} from "./discord-interactions";
import rolesData from "./discord-roles.json";

const GUILD_ID = rolesData.guildId;
const ALL_ROLES = rolesData.groups.flatMap((g) => g.roles);
const MAGE = ALL_ROLES.find((r) => r.name === "Mage")!;

// Public ids, sourced read-only from the live guild by this plan's Task 1
// `roles` subcommand — test fixtures for the allowlist-refusal cases, never
// added to lib/discord-roles.json itself.
const DEVELOPER_ROLE_ID = "1553974788224192533";
const BUG_HUNTER_ROLE_ID = "1553974789226496043";
const UNKNOWN_ROLE_ID = "9999999999999999999";

function makeStubDeps(overrides: Partial<InteractionDeps> = {}): InteractionDeps {
  return {
    setMemberRole: vi.fn().mockResolvedValue({ ok: true, status: 204 }),
    isRateLimited: vi.fn().mockResolvedValue(false),
    ...overrides,
  };
}

function componentInteraction(overrides: Record<string, unknown> = {}) {
  return {
    type: 3,
    guild_id: GUILD_ID,
    data: { custom_id: pickerCustomId(MAGE.id) },
    member: { user: { id: "555666777" }, roles: [] as string[] },
    ...overrides,
  };
}

beforeEach(() => {
  logEventMock.mockClear();
});

// ─── verifyDiscordSignature ─────────────────────────────────────────────

describe("verifyDiscordSignature", () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const publicKeyHex = Buffer.from(
    publicKey.export({ format: "jwk" }).x as string,
    "base64url",
  ).toString("hex");
  const nowSeconds = 1_700_000_000;
  const timestamp = String(nowSeconds);
  const body = JSON.stringify({ type: 1 });

  function signOver(ts: string, b: string, key = privateKey): string {
    const data = Buffer.concat([Buffer.from(ts, "utf8"), Buffer.from(b, "utf8")]);
    return sign(null, data, key).toString("hex");
  }

  it("verifies a valid signature", () => {
    const signature = signOver(timestamp, body);
    expect(
      verifyDiscordSignature({ rawBody: body, signature, timestamp, publicKeyHex, nowSeconds }),
    ).toBe(true);
  });

  it("rejects a changed body", () => {
    const signature = signOver(timestamp, body);
    expect(
      verifyDiscordSignature({
        rawBody: JSON.stringify({ type: 2 }),
        signature,
        timestamp,
        publicKeyHex,
        nowSeconds,
      }),
    ).toBe(false);
  });

  it("rejects a signature made with a different key", () => {
    const otherKeyPair = generateKeyPairSync("ed25519");
    const signature = signOver(timestamp, body, otherKeyPair.privateKey);
    expect(
      verifyDiscordSignature({ rawBody: body, signature, timestamp, publicKeyHex, nowSeconds }),
    ).toBe(false);
  });

  it("rejects a signature of the wrong length", () => {
    const signature = signOver(timestamp, body).slice(0, 100);
    expect(
      verifyDiscordSignature({ rawBody: body, signature, timestamp, publicKeyHex, nowSeconds }),
    ).toBe(false);
  });

  it("rejects a signature with non-hex characters", () => {
    const signature = "z".repeat(128);
    expect(
      verifyDiscordSignature({ rawBody: body, signature, timestamp, publicKeyHex, nowSeconds }),
    ).toBe(false);
  });

  it("rejects a key of the wrong length", () => {
    const signature = signOver(timestamp, body);
    expect(
      verifyDiscordSignature({
        rawBody: body,
        signature,
        timestamp,
        publicKeyHex: publicKeyHex.slice(0, 50),
        nowSeconds,
      }),
    ).toBe(false);
  });

  it("rejects a key with non-hex characters", () => {
    const signature = signOver(timestamp, body);
    expect(
      verifyDiscordSignature({
        rawBody: body,
        signature,
        timestamp,
        publicKeyHex: "z".repeat(64),
        nowSeconds,
      }),
    ).toBe(false);
  });

  it("rejects a non-numeric timestamp", () => {
    const badTimestamp = "not-a-number";
    const signature = signOver(badTimestamp, body);
    expect(
      verifyDiscordSignature({
        rawBody: body,
        signature,
        timestamp: badTimestamp,
        publicKeyHex,
        nowSeconds,
      }),
    ).toBe(false);
  });

  it("rejects a timestamp more than 300 seconds before now", () => {
    const oldTimestamp = String(nowSeconds - 301);
    const signature = signOver(oldTimestamp, body);
    expect(
      verifyDiscordSignature({
        rawBody: body,
        signature,
        timestamp: oldTimestamp,
        publicKeyHex,
        nowSeconds,
      }),
    ).toBe(false);
  });

  it("rejects a timestamp more than 300 seconds after now", () => {
    const futureTimestamp = String(nowSeconds + 301);
    const signature = signOver(futureTimestamp, body);
    expect(
      verifyDiscordSignature({
        rawBody: body,
        signature,
        timestamp: futureTimestamp,
        publicKeyHex,
        nowSeconds,
      }),
    ).toBe(false);
  });

  it("never throws for missing or malformed input", () => {
    expect(() =>
      verifyDiscordSignature({
        rawBody: body,
        signature: null,
        timestamp: undefined,
        publicKeyHex: "",
        nowSeconds,
      }),
    ).not.toThrow();
    expect(
      verifyDiscordSignature({
        rawBody: body,
        signature: null,
        timestamp: undefined,
        publicKeyHex: "",
        nowSeconds,
      }),
    ).toBe(false);
  });
});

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
    expect(parsePickerCustomId(`pf-role:not-a-snowflake`)).toBeNull();
  });
});

describe("the role table itself", () => {
  it("holds exactly the fifteen picker roles, none Developer or Bug Hunter, no id equal to the guild id", () => {
    expect(ALL_ROLES).toHaveLength(15);
    const names = ALL_ROLES.map((r) => r.name);
    expect(names).not.toContain("Developer");
    expect(names).not.toContain("Bug Hunter");
    expect(ALL_ROLES.map((r) => r.id)).not.toContain(GUILD_ID);
  });
});

// ─── handleInteraction: toggle ──────────────────────────────────────────

describe("handleInteraction toggle (type 3, allowlisted role)", () => {
  it("adds the role and replies 'Added Mage.' when the member lacks it", async () => {
    const deps = makeStubDeps();
    const result = await handleInteraction(componentInteraction({ member: { user: { id: "1" }, roles: [] } }), deps);

    expect(deps.setMemberRole).toHaveBeenCalledWith(GUILD_ID, "1", MAGE.id, true);
    expect(result.body).toMatchObject({ type: 4, data: { content: "Added Mage.", flags: 64 } });
  });

  it("removes the role and replies 'Removed Mage.' when the member holds it", async () => {
    const deps = makeStubDeps();
    const result = await handleInteraction(
      componentInteraction({ member: { user: { id: "1" }, roles: [MAGE.id] } }),
      deps,
    );

    expect(deps.setMemberRole).toHaveBeenCalledWith(GUILD_ID, "1", MAGE.id, false);
    expect(result.body).toMatchObject({ type: 4, data: { content: "Removed Mage.", flags: 64 } });
  });
});

// ─── handleInteraction: allowlist ───────────────────────────────────────

describe("handleInteraction allowlist refusals", () => {
  const cases: Array<[string, string]> = [
    ["Developer role id", pickerCustomId(DEVELOPER_ROLE_ID)],
    ["Bug Hunter role id", pickerCustomId(BUG_HUNTER_ROLE_ID)],
    ["the guild id (@everyone)", pickerCustomId(GUILD_ID)],
    ["an unknown snowflake", pickerCustomId(UNKNOWN_ROLE_ID)],
    ["the wrong prefix", `not-pf-role:${MAGE.id}`],
    ["extra segments", `${pickerCustomId(MAGE.id)}:extra`],
    ["non-digit characters", "pf-role:not-a-snowflake"],
  ];

  it.each(cases)("never calls setMemberRole for %s", async (_label, customId) => {
    const deps = makeStubDeps();
    const result = await handleInteraction(componentInteraction({ data: { custom_id: customId } }), deps);

    expect(deps.setMemberRole).not.toHaveBeenCalled();
    expect(result.body).toMatchObject({ type: 4, data: { flags: 64 } });
  });
});

// ─── handleInteraction: scope ───────────────────────────────────────────

describe("handleInteraction scope refusals", () => {
  it("never calls setMemberRole for a tap from another guild", async () => {
    const deps = makeStubDeps();
    await handleInteraction(componentInteraction({ guild_id: "999888777666555444" }), deps);
    expect(deps.setMemberRole).not.toHaveBeenCalled();
  });

  it("never calls setMemberRole when member is absent (a DM)", async () => {
    const deps = makeStubDeps();
    await handleInteraction(componentInteraction({ member: undefined }), deps);
    expect(deps.setMemberRole).not.toHaveBeenCalled();
  });
});

// ─── handleInteraction: failures ────────────────────────────────────────

describe("handleInteraction failures", () => {
  it.each([403, 429, 0])("answers an ephemeral error and logs role_error for status %d", async (status) => {
    const deps = makeStubDeps({ setMemberRole: vi.fn().mockResolvedValue({ ok: false, status }) });
    const result = await handleInteraction(componentInteraction(), deps);

    expect(result.body).toMatchObject({ type: 4, data: { flags: 64 } });
    expect(logEventMock).toHaveBeenCalledWith(
      "discord_interaction",
      expect.objectContaining({ outcome: "role_error", status }),
    );
  });

  it("never throws even when setMemberRole rejects", async () => {
    const deps = makeStubDeps({ setMemberRole: vi.fn().mockResolvedValue({ ok: false, status: 0 }) });
    await expect(handleInteraction(componentInteraction(), deps)).resolves.toBeDefined();
  });
});

// ─── handleInteraction: rate limit ──────────────────────────────────────

describe("handleInteraction rate limit", () => {
  it("makes no role call and answers an ephemeral slow-down message when rate-limited", async () => {
    const deps = makeStubDeps({ isRateLimited: vi.fn().mockResolvedValue(true) });
    const result = await handleInteraction(componentInteraction(), deps);

    expect(deps.setMemberRole).not.toHaveBeenCalled();
    expect(result.body).toMatchObject({ type: 4, data: { flags: 64 } });
    expect(logEventMock).toHaveBeenCalledWith(
      "discord_interaction",
      expect.objectContaining({ outcome: "rate_limited" }),
    );
  });
});

// ─── handleInteraction: retired commands ────────────────────────────────

describe("handleInteraction retired commands (type 2)", () => {
  it.each(["raid", "analyze", "something-else"])(
    "answers an ephemeral pointer to parseforge.gg for /%s",
    async (name) => {
      const deps = makeStubDeps();
      const result = await handleInteraction({ type: 2, data: { name } }, deps);

      expect(deps.setMemberRole).not.toHaveBeenCalled();
      expect(result.body).toMatchObject({ type: 4, data: { flags: 64 } });
      const body = result.body as { data: { content: string } };
      expect(body.data.content).toContain("parseforge.gg");
      expect(logEventMock).toHaveBeenCalledWith(
        "discord_interaction",
        expect.objectContaining({ kind: "command", outcome: "retired" }),
      );
    },
  );
});

// ─── handleInteraction: unknown type ────────────────────────────────────

describe("handleInteraction unknown interaction type", () => {
  it("answers status 400 for an unsupported type", async () => {
    const deps = makeStubDeps();
    const result = await handleInteraction({ type: 999 }, deps);
    expect(result.status).toBe(400);
  });
});

// ─── handleInteraction: reply and log shape ─────────────────────────────

describe("reply and log shape", () => {
  it("every component/command reply has type 4, flags 64, and allowed_mentions parsing nothing", async () => {
    const deps = makeStubDeps();
    const results = await Promise.all([
      handleInteraction(componentInteraction(), deps),
      handleInteraction({ type: 2, data: { name: "raid" } }, deps),
    ]);
    for (const result of results) {
      const body = result.body as { type: number; data: { flags: number; allowed_mentions: unknown } };
      expect(body.type).toBe(4);
      expect(body.data.flags).toBe(64);
      expect(body.data.allowed_mentions).toEqual({ parse: [] });
    }
  });

  it("never logs a user id", async () => {
    const deps = makeStubDeps();
    const userId = "999000111222333444";
    await handleInteraction(componentInteraction({ member: { user: { id: userId }, roles: [] } }), deps);

    for (const call of logEventMock.mock.calls) {
      const [, props] = call as [string, Record<string, unknown> | undefined];
      expect(JSON.stringify(props ?? {})).not.toContain(userId);
      if (props) {
        const allowedKeys = new Set(["kind", "outcome", "role", "status"]);
        for (const key of Object.keys(props)) {
          expect(allowedKeys.has(key)).toBe(true);
        }
      }
    }
  });
});

// ─── Layout: picker groups fit Discord's own limits ─────────────────────

describe("picker groups fit Discord's limits", () => {
  it("each group needs at most 5 action rows (5 buttons per row) in one message", () => {
    for (const group of rolesData.groups) {
      const rowsNeeded = Math.ceil(group.roles.length / 5);
      expect(rowsNeeded).toBeLessThanOrEqual(5);
    }
  });

  it("every picker custom id is at most 100 characters", () => {
    for (const role of ALL_ROLES) {
      expect(pickerCustomId(role.id).length).toBeLessThanOrEqual(100);
    }
  });
});
