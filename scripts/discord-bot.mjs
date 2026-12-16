#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────
// discord-bot: a one-off operations tool for the ParseForge Discord bot
// (application 1481197331482153031, guild 1552413469301678122). Built for
// plan 05-08's G-05-16 gap closure (D-11): proving the crawler filter on
// production and clearing the crawler-posted #announcements backlog.
//
// Every write this script can perform (a bulk delete, a single delete, a
// channel post) requires an explicit `--execute` flag. Without it, every
// subcommand is read-only and prints what it WOULD do.
//
// The Interactions Endpoint URL is cleared and the gateway bot (bot/, on
// Railway) answers every interaction; parseforge.gg no longer has an
// interactions route. The `set-interactions-endpoint` subcommand stays for
// emergencies only.
//
// The bot token lives only in the gitignored bot/.env, loaded here with
// Node's own `process.loadEnvFile` so the value never reaches the shell or
// a command line. It is never printed, logged, or written to a file by this
// script; a non-2xx Discord response is reported by HTTP status and
// Discord's own numeric error code only — never a header, never the token.
//
// Subcommands:
//   roles
//     Read-only. Lists guild 1552413469301678122's roles (id, name, managed,
//     permissions, position) and the bot's own highest role position, marking
//     each role grantable (unmanaged and positioned below the bot) or not.
//     Built for plan 05-10's role picker (D-12): sourcing real role ids for
//     lib/discord-roles.json and confirming the bot can actually manage them.
//
//   scan-announcements [--codes-out FILE]
//     Read-only. Pages through the whole #announcements history (100 at a
//     time, newest first) and prints total/webhook-authored/pinned counts,
//     a per-UTC-day count, the oldest and newest message times, and how
//     many of the four known report-card codes it found. --codes-out writes
//     every report code found in a card embed URL to FILE, one per line.
//
//   purge-announcements --keep-after ISO [--execute --expect-delete N]
//     Buckets every #announcements message into exactly one of
//     keep_not_webhook / keep_pinned / keep_known / keep_after / too_old /
//     delete (first match wins, in that order) and prints every bucket's
//     count. Without --execute, nothing is deleted. With --execute, refuses
//     (exit 1, nothing deleted) unless too_old is 0, keep_known covers
//     exactly the four known codes once each, and the recomputed delete
//     count equals --expect-delete; then deletes the delete bucket in
//     batches of at most 100 via bulk-delete (a final batch of exactly one
//     id uses the single-message delete endpoint instead, since bulk
//     delete needs at least two), stopping at the first failed batch, and
//     finally re-scans and prints the remaining bucket counts.
//
//   post --channel NAME --file PATH [--execute]
//     Without --execute, prints the target channel and the file's text.
//     With --execute, posts the text as one message (allowed_mentions set
//     to parse nothing) and prints the new message id.
//
//   commands list
//     Read-only. Prints `global: N` and `guild: N` count lines, then every
//     command's scope, name and id.
//
//   commands retire [--execute]
//     Prints what it would remove (same shape as `commands list`). With
//     --execute, bulk-overwrites both the global and guild command lists
//     with an empty list (retiring /raid and /analyze — D-12), then lists
//     them again to confirm both scopes are empty.
//
//   set-interactions-endpoint --url URL [--execute]
//     Prints `current: VALUE` (the application's interactions_endpoint_url
//     read back from Discord, or "none") and `requested: URL`. With
//     --execute, PATCHes the new URL — Discord validates it by sending a
//     signed PING and a badly signed request to it before accepting — and
//     prints the result (success echoes the URL; a failed validation
//     returns HTTP 400 with Discord's own message).
//
//   set-interactions-endpoint --clear [--execute]
//     Plan 05.1-09 (D-05/D-08 relay). Same read-back as --url, but prints
//     `requested: none` and changes nothing without --execute. With
//     --execute, sends an empty string for interactions_endpoint_url (the
//     documented way to clear it); if Discord answers that with HTTP 400,
//     falls back to sending `null` instead and reports which of the two
//     forms Discord actually accepted. Prints `Updated.
//     interactions_endpoint_url: none` either way. Clearing this URL hands
//     every interaction for this application to the gateway bot instead of
//     parseforge.gg's HTTP route — only run --execute once the bot is
//     already live and ready to answer.
//
//   role-picker [--execute]
//     Reads lib/discord-roles.json, resolves #welcome, and checks the
//     channel for an existing message from this bot whose buttons use the
//     picker's custom-id prefix; if one exists, prints its id and refuses
//     (exit 1) rather than posting a second picker. Otherwise prints the
//     three planned messages (group heading as content; up to five
//     secondary buttons per row, custom ids computed the same way as
//     bot/src/roles.ts's custom ids). With --execute, posts
//     them in channel order and prints each new message id.
//
//   preflight
//     Read-only. Built for plan 05.1-03's production tracer. Prints
//     message_content_intent (on/off, from GET /applications/@me's flags
//     bit 18), interactions_endpoint_url (or "none"), the bot's effective
//     guild permissions — manage_threads, add_reactions, send_in_threads,
//     manage_channels, manage_roles, each yes/no, from the union of the
//     bot's own roles and @everyone — and one line each for the ops,
//     feedback_forum and feedback_text channels: id or "missing", plus
//     whether @everyone can view (ops, feedback_forum) or send
//     (feedback_text). Resolves by name AND channel type (forum = 15) so
//     the two channels named "feedback" are told apart. Plan 05.1-08 added
//     two more lines: feedback_forum also reports public: yes|no (view AND
//     send both allowed for @everyone), and feedback_archive reports the
//     id (or "missing") and read-only: yes|no for a text channel literally
//     named "feedback-archive".
//
//   feedback-forum --id ID --open [--execute]
//     Plan 05.1-08 (D-11). Refuses (exit 1) unless ID resolves to a type-15
//     (forum) channel. Prints the planned PATCH: topic re-read from
//     "### Copy: #feedback forum guidelines" in docs/DISCORD-SEED.md,
//     available_tags (the forum's existing tags kept by id, Bug 🐛 /
//     Feature 💡 added only if missing by name), the full replacement
//     permission_overwrites list (the @everyone overwrite changed to allow
//     VIEW_CHANNEL, SEND_MESSAGES, SEND_MESSAGES_IN_THREADS,
//     READ_MESSAGE_HISTORY and ADD_REACTIONS; every other existing
//     overwrite — Developer role, the bot's own member overwrite — kept
//     unchanged), and position (set to the old #feedback TEXT channel's
//     current position, so the forum takes its place in the channel list).
//     With --execute, PATCHes the forum. There is no subcommand that
//     deletes a channel.
//
//   archive-channel --id ID --name NAME [--execute]
//     Plan 05.1-08 (D-11). Refuses (exit 1) unless ID resolves to a type-0
//     (text) channel. Prints the planned PATCH: name NAME, topic re-read
//     from "### Copy: #feedback-archive topic" in docs/DISCORD-SEED.md, and
//     the full replacement permission_overwrites list (the @everyone
//     overwrite changed to allow VIEW_CHANNEL and READ_MESSAGE_HISTORY and
//     deny SEND_MESSAGES, SEND_MESSAGES_IN_THREADS, CREATE_PUBLIC_THREADS
//     and ADD_REACTIONS; every other existing overwrite kept unchanged).
//     With --execute, PATCHes the channel. Deliberately has no delete
//     subcommand — archiving, never deleting, is the only path this script
//     offers for the old #feedback channel.
//
//   bot-channels [--execute]
//     Refuses (exit 1) if a text channel #ops or a forum channel named
//     feedback already exists. Otherwise prints the two planned
//     channel-creation payloads and, with --execute, creates #ops (text;
//     @everyone denied View Channel; the Developer role and the bot's own
//     member allowed to view/post/react) and the feedback forum (forum;
//     @everyone denied View Channel; Developer and the bot allowed to
//     view/post-in-threads/react; topic set to the fenced block under
//     "### Copy: #feedback forum guidelines" in docs/DISCORD-SEED.md;
//     available_tags Bug 🐛 and Feature 💡). Prints both new channel ids.
//
//   thread-status --id ID
//     Read-only. Prints a forum thread's name, its archived flag and
//     message_count, how many of its latest 20 messages were authored by
//     the bot user, and the first 120 characters of the newest
//     bot-authored message. Never prints a member's message text or any
//     user id.
//
// Usage:
//   node scripts/discord-bot.mjs scan-announcements --codes-out /tmp/codes.txt
//   node scripts/discord-bot.mjs purge-announcements --keep-after 2026-09-28T05:16:39Z
//   node scripts/discord-bot.mjs purge-announcements --keep-after ... --execute --expect-delete 5289
//   node scripts/discord-bot.mjs post --channel changelog --file /tmp/changelog.txt
//   node scripts/discord-bot.mjs post --channel changelog --file /tmp/changelog.txt --execute
//   node scripts/discord-bot.mjs commands list
//   node scripts/discord-bot.mjs commands retire --execute
//   node scripts/discord-bot.mjs set-interactions-endpoint --url https://parseforge.gg/api/discord/interactions --execute
//   node scripts/discord-bot.mjs set-interactions-endpoint --clear
//   node scripts/discord-bot.mjs set-interactions-endpoint --clear --execute
//   node scripts/discord-bot.mjs role-picker --execute
//   node scripts/discord-bot.mjs preflight
//   node scripts/discord-bot.mjs bot-channels
//   node scripts/discord-bot.mjs bot-channels --execute
//   node scripts/discord-bot.mjs thread-status --id 1400000000000000000
//   node scripts/discord-bot.mjs feedback-forum --id 1554569518049923153 --open
//   node scripts/discord-bot.mjs feedback-forum --id 1554569518049923153 --open --execute
//   node scripts/discord-bot.mjs archive-channel --id 1552413587094376620 --name feedback-archive
//   node scripts/discord-bot.mjs archive-channel --id 1552413587094376620 --name feedback-archive --execute
//
// Exit codes:
//   0  -> command completed (read-only report, or a write that succeeded)
//   1  -> a write refused its safety checks, or a batch/delete/post failed
//   2  -> usage error or missing DISCORD_TOKEN
// ─────────────────────────────────────────────────────────────────────────

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import process from "node:process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const DISCORD_API_BASE = "https://discord.com/api/v10";
const USER_AGENT = "DiscordBot (https://parseforge.gg, 1.0)";
const APPLICATION_ID = "1481197331482153031";
const GUILD_ID = "1552413469301678122";
const ANNOUNCEMENTS_CHANNEL_NAME = "announcements";
const WELCOME_CHANNEL_NAME = "welcome";
const OPS_CHANNEL_NAME = "ops";
const FEEDBACK_CHANNEL_NAME = "feedback";
const FEEDBACK_ARCHIVE_CHANNEL_NAME = "feedback-archive";
const REQUEST_TIMEOUT_MS = 15000;
const MAX_429_RETRIES = 5;

