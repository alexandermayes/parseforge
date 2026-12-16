---
phase: 05-community-cross-promotion
reviewed: 2026-09-28T00:00:00Z
depth: standard
files_reviewed: 27
files_reviewed_list:
  - .env.example
  - app/analyze/[reportCode]/page.tsx
  - app/api/discord/interactions/route.test.ts
  - app/api/discord/interactions/route.ts
  - app/components/Footer.tsx
  - app/components/LandingHero.tsx
  - app/layout.tsx
  - docs/DISCORD-SEED.md
  - docs/DISCORD.md
  - docs/OPS-01-SHIP-GATE.md
  - lib/constants.ts
  - lib/crawler-ua.test.ts
  - lib/crawler-ua.ts
  - lib/cross-promo.test.ts
  - lib/cross-promo.ts
  - lib/discord-announce.test.ts
  - lib/discord-announce.ts
  - lib/discord-interactions.test.ts
  - lib/discord-interactions.ts
  - lib/discord-roles.json
  - lib/kv-cache.ts
  - lib/rate-limit.ts
  - lib/report-meta.test.ts
  - lib/report-meta.ts
  - lib/share-links.test.ts
  - lib/share-links.ts
  - scripts/discord-bot.mjs
findings:
  critical: 0
  warning: 7
  info: 5
  total: 12
status: issues_found
---

# Phase 5: Code Review Report

**Reviewed:** 2026-09-28
**Depth:** standard
**Files Reviewed:** 27
**Status:** issues_found

## Summary

