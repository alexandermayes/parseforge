// D-05: the gateway-native role picker. Answers the exact same custom_id
// shape already posted on #welcome's three picker messages by
// scripts/discord-bot.mjs's `roles` subcommand (`pf-role:` + a role id) —
// this file changes nothing about those messages, only who answers the tap.
//
// Role data comes from bot/src/generated/discord-roles.ts, generated from the
// root lib/discord-roles.json by scripts/build-bot-data.mjs (the Docker build
// boundary: bot/Dockerfile only COPYs bot/src, so the bot can never import
// the root lib/ directly — see D-02/D-07 in 05.1-CONTEXT.md). Developer and
// Bug Hunter are absent from that source file by design, so they can never
// become self-assignable no matter what custom_id a button carries.
//
// handleRoleButton never throws: every branch (allowlist refusal, rate
// limit, Discord API failure) answers an ephemeral reply and returns.

import { MessageFlags } from "discord.js";
import { DISCORD_ROLES } from "./generated/discord-roles.js";
import { getStore, type BotStore } from "./util/store.js";
import { logEvent } from "./util/log.js";

const SNOWFLAKE_RE = /^[0-9]{17,20}$/;

const ROLE_NAME_BY_ID = new Map<string, string>(
  DISCORD_ROLES.groups.flatMap((group) =>
    group.roles.map((role): [string, string] => [role.id, role.name]),
  ),
);

/** Builds the `custom_id` for a picker button granting `roleId`. */
export function pickerCustomId(roleId: string): string {
  return `${DISCORD_ROLES.customIdPrefix}${roleId}`;
}

/**
 * Returns the role id encoded in `customId` only when it carries the exact
 * picker prefix, a well-formed snowflake, AND that id is in the generated
 * allowlist — never a role named only by request text (Developer, Bug
 * Hunter, the guild id / `@everyone`, an unknown id, or anything with extra
 * `:`-separated segments after the id).
 */
export function parsePickerCustomId(customId: string): string | null {
  if (!customId.startsWith(DISCORD_ROLES.customIdPrefix)) return null;
  const roleId = customId.slice(DISCORD_ROLES.customIdPrefix.length);
  if (!SNOWFLAKE_RE.test(roleId)) return null;
  if (!ROLE_NAME_BY_ID.has(roleId)) return null;
  return roleId;
}

/** The display name for an allowlisted role id, or undefined if unknown. */
export function roleNameFor(roleId: string): string | undefined {
  return ROLE_NAME_BY_ID.get(roleId);
}

// ─── Interaction + member shapes (kept minimal and test-friendly) ──────

export interface RoleCapableMember {
  roles: {
    cache: { has(roleId: string): boolean };
    add(roleId: string, reason?: string): Promise<unknown>;
    remove(roleId: string, reason?: string): Promise<unknown>;
  };
}

export interface RoleButtonInteraction {
  customId: string;
  guildId: string | null;
  member: RoleCapableMember | null;
  user: { id: string };
  reply(opts: {
    content: string;
    flags: number;
    allowedMentions?: { parse: string[] };
  }): Promise<unknown>;
  deferReply(opts: { flags: number }): Promise<unknown>;
  editReply(opts: { content: string; allowedMentions?: { parse: string[] } }): Promise<unknown>;
}

export interface ToggleRoleResult {
  ok: boolean;
  status?: number;
}

export interface RoleButtonDeps {
  store?: BotStore | null;
  toggleRole?: (
    member: RoleCapableMember,
    roleId: string,
    add: boolean,
  ) => Promise<ToggleRoleResult>;
}

const AUDIT_REASON = "ParseForge role picker";
const GENERIC_REFUSAL = "That action isn't available.";
const RATE_LIMITED_MESSAGE = "You're doing that too fast — wait a moment and try again.";
const ROLE_ERROR_MESSAGE =
  "The role could not be changed right now — try again in a minute or ask in #feedback.";

