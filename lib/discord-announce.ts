/**
 * Server-only Discord auto-post (SHARE-04). Turns "a public Warcraft Logs
 * report just rendered for the first time" into one awards-card embed in the
 * ParseForge Discord's #announcements channel.
 *
 * Never throws: `maybeAnnounceReport` wraps its entire body in one try/catch
 * so a slow or failing Discord can never fail the `/analyze` render that
 * scheduled it via `after()` (see lib/report-meta.ts). The webhook URL is
 * read from `DISCORD_ANNOUNCEMENTS_WEBHOOK_URL` — a server-only secret — and
 * is never logged or returned by any export here. The embed's image
 * references the existing `/og?view=awards` route rather than recomputing
 * awards, so the card is referenced, never rebuilt (see lib/awards-engine.ts).
 */

import { getGameVersion, reportGameVersion } from "@/lib/game-versions";
import { usingSharedCache, markAnnouncedOnce } from "@/lib/kv-cache";
import { logEvent } from "@/lib/observability";
import { buildDiscordAnnounceUrl, buildAwardsOgPath } from "@/lib/share-links";
import type { WCLFight, WCLReportData } from "@/lib/wcl-types";

// The embed always points at production even when this code runs on a
// preview deployment: a Discord reader must land on the canonical site, and
// `/og` only renders reliably where the WCL credentials and Redis live.
const PROD_ORIGIN = "https://parseforge.gg";

/**
 * Decimal equivalent of the brand gold that app/og/route.tsx's GOLD constant
 * already uses. Keep these two paired — if the brand hex ever changes, update
 * both.
 */
export const ANNOUNCE_EMBED_COLOR = 0xd4a843;

export interface DiscordEmbed {
  title: string;
  url: string;
  color: number;
  author: { name: string };
  image: { url: string };
  footer: { text: string };
  timestamp: string;
}

/**
 * True only when the webhook secret is configured AND shared Redis is
 * available. The Redis half is part of the gate, not an afterthought:
 * without shared Redis there is no way to claim a report exactly once, and
 * posting without that claim is the repost bug. Local dev therefore no-ops
 * by construction, matching the graceful-degradation contract every other
 * helper in lib/kv-cache.ts already honours.
 */
export function discordAnnounceEnabled(): boolean {
  return Boolean(process.env.DISCORD_ANNOUNCEMENTS_WEBHOOK_URL) && usingSharedCache;
}

/**
 * Removes ASCII control characters (below 0x20, plus 0x7f), collapses every
 * run of whitespace to one space, trims, then truncates to `max` code units.
 * Pure; no throwing; a single character-class replace per step to avoid any
 * regex backtracking hazard.
 */
export function sanitizeEmbedText(raw: string | null | undefined, max: number): string {
  if (raw == null) return "";
  const noControlChars = raw.replace(/[\x00-\x1f\x7f]/g, "");
  const collapsed = noControlChars.replace(/\s+/g, " ").trim();
  return collapsed.slice(0, max);
}

/**
 * D-06's rule: the report's last recorded kill by `startTime`, falling back
 * to its longest wipe when no kill exists. Ignores trash (`encounterID`
 * `0`). Sorts explicitly on the numeric fields — never relies on the
 * array's incoming order (05-RESEARCH.md Assumption A1: no fixture in this
 * repo confirms WCL returns `report.fights` in chronological order).
 */
export function pickFeaturedFight(fights: WCLFight[]): WCLFight | null {
  const real = fights.filter((f) => f.encounterID > 0);
  const kills = real.filter((f) => f.kill).sort((a, b) => b.startTime - a.startTime);
  if (kills.length > 0) return kills[0];
  const wipes = real
    .filter((f) => !f.kill)
    .sort((a, b) => b.endTime - b.startTime - (a.endTime - a.startTime));
  return wipes[0] ?? null;
}

/**
 * Builds the embed. Pure. The operator-typed report title goes only into
 * `author.name`, never into `title` or a `description`: Discord renders
 * markdown in the title/description fields but treats `author.name` and
 * `footer.text` as inert plain text, so a report named with a markdown link
 * or an `@everyone` string renders there as literal characters.
 */
export function buildAnnouncementEmbed({
  code,
  report,
  fight,
}: {
  code: string;
  report: WCLReportData;
  fight: WCLFight;
}): DiscordEmbed {
  // Dungeon-only logs have no zone; name the game instead.
  const zone = report.zone?.name ?? getGameVersion(reportGameVersion(report)).label;
  return {
    title: fight.name,
    url: buildDiscordAnnounceUrl(PROD_ORIGIN, { reportCode: code, fightId: fight.id }),
    color: ANNOUNCE_EMBED_COLOR,
    author: { name: sanitizeEmbedText(report.title, 128) },
    image: { url: PROD_ORIGIN + buildAwardsOgPath({ reportCode: code, fightId: fight.id }) },
    footer: { text: sanitizeEmbedText(`${zone} · ${fight.kill ? "Kill" : "Wipe"}`, 128) },
    timestamp: new Date().toISOString(),
  };
}

interface WebhookResponse {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}

async function postWebhook(url: string, body: string): Promise<WebhookResponse> {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    signal: AbortSignal.timeout(5000),
  });
}

async function readRetryAfterSeconds(res: WebhookResponse): Promise<number> {
  try {
    const data = (await res.json()) as { retry_after?: number };
    return typeof data.retry_after === "number" ? data.retry_after : 5;
  } catch {
    return 5;
  }
}

function sleepSeconds(seconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, seconds * 1000));
}

/**
 * The orchestrator, and the only export with side effects. Never throws —
 * the entire body is wrapped so nothing escapes into the caller (`after()`
 * in lib/report-meta.ts). Order matters and is load-bearing:
 *   1. the enabled gate
 *   2. fight selection, before the claim — a report with no boss fights can
 *      still announce later once it has one
 *   3. the permanent dedup claim
 *   4. the POST, with exactly one retry on a 429
 */
export async function maybeAnnounceReport(code: string, report: WCLReportData): Promise<void> {
  try {
    if (!discordAnnounceEnabled()) return;

    const fight = pickFeaturedFight(report.fights);
    if (!fight) return;

    const claimed = await markAnnouncedOnce(code);
    if (!claimed) return;

    const embed = buildAnnouncementEmbed({ code, report, fight });
    const webhookUrl = process.env.DISCORD_ANNOUNCEMENTS_WEBHOOK_URL!;
    // allowed_mentions: { parse: [] } is a security control, not a nicety —
    // it makes it structurally impossible for any report-derived text to
    // trigger a role or @everyone/@here ping.
    const body = JSON.stringify({ embeds: [embed], allowed_mentions: { parse: [] } });

    let res = await postWebhook(webhookUrl, body);
    if (res.status === 429) {
      const retryAfter = await readRetryAfterSeconds(res);
      await sleepSeconds(Math.min(retryAfter, 5));
      res = await postWebhook(webhookUrl, body);
    }

    logEvent("discord_report_announced", {
      report_code: code,
      fight_id: fight.id,
      kill: fight.kill,
      ok: res.ok,
      status: res.status,
    });
  } catch (err) {
    // Never rethrow — matches app/og/route.tsx's "never fail an unfurl"
    // contract. The webhook URL is never included here.
    logEvent("discord_report_announced", {
      report_code: code,
      ok: false,
      status: (err as Error).message,
    });
  }
}
