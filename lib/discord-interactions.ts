/**
 * Server-only Discord role-picker endpoint (D-12). Answers the button taps
 * under `#welcome`'s role picker without an always-on gateway bot: Discord
 * sends every interaction as an HTTP POST to this application's Interactions
 * Endpoint URL, and this module is what decides whether to trust it and what
 * to do about it.
 *
 * The signature check (`verifyDiscordSignature`) runs before ANYTHING else —
 * before the body is even JSON-parsed — because an unverified request could
 * be forged by anyone on the internet; Discord's own validation of a new
 * Interactions Endpoint URL depends on this rejecting a bad signature with
 * 401. Only the roles listed in `lib/discord-roles.json` are ever grantable;
 * that file is the single allowlist, and a role's display name always comes
 * from it, never from request text. `DISCORD_BOT_TOKEN` is a server-only
 * secret: it is read once per request from `process.env` and never logged,
 * returned, or included in any error message this module produces.
 */

import { createPublicKey, verify as cryptoVerify, type KeyObject } from "node:crypto";
import { logEvent } from "@/lib/observability";
import { isRateLimitedKey } from "@/lib/rate-limit";
import rolesData from "@/lib/discord-roles.json";

// ─── Signature verification ────────────────────────────────────────────

const publicKeyCache = new Map<string, KeyObject>();

function getPublicKey(hexKey: string): KeyObject {
  let key = publicKeyCache.get(hexKey);
  if (!key) {
    const raw = Buffer.from(hexKey, "hex");
    key = createPublicKey({
      key: { kty: "OKP", crv: "Ed25519", x: raw.toString("base64url") },
      format: "jwk",
    });
    publicKeyCache.set(hexKey, key);
  }
  return key;
}

const HEX_64_RE = /^[0-9a-f]{64}$/i;
const HEX_128_RE = /^[0-9a-f]{128}$/i;
const DIGITS_RE = /^[0-9]+$/;
const REPLAY_WINDOW_SECONDS = 300;

/**
 * True only when `signature` verifies over `timestamp + rawBody` against
 * `publicKeyHex`, and `timestamp` is within 5 minutes of `nowSeconds`. Never
 * throws — any malformed input (wrong lengths, non-hex characters, a
 * non-numeric timestamp, a crypto error) resolves to `false`.
 */
export function verifyDiscordSignature({
  rawBody,
  signature,
  timestamp,
  publicKeyHex,
  nowSeconds,
}: {
  rawBody: string;
  signature: string | null | undefined;
  timestamp: string | null | undefined;
  publicKeyHex: string | null | undefined;
  nowSeconds: number;
}): boolean {
  try {
    if (!publicKeyHex || !HEX_64_RE.test(publicKeyHex)) return false;
    if (!signature || !HEX_128_RE.test(signature)) return false;
    if (!timestamp || !DIGITS_RE.test(timestamp)) return false;

    const timestampSeconds = Number(timestamp);
    if (!Number.isSafeInteger(timestampSeconds)) return false;
    if (Math.abs(nowSeconds - timestampSeconds) > REPLAY_WINDOW_SECONDS) return false;

    const key = getPublicKey(publicKeyHex.toLowerCase());
    const data = Buffer.concat([Buffer.from(timestamp, "utf8"), Buffer.from(rawBody, "utf8")]);
    const signatureBytes = Buffer.from(signature, "hex");
    return cryptoVerify(null, data, key, signatureBytes);
  } catch {
    return false;
  }
}

// ─── Role allowlist (lib/discord-roles.json) ───────────────────────────

interface RoleEntry {
  name: string;
  id: string;
}

interface RoleGroup {
  id: string;
  heading: string;
  roles: RoleEntry[];
}

interface RolesFile {
  guildId: string;
  customIdPrefix: string;
  groups: RoleGroup[];
}

const ROLES = rolesData as RolesFile;
const ROLE_NAME_BY_ID = new Map<string, string>(
  ROLES.groups.flatMap((group) => group.roles.map((r): [string, string] => [r.id, r.name])),
);
const SNOWFLAKE_RE = /^[0-9]{17,20}$/;

/** Builds the `custom_id` for a picker button granting `roleId`. */
export function pickerCustomId(roleId: string): string {
  return `${ROLES.customIdPrefix}${roleId}`;
}

/**
 * Returns the role id encoded in `customId` only when it carries the exact
 * picker prefix, a well-formed snowflake, AND that id is in the allowlist —
 * never a role named only by request text (e.g. Developer, Bug Hunter, the
 * guild id / `@everyone`, or an unknown id).
 */
export function parsePickerCustomId(customId: string): string | null {
  if (!customId.startsWith(ROLES.customIdPrefix)) return null;
  const roleId = customId.slice(ROLES.customIdPrefix.length);
  if (!SNOWFLAKE_RE.test(roleId)) return null;
  if (!ROLE_NAME_BY_ID.has(roleId)) return null;
  return roleId;
}

// ─── Interaction handling ──────────────────────────────────────────────

export interface DiscordInteractionPayload {
  type?: number;
  data?: { custom_id?: string; name?: string };
  guild_id?: string;
  member?: { user?: { id?: string }; roles?: string[] };
}