This is a re-review of the full Phase 5 source surface, covering everything the earlier
2026-09-26 review saw (`lib/discord-announce.ts`, `lib/kv-cache.ts`, `lib/cross-promo.ts`,
`lib/share-links.ts`, `app/components/Footer.tsx`, `app/components/LandingHero.tsx`,
`app/layout.tsx`, the phase's docs) plus everything added since by plans 05-05/05-08/05-09/05-10:
the request-time-only announce trigger (`announceAnalyzeRender` in `lib/report-meta.ts`), the
crawler classifier (`lib/crawler-ua.ts`), and the new Discord HTTP interactions endpoint
(`app/api/discord/interactions/route.ts`, `lib/discord-interactions.ts`, `lib/discord-roles.json`,
`lib/rate-limit.ts`'s per-member key, and the `scripts/discord-bot.mjs` ops tool).

**Carry-forward from the 2026-09-26 review:** `lib/discord-announce.ts` and `lib/kv-cache.ts` are
byte-identical to the state the previous review examined (confirmed by the 05-09/05-10 SUMMARYs'
own `git diff --quiet` invariant checks), so every finding the previous review raised against
those two files is still open, unchanged, and is re-stated below (WR-01 through WR-04, IN-03) with
its line numbers re-verified against the current file. None of the four Warnings or the one
UTF-16 Info finding from the prior review have been fixed. The prior review's WR-05 concerned the
sister repo (`loot-list-plus/app/components/landing/LandingFooter.tsx`), which is outside this
round's file list — not re-verified here, so no fresh status is asserted for it. IN-01
(accessibility cue) and IN-02 (missing `Footer.tsx` test) are also still open — `Footer.tsx` is
unchanged since the prior review and no `Footer.test.tsx`/`Footer.test.ts` exists on disk.

**New surface (this round):** the signature-verified interactions endpoint is well-built —
Ed25519 verification is correct (JWK public-key import, `timestamp + rawBody` signing,
constant-time `crypto.verify`), the role allowlist is a genuine allowlist sourced from
`lib/discord-roles.json` (Developer/Bug Hunter/`@everyone`/unknown ids are all provably refused,
and this is exercised by real cryptographic round-trip tests, not mocks), and per-member rate
limiting fails open in the same documented style as the rest of the codebase. The crawler filter
(`lib/crawler-ua.ts`) is a well-tested, ReDoS-safe UA classifier. No hardcoded secrets, `eval`,
`innerHTML`-class sinks, empty catch blocks, or leftover debug artifacts were found anywhere in
the reviewed file set (checked by both pattern grep and full reads). The issues found in the new
code are about defense-in-depth and honesty of the "human-only" guarantee, not exploitable holes
in the signature/allowlist path itself — see WR-05/WR-06/WR-07 below.

## Warnings

### WR-01: Discord auto-post still has no content moderation or per-window volume cap — the new crawler filter does not meaningfully close this

**File:** `lib/report-meta.ts:126-138`, `lib/discord-announce.ts:60-65, 150-190`, `lib/crawler-ua.ts:121-146`
**Issue:** Carried forward from the 2026-09-26 review (previously WR-01), still open. Since then,
plan 05-09/05-08 added a UA classifier that gates `announceAnalyzeRender` on `uaClass === "human"`
(`lib/report-meta.ts:135`). That closes the *unintentional* problem it was built for (WINDOWS
#28's crawler flood), but it does nothing against a *deliberate* abuser: `classifyUserAgent` reads
only the `user-agent` request header (`lib/crawler-ua.ts:132`), which is fully attacker-controlled.
Any scripted client — `curl -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64) ... Chrome/120.0.0.0"`,
or a one-line fetch — trivially classifies as `human` and passes the gate. Combined with
`sanitizeEmbedText` only stripping control characters and collapsing whitespace (no
profanity/abuse filtering) and `markAnnouncedOnce` deduping per report code only (no per-IP or
global new-announcement rate limit), the exact abuse path the previous review described is
unchanged: anyone who can produce or find a public WCL report with an offensive title can spoof a
common browser UA and force it into `#announcements` once per report code, and repeat with a fresh
code as often as they like. `docs/DISCORD.md`'s "What triggers an auto-post" section states "Only
a person's browser can start a post" — that line is true for organic crawler/bot traffic but not
for a deliberate spoofer, which is a doc-honesty gap in its own right (see WR-06).
**Fix:** Unchanged from the prior review's recommendation: add at least one of (a) a lightweight
profanity/abuse filter on `report.title` before it reaches `author.name`; (b) a global or
per-report-code-independent rate limit on new announcements per hour (a Redis counter, distinct
from `markAnnouncedOnce`); (c) restrict auto-post to reports actually submitted through
ParseForge's own form (a short-lived flag set by `ReportUrlForm`, checked before
`maybeAnnounceReport` posts). The UA filter is a good fix for its own stated problem (crawler
volume) but should not be relied on as an abuse control.

### WR-02: Inconsistent type for the `status` field across `discord_report_announced` log events

**File:** `lib/discord-announce.ts:174-189`
**Issue:** Carried forward from the prior review (WR-02), unfixed — file is byte-identical. The
success path logs `status: res.status` (a number, line 179); the catch-all failure path logs
`status: (err as Error).message` (a string, line 187) under the same event/key, violating the
project's own "low-cardinality, not arbitrary values" logging convention
(`.claude/CLAUDE.md`) and breaking any downstream aggregation on `status`.
**Fix:**
```typescript
} catch (err) {
  logEvent("discord_report_announced", {
    report_code: code,
    ok: false,
    error: (err as Error).message,
  });
}
```

### WR-03: Permanent dedup claim is burned before the webhook POST succeeds

**File:** `lib/discord-announce.ts:150-172`, `lib/kv-cache.ts:156-165`
**Issue:** Carried forward from the prior review (WR-03), unfixed. `markAnnouncedOnce(code)` is
awaited and claimed (line 157) *before* the webhook POST is even attempted (line 167). Any POST
failure unrelated to Discord's own 429 handling — network blip, DNS failure, transient 5xx, the
5-second `AbortSignal.timeout` firing — permanently spends the once-ever claim with no retry and
no alerting beyond a single `ok:false` log line. This interacts with WR-01: an attacker who
triggers many rapid announces (real or spoofed-human) risks tripping Discord's own webhook rate
limit, and every 429/5xx hit during that burst burns a report's one shot for good, with no
recovery path short of a manual Redis key deletion.
**Fix:** Unchanged from the prior review: either move the claim to after a confirmed successful
POST (accepting a small double-post race window), or add alerting on `ok:false`
`discord_report_announced` events so a lost announcement is caught and the key can be cleared.

### WR-04: `embed.title` is not sanitized, unlike `author.name` and `footer.text`

**File:** `lib/discord-announce.ts:91-110`
**Issue:** Carried forward from the prior review (WR-04), unfixed. `buildAnnouncementEmbed`'s own
comment explains why `report.title` is routed through `sanitizeEmbedText` before landing in
`author.name` (Discord renders markdown in `title`/`description`, but treats `author.name`/
`footer.text` as inert). `embed.title` is still set directly to `fight.name` (line 102) with no
`sanitizeEmbedText` call. Low risk today (`fight.name` only reaches here for `encounterID > 0`
fights, i.e. WCL's fixed boss-name dataset), but the inconsistency remains a latent trap for a
future change that widens what can reach this function.
**Fix:** `title: sanitizeEmbedText(fight.name, 128),`

### WR-05: The interactions endpoint has no deferred-response fallback for Discord's 3-second budget

**File:** `app/api/discord/interactions/route.ts:22-49`, `lib/discord-interactions.ts:195-233, 246-268`
**Issue:** Discord requires an initial response within 3 seconds or the client shows "This
interaction failed" and the member may retry the tap. The current synchronous path for a role tap
is: read+verify body (fast) → JSON parse → `isRateLimited` (an Upstash Redis round trip) →
`setMemberRole` (a Discord REST call with its own `AbortSignal.timeout(2000)`) → build and return
the reply. The Discord REST call alone budgets up to 2 seconds, leaving very little headroom for
Redis latency, a cold Vercel Node.js function start, or ordinary network jitter before the
combined path exceeds 3 seconds — and there is no `type: 5` (DEFERRED_UPDATE_MESSAGE) fallback or
timeout-aware fast-path to guarantee an in-budget response. A slow tap risks the member seeing a
failure while the role change silently completes (or vice versa, if `setMemberRole`'s 2s abort
fires first), with no way for the member to tell which happened without checking their own roles.
**Fix:** Either tighten `setMemberRole`'s timeout further (e.g. 1200ms) so the total path has
provable headroom under 3s, or send an immediate `type: 5` deferred response when the rate-limit
check or role call is still pending past a short internal deadline, following up via Discord's
webhook-edit-original-message endpoint once the role toggle resolves.

### WR-06: `docs/DISCORD.md` overstates the crawler filter as a guarantee against non-human traffic

**File:** `docs/DISCORD.md:95-100`
**Issue:** "Only a person's browser can start a post (D-11, plan 05-09)" reads as an absolute
guarantee, but per WR-01 the filter is a `user-agent` string heuristic with no cryptographic or
behavioral basis — any scripted HTTP client that sets a common browser UA string satisfies it.
The distinction matters operationally: this line could lead whoever monitors `#announcements` (or
a future incident write-up) to rule out deliberate abuse as a cause of unexpected posts, when the
filter was only ever designed to and tested against organic crawler/bot traffic (per
`lib/crawler-ua.test.ts`'s own test suite, which has no adversarial-spoofing test).
**Fix:** Soften the claim, e.g. "Only a request whose user agent doesn't match a known
crawler/bot pattern can start a post — this stops search/AI/SEO crawlers and unfurlers from
flooding the channel, but a UA string is self-reported and not proof of a human visitor."

### WR-07: Homepage `<Link>`s to `/analyze/{code}` do not opt out of prefetch, and no test rules out prefetch reaching the announce trigger

**File:** `app/components/FeaturedReports.tsx:56-72`, `app/components/RecentReports.tsx:35-49`, `lib/report-meta.ts:126-138`
**Issue:** Both `FeaturedReports` (server, ISR homepage) and `RecentReports` (client,
localStorage-backed) render `<Link href={`/analyze/${code}`}>` with default Next.js prefetch
behavior (no `prefetch={false}`). `/analyze/[reportCode]` is fully dynamic (gated on
`connection()`), which for a non-PPR route should exclude it from Next's automatic hover/viewport
prefetch of dynamic segment data — but this project's own test suite (`lib/report-meta.test.ts`)
only exercises `announceAnalyzeRender` via direct unit calls and mocked `next/server`, and the
05-08 production trigger-proof was a direct fetch of the report URL, not a hover/prefetch through
one of these `<Link>`s. Given how much engineering this phase already spent distinguishing "a real
`/analyze` render" from "any code path that can reach `getReportMeta`" (G-05-16's entire premise),
this specific path — a homepage visitor merely scrolling past or hovering a recent-report link —
is a plausible edge this phase's own test/evidence trail does not explicitly rule out.
**Fix:** Add `prefetch={false}` to both `<Link>`s (cheap and unambiguous), or add an explicit
production check: hover a homepage report link without clicking, then confirm no
`discord_announce_gate`/`discord_report_announced` log line was emitted for that report code.

## Info

### IN-01: External footer links give no accessible "opens in a new tab" cue

**File:** `app/components/Footer.tsx:31-48`
**Issue:** Carried forward from the prior review (IN-01), unfixed — file unchanged. Both
cross-promo links use `target="_blank"` with no visual or screen-reader-only indication that
activating them opens a new tab.
**Fix:** Add `<span className="sr-only"> (opens in a new tab)</span>` or an equivalent `aria-label`.

### IN-02: No component-level test for `Footer.tsx`

**File:** `app/components/Footer.tsx`
**Issue:** Carried forward from the prior review (IN-02), still true — no `Footer.test.tsx` exists
on disk. The click → `posthog.capture` wiring, the `route`/`consent_gate_path` props, and the
icon-per-destination map still have no colocated test.
**Fix:** A short RTL test asserting both links render with expected `href`/`rel` and that clicking
each fires `posthog.capture("cross_promo_click", {...})` with the right `destination`.

### IN-03: `sanitizeEmbedText` truncation can split a UTF-16 surrogate pair

**File:** `lib/discord-announce.ts:60-65`
**Issue:** Carried forward from the prior review (IN-03), unfixed. `collapsed.slice(0, max)`
truncates by UTF-16 code unit; a title/zone name with a multi-code-unit character (e.g. an emoji)
landing exactly at the `max` boundary could leave a stray unpaired surrogate in the embed. Low
probability, low impact (Discord drops/replaces the orphan rather than crashing).
**Fix:** If observed in practice, truncate on code points: `Array.from(collapsed).slice(0, max).join("")`.

### IN-04: The interactions route buffers the entire raw body before checking anything

**File:** `app/api/discord/interactions/route.ts:23-38`
**Issue:** `request.text()` reads and buffers the complete request body before the signature
(which needs the raw body) is checked. There is no application-level `Content-Length`/size guard,
so this relies entirely on the Vercel platform's own default request body cap for a Node.js
function to bound memory use against an oversized POST from an unauthenticated caller. Low
practical severity (Discord's own payloads are small, and the platform cap is a real backstop),
but worth naming since every other input on this endpoint is defended in depth (regex-bounded hex
lengths, a 512-char UA cap elsewhere in the phase) while this one is not.
**Fix:** Reject early on an excessive `Content-Length` header (e.g. >64KB) before calling
`request.text()`, as cheap defense-in-depth even though the platform already bounds this.

### IN-05: `scripts/discord-bot.mjs`'s channel resolution matches by name only, first match

**File:** `scripts/discord-bot.mjs:201-209`
**Issue:** `resolveChannelId` fetches all guild channels and returns the first one whose `name`
equals the requested string, with no check on `type` (text vs. category vs. announcement channel
can all share a display name in Discord). If the guild ever ends up with two channels/categories
named e.g. `announcements`, a destructive subcommand (`purge-announcements`, `post`) could target
the wrong one silently. Currently not exploitable (the guild's channel names are unique per the
recorded setup), but this is an operator-facing tool whose blast radius includes bulk message
deletion.
**Fix:** Also filter on `c.type` (e.g. `0` for a standard text channel) or resolve by a
committed channel-id constant instead of a name lookup.

---

_Reviewed: 2026-09-28_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