const RATE_LIMIT_MAX_TOGGLES = 10;
const RATE_LIMIT_WINDOW_SECONDS = 60;

/** Extracts an HTTP-ish status from a thrown discord.js REST error, if any. */
function extractStatus(err: unknown): number | undefined {
  if (err && typeof err === "object" && "status" in err) {
    const status = (err as { status?: unknown }).status;
    if (typeof status === "number") return status;
  }
  return undefined;
}

async function defaultToggleRole(
  member: RoleCapableMember,
  roleId: string,
  add: boolean,
): Promise<ToggleRoleResult> {
  try {
    if (add) {
      await member.roles.add(roleId, AUDIT_REASON);
    } else {
      await member.roles.remove(roleId, AUDIT_REASON);
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, status: extractStatus(err) };
  }
}

/**
 * True when `userId` has made more than 10 picker toggles in the current
 * 60-second window. A Redis error (or no store configured) ALWAYS allows the
 * tap (fails open — D-16, same contract as the site's own picker rate limit).
 */
async function isRateLimited(userId: string, store: BotStore | null): Promise<boolean> {
  if (!store) return false;
  try {
    const windowStart = Math.floor(Date.now() / 1000 / RATE_LIMIT_WINDOW_SECONDS);
    const count = await store.incrementWithExpiry(
      ["rl", "roles", userId, windowStart],
      RATE_LIMIT_WINDOW_SECONDS,
    );
    return count > RATE_LIMIT_MAX_TOGGLES;
  } catch {
    return false;
  }
}

/**
 * Answers one button tap on a #welcome picker. Refuses anything not in the
 * generated allowlist, scoped to the ParseForge guild, with a real member —
 * never reaching Discord's role API for those. Otherwise defers ephemerally,
 * toggles the role (add when the member lacks it, remove when they hold it)
 * with audit reason "ParseForge role picker", and edits the reply to name
 * the outcome. Every log line carries only `outcome` and, when known, `role`
 * — never a user id (T-05.1-30). Never throws.
 */
export async function handleRoleButton(
  interaction: RoleButtonInteraction,
  deps: RoleButtonDeps = {},
): Promise<void> {
  try {
    const roleId = parsePickerCustomId(interaction.customId);
    const member = interaction.member;
    const inGuild = interaction.guildId === DISCORD_ROLES.guildId;

    if (!roleId || !inGuild || !member) {
      logEvent("role_toggle", { outcome: "refused" });
      await interaction.reply({
        content: GENERIC_REFUSAL,
        flags: MessageFlags.Ephemeral,
        allowedMentions: { parse: [] },
      });
      return;
    }

    const store = deps.store ?? getStore();
    const limited = await isRateLimited(interaction.user.id, store);
    if (limited) {
      logEvent("role_toggle", { outcome: "rate_limited" });
      await interaction.reply({
        content: RATE_LIMITED_MESSAGE,
        flags: MessageFlags.Ephemeral,
        allowedMentions: { parse: [] },
      });
      return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const roleName = roleNameFor(roleId) as string;
    const add = !member.roles.cache.has(roleId);
    const toggleRole = deps.toggleRole ?? defaultToggleRole;
    const result = await toggleRole(member, roleId, add);

    if (!result.ok) {
      logEvent("role_toggle", { outcome: "role_error", role: roleName, status: result.status });
      await interaction.editReply({ content: ROLE_ERROR_MESSAGE, allowedMentions: { parse: [] } });
      return;
    }

    logEvent("role_toggle", { outcome: add ? "added" : "removed", role: roleName });
    await interaction.editReply({
      content: `${add ? "Added" : "Removed"} ${roleName}.`,
      allowedMentions: { parse: [] },
    });
  } catch {
    // handleRoleButton must never throw — a crash here would crash the
    // gateway process on Node 20 (unhandled rejection), same contract as
    // every other event handler in index.ts.
  }
}