export interface InteractionResult {
  status: number;
  body: Record<string, unknown>;
}

export interface InteractionDeps {
  setMemberRole: (
    guildId: string,
    userId: string,
    roleId: string,
    add: boolean,
  ) => Promise<{ ok: boolean; status: number }>;
  /** True when `userId` has hit the per-member role-toggle limit. Never throws. */
  isRateLimited: (userId: string) => Promise<boolean>;
}

function ephemeralReply(content: string): InteractionResult {
  return {
    status: 200,
    body: { type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] } } },
  };
}

const GENERIC_REFUSAL = "That action isn't available.";
const RATE_LIMITED_MESSAGE = "You're doing that too fast — wait a moment and try again.";
const ROLE_ERROR_MESSAGE =
  "The role could not be changed right now — try again in a minute or ask in #feedback.";
const RETIRED_COMMAND_MESSAGE =
  "/raid and /analyze are retired. Paste a Warcraft Logs link at https://parseforge.gg for the full analysis.";

/**
 * Decides what to do with one already-signature-verified interaction.
 * Type 1 (PING) answers `{ type: 1 }`. Type 2 (APPLICATION_COMMAND) — the
 * retired `/raid` and `/analyze`, or anything else — always answers the
 * retirement message; both commands are unregistered, so any reply here is
 * a stale invocation. Type 3 (MESSAGE_COMPONENT) in the ParseForge guild,
 * with an allowlisted `custom_id`, rate-limits per member, then toggles that
 * member's role and replies with an ephemeral confirmation naming it. Every
 * other interaction type answers 400 — Discord defines no interaction this
 * endpoint is meant to receive outside 1, 2 and 3.
 */
export async function handleInteraction(
  interaction: DiscordInteractionPayload,
  deps: InteractionDeps,
): Promise<InteractionResult> {
  const type = interaction?.type;

  if (type === 1) {
    logEvent("discord_interaction", { kind: "ping", outcome: "pong" });
    return { status: 200, body: { type: 1 } };
  }

  if (type === 2) {
    // /raid and /analyze are both retired (D-12); every command invocation —
    // named or not — is by definition stale, so there is nothing to branch on.
    logEvent("discord_interaction", { kind: "command", outcome: "retired" });
    return ephemeralReply(RETIRED_COMMAND_MESSAGE);
  }

  if (type === 3) {
    const customId = interaction.data?.custom_id;
    const roleId = typeof customId === "string" ? parsePickerCustomId(customId) : null;
    const guildId = interaction.guild_id;
    const member = interaction.member;
    const userId = member?.user?.id;

    if (!roleId || !member || guildId !== ROLES.guildId || typeof userId !== "string") {
      logEvent("discord_interaction", { kind: "component", outcome: "refused" });
      return ephemeralReply(GENERIC_REFUSAL);
    }

    const limited = await deps.isRateLimited(userId);
    if (limited) {
      logEvent("discord_interaction", { kind: "component", outcome: "rate_limited" });
      return ephemeralReply(RATE_LIMITED_MESSAGE);
    }

    const roleName = ROLE_NAME_BY_ID.get(roleId) as string;
    const memberRoles = Array.isArray(member.roles) ? member.roles : [];
    const add = !memberRoles.includes(roleId);

    const result = await deps.setMemberRole(guildId, userId, roleId, add);
    if (!result.ok) {
      logEvent("discord_interaction", {
        kind: "component",
        outcome: "role_error",
        status: result.status,
      });
      return ephemeralReply(ROLE_ERROR_MESSAGE);
    }

    logEvent("discord_interaction", {
      kind: "component",
      outcome: add ? "role_added" : "role_removed",
      role: roleName,
    });
    return ephemeralReply(`${add ? "Added" : "Removed"} ${roleName}.`);
  }

  logEvent("discord_interaction", { kind: "other", outcome: "unsupported_type" });
  return { status: 400, body: { error: "unsupported interaction type" } };
}

/**
 * Discord REST role toggle as the ParseForge bot. `DISCORD_BOT_TOKEN` is read
 * once per call and never included in the returned result or a log line — a
 * failure resolves `{ ok: false, status }` (network error or timeout is
 * `status: 0`) rather than throwing, so `handleInteraction` never needs a
 * try/catch of its own around this call.
 */
export const defaultInteractionDeps: InteractionDeps = {
  async setMemberRole(guildId, userId, roleId, add) {
    try {
      const res = await fetch(
        `https://discord.com/api/v10/guilds/${guildId}/members/${userId}/roles/${roleId}`,
        {
          method: add ? "PUT" : "DELETE",
          headers: {
            Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`,
            "X-Audit-Log-Reason": "ParseForge role picker",
          },
          signal: AbortSignal.timeout(2000),
        },
      );
      return { ok: res.ok, status: res.status };
    } catch {
      return { ok: false, status: 0 };
    }
  },
  // Keyed by the member's own user id — used only as an opaque rate-limit
  // key, never logged (see isRateLimitedKey's own contract in lib/rate-limit.ts).
  isRateLimited: (userId) => isRateLimitedKey("discord-roles", userId),
};