// Plan 05.1-03's <interfaces> block. Developer role id (used to gate #ops and the
// feedback forum to Zev only) and the two Discord channel type constants this plan
// tells apart by type, not just name.
const DEVELOPER_ROLE_ID = "1553974788224192533";
const CHANNEL_TYPE_TEXT = 0;
const CHANNEL_TYPE_FORUM = 15;

// Discord permission bits this plan reads or writes (BigInt — some exceed 2^32).
// Values confirmed against plan 05.1-03's <interfaces> block and Discord's own bit
// ordering (1 << n for each named permission).
const PERM = {
  VIEW_CHANNEL: 1024n,
  SEND_MESSAGES: 2048n,
  MANAGE_CHANNELS: 16n,
  EMBED_LINKS: 16384n,
  READ_MESSAGE_HISTORY: 65536n,
  ADD_REACTIONS: 64n,
  MANAGE_ROLES: 268435456n,
  MANAGE_THREADS: 17179869184n,
  SEND_MESSAGES_IN_THREADS: 274877906944n,
  CREATE_PUBLIC_THREADS: 34359738368n,
};

// ApplicationFlags bits (GET /applications/@me's `flags`): GATEWAY_MESSAGE_CONTENT is
// bit 18, the limited variant is bit 19 (plan 05.1-03's <interfaces> block). An unverified
// app (under 100 servers, like ParseForge) only ever gets the limited bit when the toggle is
// on, so either bit means the gateway will accept the MessageContent intent.
const APP_FLAG_MESSAGE_CONTENT = 1 << 18;
const APP_FLAG_MESSAGE_CONTENT_LIMITED = 1 << 19;

// D-11 (b): the only four #announcements cards this purge must never touch.
const KNOWN_CODES = ["ZjKgNYxVcAqR8pGJ", "CyhwP713Dqf8RWvZ", "yGR3dVTwr71Hc68D", "n6zb8WYBcf1LGKNa"];

// A message id's creation time (this plan's <interfaces> block).
const DISCORD_EPOCH_MS = 1420070400000n;

// Discord only bulk-deletes messages younger than 14 days; stay one hour
// inside that boundary so a message does not age out mid-run.
const TOO_OLD_MS = 14 * 24 * 60 * 60 * 1000 - 60 * 60 * 1000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Loads DISCORD_TOKEN from bot/.env inside this process. The value is
 * returned to the caller and used only as an in-memory fetch header — never
 * printed, logged, or passed on a command line.
 */
function loadToken() {
  const envPath = path.join(REPO_ROOT, "bot", ".env");
  try {
    process.loadEnvFile(envPath);
  } catch (err) {
    if (err?.code !== "ENOENT") {
      console.error(`Failed to read bot/.env: ${err?.code ?? "unknown error"}`);
      process.exit(2);
    }
  }
  const token = process.env.DISCORD_TOKEN;
  if (!token) {
    console.error("Missing required environment variable: DISCORD_TOKEN (expected in bot/.env)");
    process.exit(2);
  }
  return token;
}

/**
 * One REST call against Discord's v10 API as the ParseForge bot. Waits out
 * a 429 using the body's retry_after (at most MAX_429_RETRIES times), waits
 * when X-RateLimit-Remaining hits 0, and on any non-2xx throws an Error
 * whose message carries only the method, path, HTTP status, and Discord's
 * numeric error code.
 */
async function discordRequest(token, method, apiPath, body) {
  for (let attempt = 0; attempt <= MAX_429_RETRIES; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let res;
    try {
      res = await fetch(`${DISCORD_API_BASE}${apiPath}`, {
        method,
        headers: {
          Authorization: `Bot ${token}`,
          "User-Agent": USER_AGENT,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429 && attempt < MAX_429_RETRIES) {
      const retryBody = await res.json().catch(() => ({}));
      const retryAfterSec = typeof retryBody.retry_after === "number" ? retryBody.retry_after : 1;
      await sleep(retryAfterSec * 1000 + 50);
      continue;
    }

    const remaining = res.headers.get("x-ratelimit-remaining");
    const resetAfter = res.headers.get("x-ratelimit-reset-after");
    if (remaining === "0" && resetAfter) {
      await sleep(Number(resetAfter) * 1000 + 50);
    }

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(`Discord ${method} ${apiPath} -> HTTP ${res.status}, code ${errJson.code ?? "unknown"}`);
    }

    if (res.status === 204) return null;
    return res.json();
  }
  throw new Error(`Discord ${method} ${apiPath} exceeded ${MAX_429_RETRIES} rate-limit retries`);
}

async function resolveChannelId(token, guildId, name) {
  const channels = await discordRequest(token, "GET", `/guilds/${guildId}/channels`);
  const channel = channels.find((c) => c.name === name);
  if (!channel) {
    console.error(`Channel #${name} not found in guild ${guildId}`);
    process.exit(2);
  }
  return channel.id;
}

/** Pages the whole channel history, newest first, 100 at a time. */
async function fetchAllMessages(token, channelId) {
  const messages = [];
  let before;
  for (;;) {
    const qs = new URLSearchParams({ limit: "100" });
    if (before) qs.set("before", before);
    const page = await discordRequest(token, "GET", `/channels/${channelId}/messages?${qs}`);
    if (!page || page.length === 0) break;
    messages.push(...page);
    before = page[page.length - 1].id;
    if (page.length < 100) break;
  }
  return messages;
}

function snowflakeToDate(id) {
  const ms = (BigInt(id) >> 22n) + DISCORD_EPOCH_MS;
  return new Date(Number(ms));
}

/** A card carries its report code in embeds[0].url (e.g. .../analyze/CODE). */
function extractCodeFromMessage(message) {
  const url = message.embeds?.[0]?.url;
  if (!url) return null;
  const match = url.match(/\/analyze\/([A-Za-z0-9]{10,20})/);
  return match ? match[1] : null;
}

function utcDay(date) {
  return date.toISOString().slice(0, 10);
}

function perDayCounts(dates) {
  const counts = new Map();
  for (const d of dates) {
    const key = utcDay(d);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b));
}

/**
 * True when role `a` sits strictly below role `b` in the guild's real role
 * hierarchy. Discord's `position` field is not guaranteed unique — when two
 * roles it creates in quick succession land on the same `position` value
 * (observed for every role plan 05-07's bot created here), the tiebreak is
 * the role id: the role created FIRST (the smaller snowflake) sits higher.
 * This is the same rule discord.py's `Role.__lt__` and discord.js's
 * `RoleManager.comparePositions` implement — not a ParseForge invention.
 */
function roleBelow(a, b) {
  if (a.position !== b.position) return a.position < b.position;
  return BigInt(a.id) > BigInt(b.id);
}

/**
 * Read-only. Lists every role in the ParseForge guild with its id, name,
 * managed flag, permissions and position, and whether the bot can currently
 * manage it (unmanaged and positioned below the bot's own highest role, per
 * `roleBelow`'s id-tiebreak, not the raw `position` field alone).
 */
async function cmdRoles(token) {
  const me = await discordRequest(token, "GET", "/users/@me");
  const member = await discordRequest(token, "GET", `/guilds/${GUILD_ID}/members/${me.id}`);
  const roles = await discordRequest(token, "GET", `/guilds/${GUILD_ID}/roles`);
  const byId = new Map(roles.map((r) => [r.id, r]));
  const botRoles = member.roles.map((id) => byId.get(id)).filter(Boolean);
  const botTopRole = botRoles.reduce(
    (top, r) => (top === null || roleBelow(top, r) ? r : top),
    null,
  );

  console.log(`guild: ${GUILD_ID}`);
  console.log(`bot user: ${me.id} (${me.username})`);
  console.log(
    `bot's own roles: ${botRoles.map((r) => `${r.name} (id=${r.id}, pos=${r.position})`).join(", ") || "none"}`,
  );
  console.log(
    `bot's highest role: ${botTopRole ? `${botTopRole.name} (id=${botTopRole.id}, pos=${botTopRole.position})` : "none — @everyone only"}`,
  );
  console.log("roles (sorted highest first, by real hierarchy order):");
  const sorted = [...roles].sort((a, b) => (roleBelow(a, b) ? 1 : roleBelow(b, a) ? -1 : 0));
  for (const r of sorted) {
    const grantable = !r.managed && botTopRole !== null && roleBelow(r, botTopRole) && r.id !== botTopRole.id;
    console.log(
      `  id=${r.id} pos=${r.position} managed=${r.managed} permissions=${r.permissions} grantable=${grantable} name=${r.name}`,
    );
  }
}

async function cmdScanAnnouncements(token, args) {
  const channelId = await resolveChannelId(token, GUILD_ID, ANNOUNCEMENTS_CHANNEL_NAME);
  const messages = await fetchAllMessages(token, channelId);

  const dates = messages.map((m) => snowflakeToDate(m.id));
  const webhookCount = messages.filter((m) => m.webhook_id).length;
  const pinnedCount = messages.filter((m) => m.pinned).length;
  const codesFound = new Set(messages.map(extractCodeFromMessage).filter(Boolean));
  const knownFound = KNOWN_CODES.filter((c) => codesFound.has(c));

  console.log("#announcements scan");
  console.log(`  total: ${messages.length}`);
  console.log(`  webhook-authored: ${webhookCount}`);
  console.log(`  pinned: ${pinnedCount}`);
  console.log(`  oldest: ${dates.length ? new Date(Math.min(...dates.map((d) => d.getTime()))).toISOString() : "n/a"}`);
  console.log(`  newest: ${dates.length ? new Date(Math.max(...dates.map((d) => d.getTime()))).toISOString() : "n/a"}`);
  console.log(`  known codes found: ${knownFound.length}/${KNOWN_CODES.length} (${knownFound.join(", ") || "none"})`);
  console.log("  per-UTC-day counts:");
  for (const [day, count] of perDayCounts(dates)) {
    console.log(`    ${day}: ${count}`);
  }

  const codesOutIdx = args.indexOf("--codes-out");
  if (codesOutIdx !== -1) {
    const outPath = args[codesOutIdx + 1];
    if (!outPath) {
      console.error("--codes-out requires a file path");
      process.exit(2);
    }
    const sorted = [...codesFound].sort();
    writeFileSync(outPath, sorted.length ? sorted.join("\n") + "\n" : "", "utf8");
    console.log(`Wrote ${sorted.length} report code(s) to ${outPath}`);
  }
}

/**
 * Buckets every message into exactly one of the six D-11 (b) buckets,
 * first match wins. Shared by the dry run, the pre-execute recompute, and
 * the post-delete re-scan so all three report identically.
 */
function bucketMessages(messages, keepAfterMs, nowMs) {
  const buckets = {
    keep_not_webhook: [],
    keep_pinned: [],
    keep_known: [],
    keep_after: [],
    too_old: [],
    delete: [],
  };
  for (const m of messages) {
    const created = snowflakeToDate(m.id);
    if (!m.webhook_id) {
      buckets.keep_not_webhook.push(m);
      continue;
    }
    if (m.pinned) {
      buckets.keep_pinned.push(m);
      continue;
    }
    const code = extractCodeFromMessage(m);
    if (code && KNOWN_CODES.includes(code)) {
      buckets.keep_known.push({ message: m, code, created });
      continue;
    }
    if (created.getTime() >= keepAfterMs) {
      buckets.keep_after.push(m);
      continue;
    }
    if (nowMs - created.getTime() > TOO_OLD_MS) {
      buckets.too_old.push(m);
      continue;
    }
    buckets.delete.push(m);
  }
  return buckets;
}

function printBuckets(buckets, label) {
  console.log(label);
  console.log(`  total: ${Object.values(buckets).reduce((n, b) => n + b.length, 0)}`);
  console.log(`  keep_not_webhook: ${buckets.keep_not_webhook.length}`);
  console.log(`  keep_pinned: ${buckets.keep_pinned.length}`);
  console.log(
    `  keep_known: ${buckets.keep_known.length} (${buckets.keep_known.map((k) => k.code).join(", ") || "none"})`,
  );
  console.log(`  keep_after: ${buckets.keep_after.length}`);
  console.log(`  too_old: ${buckets.too_old.length}`);
  console.log(`  delete: ${buckets.delete.length}`);
  if (buckets.delete.length > 0) {
    const dates = buckets.delete.map((m) => snowflakeToDate(m.id));
    console.log(`  delete bucket oldest: ${new Date(Math.min(...dates.map((d) => d.getTime()))).toISOString()}`);
    console.log(`  delete bucket newest: ${new Date(Math.max(...dates.map((d) => d.getTime()))).toISOString()}`);
    console.log("  delete bucket per-UTC-day counts:");
    for (const [day, count] of perDayCounts(dates)) {
      console.log(`    ${day}: ${count}`);
    }
  }
}

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

async function cmdPurgeAnnouncements(token, args) {
  const keepAfterIdx = args.indexOf("--keep-after");
  if (keepAfterIdx === -1 || !args[keepAfterIdx + 1]) {
    console.error("purge-announcements requires --keep-after ISO");
    process.exit(2);
  }
  const keepAfter = new Date(args[keepAfterIdx + 1]);
  if (Number.isNaN(keepAfter.getTime())) {
    console.error(`--keep-after value is not a valid date: ${args[keepAfterIdx + 1]}`);
    process.exit(2);
  }
  const execute = args.includes("--execute");
  const expectDeleteIdx = args.indexOf("--expect-delete");
  const expectDelete = expectDeleteIdx !== -1 ? Number(args[expectDeleteIdx + 1]) : null;
  if (execute && (expectDelete === null || Number.isNaN(expectDelete))) {
    console.error("--execute requires --expect-delete N");
    process.exit(2);
  }

  const channelId = await resolveChannelId(token, GUILD_ID, ANNOUNCEMENTS_CHANNEL_NAME);
  const messages = await fetchAllMessages(token, channelId);
  const buckets = bucketMessages(messages, keepAfter.getTime(), Date.now());
  printBuckets(buckets, `purge-announcements dry run (keep-after ${keepAfter.toISOString()})`);

  if (!execute) {
    console.log("Dry run only — nothing deleted. Pass --execute --expect-delete N to delete.");
    return;
  }

  const knownCodesPresent = new Set(buckets.keep_known.map((k) => k.code));
  const duplicateKnown = buckets.keep_known.length !== knownCodesPresent.size;
  if (buckets.too_old.length !== 0) {
    console.error(`Refusing to execute: ${buckets.too_old.length} candidate(s) are already too_old.`);
    process.exit(1);
  }
  if (knownCodesPresent.size !== KNOWN_CODES.length || duplicateKnown) {
    console.error(
      `Refusing to execute: expected exactly the ${KNOWN_CODES.length} known codes each once, ` +
        `found ${buckets.keep_known.length} keep_known message(s) covering ${knownCodesPresent.size} distinct code(s).`,
    );
    process.exit(1);
  }
  if (buckets.delete.length !== expectDelete) {
    console.error(
      `Refusing to execute: recomputed delete count ${buckets.delete.length} does not match --expect-delete ${expectDelete}.`,
    );
    process.exit(1);
  }

  console.log(`Deleting ${buckets.delete.length} message(s)...`);
  const ids = buckets.delete.map((m) => m.id);
  const batches = chunk(ids, 100);
  let deletedCount = 0;
  let stoppedEarly = false;
  for (const batch of batches) {
    try {
      if (batch.length === 1) {
        await discordRequest(token, "DELETE", `/channels/${channelId}/messages/${batch[0]}`);
      } else {
        await discordRequest(token, "POST", `/channels/${channelId}/messages/bulk-delete`, {
          messages: batch,
        });
      }
      deletedCount += batch.length;
      console.log(`  progress: ${deletedCount}/${ids.length} deleted`);
    } catch (err) {
      console.error(
        `Batch failed after deleting ${deletedCount}/${ids.length}: ${err instanceof Error ? err.message : String(err)}`,
      );
      stoppedEarly = true;
      break;
    }
  }

  console.log("Re-scanning #announcements...");
  const rescanned = await fetchAllMessages(token, channelId);
  const rescannedBuckets = bucketMessages(rescanned, keepAfter.getTime(), Date.now());
  printBuckets(rescannedBuckets, "purge-announcements post-delete re-scan");

  if (stoppedEarly) {
    process.exit(1);
  }
}

async function cmdPost(token, args) {
  const channelIdx = args.indexOf("--channel");
  const fileIdx = args.indexOf("--file");
  if (channelIdx === -1 || !args[channelIdx + 1] || fileIdx === -1 || !args[fileIdx + 1]) {
    console.error("post requires --channel NAME --file PATH");
    process.exit(2);
  }
  const channelName = args[channelIdx + 1];
  const filePath = args[fileIdx + 1];
  const execute = args.includes("--execute");
  const text = readFileSync(filePath, "utf8");

  const channelId = await resolveChannelId(token, GUILD_ID, channelName);
  console.log(`Target channel: #${channelName} (${channelId})`);
  console.log("Text:");
  console.log(text);

  if (!execute) {
    console.log("Dry run only — nothing posted. Pass --execute to post.");
    return;
  }

  const message = await discordRequest(token, "POST", `/channels/${channelId}/messages`, {
    content: text,
    allowed_mentions: { parse: [] },
  });
  console.log(`Posted message id ${message.id}`);
}

/** Reads both the application's global and this guild's command lists. */
async function fetchCommands(token) {
  const global = await discordRequest(token, "GET", `/applications/${APPLICATION_ID}/commands`);
  const guild = await discordRequest(
    token,
    "GET",
    `/applications/${APPLICATION_ID}/guilds/${GUILD_ID}/commands`,
  );
  return { global, guild };
}

function printCommandList(global, guild) {
  console.log(`global: ${global.length}`);
  console.log(`guild: ${guild.length}`);
  for (const c of global) console.log(`  scope=global name=${c.name} id=${c.id}`);
  for (const c of guild) console.log(`  scope=guild name=${c.name} id=${c.id}`);
}

async function cmdCommandsList(token) {
  const { global, guild } = await fetchCommands(token);
  printCommandList(global, guild);
}

/**
 * D-12: `/raid` and `/analyze` (the only commands this application has ever
 * registered) are retired, not ported. A `PUT` of an empty command list
 * unregisters everything in that scope; restoring them means re-running
 * `bot/src/index.ts`'s `registerCommands`.
 */
async function cmdCommandsRetire(token, args) {
  const execute = args.includes("--execute");
  const { global, guild } = await fetchCommands(token);
  console.log("Would remove:");
  printCommandList(global, guild);

  if (!execute) {
    console.log("Dry run only — nothing retired. Pass --execute to unregister.");
    return;
  }

  await discordRequest(token, "PUT", `/applications/${APPLICATION_ID}/commands`, []);
  await discordRequest(token, "PUT", `/applications/${APPLICATION_ID}/guilds/${GUILD_ID}/commands`, []);
  console.log("Retired. Current state:");
  await cmdCommandsList(token);
}

async function cmdSetInteractionsEndpoint(token, args) {
  const urlIdx = args.indexOf("--url");
  const clear = args.includes("--clear");
  if (clear && urlIdx !== -1) {
    console.error("set-interactions-endpoint accepts --url URL or --clear, not both");
    process.exit(2);
  }
  if (!clear && (urlIdx === -1 || !args[urlIdx + 1])) {
    console.error("set-interactions-endpoint requires --url URL or --clear");
    process.exit(2);
  }
  const requestedUrl = clear ? null : args[urlIdx + 1];
  const execute = args.includes("--execute");

  const app = await discordRequest(token, "GET", "/applications/@me");
  console.log(`current: ${app.interactions_endpoint_url ?? "none"}`);
  console.log(`requested: ${clear ? "none" : requestedUrl}`);

  if (!execute) {
    console.log("Dry run only — nothing changed. Pass --execute to update.");
    return;
  }

  if (clear) {
    // Discord's documented way to clear interactions_endpoint_url is an
    // empty string. Some application configurations answer that with a 400
    // instead; when that happens, fall back to sending `null` and report
    // which of the two forms Discord actually accepted.
    try {
      const updated = await discordRequest(token, "PATCH", "/applications/@me", {
        interactions_endpoint_url: "",
      });
      console.log(
        `Updated (empty string accepted). interactions_endpoint_url: ${updated.interactions_endpoint_url ?? "none"}`,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (!message.includes("HTTP 400")) throw err;
      const updated = await discordRequest(token, "PATCH", "/applications/@me", {
        interactions_endpoint_url: null,
      });
      console.log(
        `Updated (null accepted after empty string was rejected). interactions_endpoint_url: ${updated.interactions_endpoint_url ?? "none"}`,
      );
    }
    return;
  }

  // Discord validates the new URL itself (a signed PING, then a badly
  // signed request) before accepting the PATCH; a validation failure comes
  // back as a 400 with Discord's own message, surfaced by discordRequest's
  // existing error formatting.
  const updated = await discordRequest(token, "PATCH", "/applications/@me", {
    interactions_endpoint_url: requestedUrl,
  });
  console.log(`Updated. interactions_endpoint_url: ${updated.interactions_endpoint_url}`);
}

/** Same custom-id format as the bot's handler in bot/src/roles.ts. */
function pickerCustomId(prefix, roleId) {
  return `${prefix}${roleId}`;
}

function loadRolesTable() {
  const raw = readFileSync(path.join(REPO_ROOT, "lib", "discord-roles.json"), "utf8");
  return JSON.parse(raw);
}

async function cmdRolePicker(token, args) {
  const execute = args.includes("--execute");
  const roles = loadRolesTable();
  const channelId = await resolveChannelId(token, GUILD_ID, WELCOME_CHANNEL_NAME);
  const me = await discordRequest(token, "GET", "/users/@me");

  const messages = await fetchAllMessages(token, channelId);
  const existing = messages.find(
    (m) =>
      m.author?.id === me.id &&
      (m.components ?? []).some((row) =>
        (row.components ?? []).some(
          (c) => typeof c.custom_id === "string" && c.custom_id.startsWith(roles.customIdPrefix),
        ),
      ),
  );
  if (existing) {
    console.error(`Role picker already present in #welcome: message id ${existing.id}`);
    process.exit(1);
  }

  const plannedMessages = roles.groups.map((group) => ({
    content: group.heading,
    components: chunk(group.roles, 5).map((rowRoles) => ({
      type: 1,
      components: rowRoles.map((r) => ({
        type: 2,
        style: 2,
        label: r.name,
        custom_id: pickerCustomId(roles.customIdPrefix, r.id),
      })),
    })),
  }));

  console.log(`Target channel: #welcome (${channelId})`);
  for (const [i, msg] of plannedMessages.entries()) {
    console.log(`Message ${i + 1}: "${msg.content}"`);
    for (const row of msg.components) {
      console.log(`  row: ${row.components.map((c) => c.label).join(", ")}`);
    }
  }

  if (!execute) {
    console.log("Dry run only — nothing posted. Pass --execute to post.");
    return;
  }

  const postedIds = [];
  for (const msg of plannedMessages) {
    const posted = await discordRequest(token, "POST", `/channels/${channelId}/messages`, {
      content: msg.content,
      components: msg.components,
      allowed_mentions: { parse: [] },
    });
    postedIds.push(posted.id);
    console.log(`Posted message id ${posted.id}`);
  }
  console.log(`Posted ${postedIds.length} message(s): ${postedIds.join(", ")}`);
}

/**
 * Reads the first fenced code block under `heading` in docs/DISCORD-SEED.md.
 * Shared by readForumGuidelines (forum topic) and readArchiveTopic
 * (the #feedback-archive topic, plan 05.1-08).
 */
function readSeedCopyBlock(heading) {
  const seedPath = path.join(REPO_ROOT, "docs", "DISCORD-SEED.md");
  const content = readFileSync(seedPath, "utf8");
  const headingIdx = content.indexOf(heading);
  if (headingIdx === -1) {
    console.error(`docs/DISCORD-SEED.md is missing "${heading}"`);
    process.exit(2);
  }
  const afterHeading = content.slice(headingIdx + heading.length);
  const fenceStart = afterHeading.indexOf("```");
  const fenceEnd = fenceStart === -1 ? -1 : afterHeading.indexOf("```", fenceStart + 3);
  if (fenceStart === -1 || fenceEnd === -1) {
    console.error(`Could not find a fenced code block under "${heading}" in docs/DISCORD-SEED.md`);
    process.exit(2);
  }
  return afterHeading.slice(fenceStart + 3, fenceEnd).trim();
}

/**
 * Reads the fenced block under "### Copy: #feedback forum guidelines" in
 * docs/DISCORD-SEED.md — the text bot-channels sets as the new forum's topic,
 * and feedback-forum --open re-reads it so the live topic never drifts from
 * this file.
 */
function readForumGuidelines() {
  return readSeedCopyBlock("### Copy: #feedback forum guidelines");
}

/**
 * Reads the fenced block under "### Copy: #feedback-archive topic" in
 * docs/DISCORD-SEED.md — the text archive-channel sets as the old #feedback
 * channel's topic once it becomes the read-only archive (plan 05.1-08, D-11).
 */
function readArchiveTopic() {
  return readSeedCopyBlock("### Copy: #feedback-archive topic");
}

/**
 * Whether @everyone can exercise `capability` ("view" or "send") in `channel`,
 * from that channel's own permission_overwrites only (no category inheritance —
 * this plan's channels are created with no parent category). No overwrite for
 * @everyone means the guild default (not denied) applies.
 */
function everyoneCan(channel, capability) {
  const bit = capability === "view" ? PERM.VIEW_CHANNEL : PERM.SEND_MESSAGES;
  const overwrite = (channel.permission_overwrites ?? []).find((o) => o.id === GUILD_ID);
  if (!overwrite) return true;
  const deny = BigInt(overwrite.deny ?? "0");
  if ((deny & bit) !== 0n) return false;
  return true;
}

function printChannelPreflightLine(label, channel, capability) {
  if (!channel) {
    console.log(`${label}: missing`);
    return;
  }
  const verb = capability === "view" ? "view" : "send";
  console.log(`${label}: ${channel.id} (@everyone can ${verb}: ${everyoneCan(channel, capability) ? "yes" : "no"})`);
}

/**
 * Read-only. Prints the Message Content intent, the interactions endpoint,
 * the bot's effective guild permissions, and the state of the ops/feedback
 * channels — the exact snapshot plan 05.1-03's Task 2 checkpoint needs
 * before the developer decides whether to go live.
 */
async function cmdPreflight(token) {
  const app = await discordRequest(token, "GET", "/applications/@me");
  const flags = typeof app.flags === "number" ? app.flags : 0;
  const messageContent =
    (flags & APP_FLAG_MESSAGE_CONTENT) !== 0
      ? "on"
      : (flags & APP_FLAG_MESSAGE_CONTENT_LIMITED) !== 0
        ? "on (limited — unverified app)"
        : "off";
  console.log(`message_content_intent: ${messageContent}`);
  console.log(`interactions_endpoint_url: ${app.interactions_endpoint_url ?? "none"}`);

  const me = await discordRequest(token, "GET", "/users/@me");
  const member = await discordRequest(token, "GET", `/guilds/${GUILD_ID}/members/${me.id}`);
  const roles = await discordRequest(token, "GET", `/guilds/${GUILD_ID}/roles`);
  const everyoneRole = roles.find((r) => r.id === GUILD_ID);
  const botRoles = member.roles.map((id) => roles.find((r) => r.id === id)).filter(Boolean);

  let unionPerms = 0n;
  if (everyoneRole) unionPerms |= BigInt(everyoneRole.permissions);
  for (const r of botRoles) unionPerms |= BigInt(r.permissions);
  const has = (bit) => (unionPerms & bit) !== 0n;

  console.log(`manage_threads: ${has(PERM.MANAGE_THREADS) ? "yes" : "no"}`);
  console.log(`add_reactions: ${has(PERM.ADD_REACTIONS) ? "yes" : "no"}`);
  console.log(`send_in_threads: ${has(PERM.SEND_MESSAGES_IN_THREADS) ? "yes" : "no"}`);
  console.log(`manage_channels: ${has(PERM.MANAGE_CHANNELS) ? "yes" : "no"}`);
  console.log(`manage_roles: ${has(PERM.MANAGE_ROLES) ? "yes" : "no"}`);

  const channels = await discordRequest(token, "GET", `/guilds/${GUILD_ID}/channels`);
  const opsChannel = channels.find((c) => c.name === OPS_CHANNEL_NAME && c.type === CHANNEL_TYPE_TEXT);
  const feedbackForum = channels.find((c) => c.name === FEEDBACK_CHANNEL_NAME && c.type === CHANNEL_TYPE_FORUM);
  const feedbackText = channels.find((c) => c.name === FEEDBACK_CHANNEL_NAME && c.type === CHANNEL_TYPE_TEXT);
  const feedbackArchive = channels.find(
    (c) => c.name === FEEDBACK_ARCHIVE_CHANNEL_NAME && c.type === CHANNEL_TYPE_TEXT,
  );

  printChannelPreflightLine("ops", opsChannel, "view");
  if (feedbackForum) {
    const canView = everyoneCan(feedbackForum, "view");
    const canSend = everyoneCan(feedbackForum, "send");
    console.log(
      `feedback_forum: ${feedbackForum.id} (@everyone can view: ${canView ? "yes" : "no"}) public: ${
        canView && canSend ? "yes" : "no"
      }`,
    );
  } else {
    console.log("feedback_forum: missing");
  }
  printChannelPreflightLine("feedback_text", feedbackText, "send");
  if (feedbackArchive) {
    // Plan 05.1-08 (D-11): "read-only" means @everyone cannot send — the
    // archive otherwise stays viewable with its full history and pinned note.
    const readOnly = !everyoneCan(feedbackArchive, "send");
    console.log(`feedback_archive: ${feedbackArchive.id} (read-only: ${readOnly ? "yes" : "no"})`);
  } else {
    console.log("feedback_archive: missing");
  }
}

/**
 * Creates the two private channels D-03/D-04/D-11 need: #ops (text) and the
 * feedback forum. Refuses if either already exists. Read-only without
 * --execute (prints both planned payloads).
 */
async function cmdBotChannels(token, args) {
  const execute = args.includes("--execute");
  const channels = await discordRequest(token, "GET", `/guilds/${GUILD_ID}/channels`);
  const existingOps = channels.find((c) => c.name === OPS_CHANNEL_NAME && c.type === CHANNEL_TYPE_TEXT);
  const existingForum = channels.find((c) => c.name === FEEDBACK_CHANNEL_NAME && c.type === CHANNEL_TYPE_FORUM);
  if (existingOps || existingForum) {
    const parts = [];
    if (existingOps) parts.push(`#ops already exists (id=${existingOps.id})`);
    if (existingForum) parts.push(`forum "feedback" already exists (id=${existingForum.id})`);
    console.error(`Refusing to create: ${parts.join("; ")}`);
    process.exit(1);
  }

  const me = await discordRequest(token, "GET", "/users/@me");
  const guidelines = readForumGuidelines();

  const opsPayload = {
    name: OPS_CHANNEL_NAME,
    type: CHANNEL_TYPE_TEXT,
    permission_overwrites: [
      { id: GUILD_ID, type: 0, allow: "0", deny: String(PERM.VIEW_CHANNEL) },
      {
        id: DEVELOPER_ROLE_ID,
        type: 0,
        allow: String(PERM.VIEW_CHANNEL | PERM.SEND_MESSAGES | PERM.READ_MESSAGE_HISTORY | PERM.ADD_REACTIONS),
        deny: "0",
      },
      {
        id: me.id,
        type: 1,
        allow: String(
          PERM.VIEW_CHANNEL | PERM.SEND_MESSAGES | PERM.EMBED_LINKS | PERM.READ_MESSAGE_HISTORY | PERM.ADD_REACTIONS,
        ),
        deny: "0",
      },
    ],
  };

  const forumPayload = {
    name: FEEDBACK_CHANNEL_NAME,
    type: CHANNEL_TYPE_FORUM,
    topic: guidelines,
    available_tags: [
      { name: "Bug", emoji_name: "🐛" },
      { name: "Feature", emoji_name: "💡" },
    ],
    permission_overwrites: [
      { id: GUILD_ID, type: 0, allow: "0", deny: String(PERM.VIEW_CHANNEL) },
      {
        id: DEVELOPER_ROLE_ID,
        type: 0,
        allow: String(
          PERM.VIEW_CHANNEL |
            PERM.SEND_MESSAGES |
            PERM.SEND_MESSAGES_IN_THREADS |
            PERM.READ_MESSAGE_HISTORY |
            PERM.ADD_REACTIONS,
        ),
        deny: "0",
      },
      {
        id: me.id,
        type: 1,
        allow: String(
          PERM.VIEW_CHANNEL |
            PERM.SEND_MESSAGES_IN_THREADS |
            PERM.EMBED_LINKS |
            PERM.READ_MESSAGE_HISTORY |
            PERM.ADD_REACTIONS,
        ),
        deny: "0",
      },
    ],
  };

  console.log("Planned #ops payload:");
  console.log(JSON.stringify(opsPayload, null, 2));
  console.log("Planned feedback forum payload:");
  console.log(JSON.stringify(forumPayload, null, 2));

  if (!execute) {
    console.log("Dry run only — nothing created. Pass --execute to create.");
    return;
  }

  const createdOps = await discordRequest(token, "POST", `/guilds/${GUILD_ID}/channels`, opsPayload);
  console.log(`Created #ops: ${createdOps.id}`);
  const createdForum = await discordRequest(token, "POST", `/guilds/${GUILD_ID}/channels`, forumPayload);
  console.log(`Created feedback forum: ${createdForum.id}`);
}

/**
 * Builds the replacement permission_overwrites array for a channel, keeping
 * every existing overwrite EXCEPT @everyone's, which is replaced wholesale
 * with the given allow/deny pair. Discord's PATCH replaces the whole list,
 * so every kept overwrite (Developer role, the bot's own member overwrite)
 * must be sent back unchanged alongside the new @everyone entry.
 */
function replaceEveryoneOverwrite(existingOverwrites, allow, deny) {
  const kept = (existingOverwrites ?? []).filter((o) => o.id !== GUILD_ID);
  return [{ id: GUILD_ID, type: 0, allow: String(allow), deny: String(deny) }, ...kept];
}

/**
 * Merges a forum's existing available_tags (kept by id, never dropped) with
 * Bug 🐛 / Feature 💡, added only if a same-named tag isn't already present.
 * Discord's PATCH replaces the whole available_tags array, so every existing
 * tag must be sent back alongside any newly added ones.
 */
function mergeForumTags(existingTags) {
  const tags = [...(existingTags ?? [])];
  const hasByName = (name) => tags.some((t) => t.name.toLowerCase() === name.toLowerCase());
  if (!hasByName("Bug")) tags.push({ name: "Bug", emoji_name: "🐛" });
  if (!hasByName("Feature")) tags.push({ name: "Feature", emoji_name: "💡" });
  return tags;
}

/**
 * Plan 05.1-08 (D-11): opens the private feedback forum to @everyone. Refuses
 * (exit 1) unless --id resolves to a type-15 (forum) channel. The forum's
 * topic is re-read from docs/DISCORD-SEED.md on every run, so the live topic
 * can never drift from the guidelines file. Position is set to the OLD
 * #feedback text channel's current position, so the forum takes its place in
 * the visible channel list; the old text channel itself is never touched by
 * this subcommand (archive-channel is the only thing that changes it).
 */
async function cmdFeedbackForum(token, args) {
  const idIdx = args.indexOf("--id");
  if (idIdx === -1 || !args[idIdx + 1] || !args.includes("--open")) {
    console.error("feedback-forum requires --id ID --open [--execute]");
    process.exit(2);
  }
  const forumId = args[idIdx + 1];
  const execute = args.includes("--execute");

  const channel = await discordRequest(token, "GET", `/channels/${forumId}`);
  if (channel.type !== CHANNEL_TYPE_FORUM) {
    console.error(`Refusing: channel ${forumId} is type ${channel.type}, not a forum (type ${CHANNEL_TYPE_FORUM})`);
    process.exit(1);
  }

  const guildChannels = await discordRequest(token, "GET", `/guilds/${GUILD_ID}/channels`);
  const oldTextChannel = guildChannels.find(
    (c) => c.name === FEEDBACK_CHANNEL_NAME && c.type === CHANNEL_TYPE_TEXT,
  );

  const topic = readForumGuidelines();
  const available_tags = mergeForumTags(channel.available_tags);
  const permission_overwrites = replaceEveryoneOverwrite(
    channel.permission_overwrites,
    PERM.VIEW_CHANNEL |
      PERM.SEND_MESSAGES |
      PERM.SEND_MESSAGES_IN_THREADS |
      PERM.READ_MESSAGE_HISTORY |
      PERM.ADD_REACTIONS,
    0n,
  );

  const payload = { topic, available_tags, permission_overwrites };
  if (oldTextChannel) payload.position = oldTextChannel.position;

  console.log(`Target forum: #${channel.name} (${forumId})`);
  console.log("Planned PATCH payload:");
  console.log(JSON.stringify(payload, null, 2));
  if (!oldTextChannel) {
    console.log("Note: old #feedback text channel not found by name — position left unchanged.");
  }

  if (!execute) {
    console.log("Dry run only — nothing changed. Pass --execute to open the forum.");
    return;
  }

  await discordRequest(token, "PATCH", `/channels/${forumId}`, payload);
  console.log(`Opened forum ${forumId} to @everyone.`);
}

/**
 * Plan 05.1-08 (D-11): archives the old #feedback TEXT channel read-only —
 * renames it, denies @everyone every posting permission while leaving
 * VIEW_CHANNEL and READ_MESSAGE_HISTORY alone so its history and Zev's
 * pinned note stay readable, and sets its topic from docs/DISCORD-SEED.md.
 * Refuses (exit 1) unless --id resolves to a type-0 (text) channel.
 * Deliberately has no delete subcommand — this is a one-way-safe operation,
 * never a destructive one.
 */
async function cmdArchiveChannel(token, args) {
  const idIdx = args.indexOf("--id");
  const nameIdx = args.indexOf("--name");
  if (idIdx === -1 || !args[idIdx + 1] || nameIdx === -1 || !args[nameIdx + 1]) {
    console.error("archive-channel requires --id ID --name NAME [--execute]");
    process.exit(2);
  }
  const channelId = args[idIdx + 1];
  const newName = args[nameIdx + 1];
  const execute = args.includes("--execute");

  const channel = await discordRequest(token, "GET", `/channels/${channelId}`);
  if (channel.type !== CHANNEL_TYPE_TEXT) {
    console.error(`Refusing: channel ${channelId} is type ${channel.type}, not a text channel (type ${CHANNEL_TYPE_TEXT})`);
    process.exit(1);
  }

  const topic = readArchiveTopic();
  const permission_overwrites = replaceEveryoneOverwrite(
    channel.permission_overwrites,
    PERM.VIEW_CHANNEL | PERM.READ_MESSAGE_HISTORY,
    PERM.SEND_MESSAGES | PERM.SEND_MESSAGES_IN_THREADS | PERM.CREATE_PUBLIC_THREADS | PERM.ADD_REACTIONS,
  );

  const payload = { name: newName, topic, permission_overwrites };

  console.log(`Target channel: #${channel.name} (${channelId})`);
  console.log("Planned PATCH payload:");
  console.log(JSON.stringify(payload, null, 2));

  if (!execute) {
    console.log("Dry run only — nothing changed. Pass --execute to archive.");
    return;
  }

  await discordRequest(token, "PATCH", `/channels/${channelId}`, payload);
  console.log(`Archived channel ${channelId} as #${newName} (read-only for @everyone).`);
}

/**
 * Read-only. Prints a forum thread's name/archived/message_count plus how
 * many of its latest 20 messages the bot itself authored and an excerpt of
 * the newest one — never a member's message text or any user id.
 */
async function cmdThreadStatus(token, args) {
  const idIdx = args.indexOf("--id");
  if (idIdx === -1 || !args[idIdx + 1]) {
    console.error("thread-status requires --id ID");
    process.exit(2);
  }
  const threadId = args[idIdx + 1];

  const channel = await discordRequest(token, "GET", `/channels/${threadId}`);
  console.log(`name: ${channel.name}`);
  console.log(`archived: ${Boolean(channel.thread_metadata?.archived)}`);
  console.log(`message_count: ${channel.message_count ?? "unknown"}`);

  const me = await discordRequest(token, "GET", "/users/@me");
  const messages = await discordRequest(token, "GET", `/channels/${threadId}/messages?limit=20`);
  const botMessages = (messages ?? []).filter((m) => m.author?.id === me.id);
  console.log(`bot_authored_in_latest_20: ${botMessages.length}`);
  if (botMessages.length > 0) {
    // Discord returns messages newest-first, so botMessages[0] is the newest
    // bot-authored message among the latest 20.
    const excerpt = (botMessages[0].content ?? "").slice(0, 120);
    console.log(`newest_bot_message_excerpt: ${excerpt}`);
  } else {
    console.log("newest_bot_message_excerpt: none");
  }
}

async function main() {
  const [, , command, ...args] = process.argv;
  const token = loadToken();
  switch (command) {
    case "roles":
      await cmdRoles(token);
      break;
    case "scan-announcements":
      await cmdScanAnnouncements(token, args);
      break;
    case "purge-announcements":
      await cmdPurgeAnnouncements(token, args);
      break;
    case "post":
      await cmdPost(token, args);
      break;
    case "commands": {
      const sub = args[0];
      if (sub === "list") await cmdCommandsList(token);
      else if (sub === "retire") await cmdCommandsRetire(token, args.slice(1));
      else {
        console.error("Usage: node scripts/discord-bot.mjs commands <list|retire> [--execute]");
        process.exit(2);
      }
      break;
    }
    case "set-interactions-endpoint":
      await cmdSetInteractionsEndpoint(token, args);
      break;
    case "role-picker":
      await cmdRolePicker(token, args);
      break;
    case "preflight":
      await cmdPreflight(token);
      break;
    case "bot-channels":
      await cmdBotChannels(token, args);
      break;
    case "thread-status":
      await cmdThreadStatus(token, args);
      break;
    case "feedback-forum":
      await cmdFeedbackForum(token, args);
      break;
    case "archive-channel":
      await cmdArchiveChannel(token, args);
      break;
    default:
      console.error(
        "Usage: node scripts/discord-bot.mjs <roles|scan-announcements|purge-announcements|post|commands|set-interactions-endpoint|role-picker|preflight|bot-channels|thread-status|feedback-forum|archive-channel> [options]",
      );
      process.exit(2);
  }
}

main().catch((err) => {
  console.error(`discord-bot failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
