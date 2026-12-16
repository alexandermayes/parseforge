# Phase 5: Community & Cross-Promotion - Research

**Researched:** 2026-09-23
**Domain:** Discord webhook integration (fire-and-forget server-side POST), site-wide footer component, cross-site UTM attribution, Next.js `after()` deferred side-effects
**Confidence:** HIGH

## Summary

This phase is small in surface area but has one real hazard: the natural hook point for "a
report just went public" — `recordRecentReport()` inside `lib/report-meta.ts`'s `getReportMeta` —
fires on **every** SSR render of a public report's analyze page, not just the first time it
becomes public. Wiring a Discord webhook directly to that call site without a dedup guard would
repost the same report on every page view (including every visit to the hardcoded demo report).
The fix is a small, atomic "already posted" guard in Redis (`SET NX`, no expiry), following the
exact pattern `lib/kv-cache.ts`'s `cacheLock` already uses for single-flight locks — same
primitive, different key, no new dependency.

The webhook call itself should be scheduled with Next.js's stable `after()` (`next/server`,
stable since v15.1.0, confirmed current in this project's Next 16.1.6) so it runs after the SSR
response streams, never adding latency to a report's page load and never able to fail the render —
mirroring the "never fail an unfurl" principle `app/og/route.tsx` already lives by. No new npm
package is needed: `fetch()` to `https://discord.com/api/webhooks/{id}/{token}` with a JSON embed
body is the entire integration, matching how `lib/wcl-client.ts` and `lib/rate-limit.ts` already
do outbound HTTP in this codebase (plain `fetch`, no SDK). Rather than relying on Discord's own
link-unfurl crawler to read Open Graph tags from an `/analyze` URL (a path this project has never
confirmed working in production — see STATE.md's still-open "real Discord unfurl NOT OBTAINED"
finding), the webhook should send an explicit `embeds[0].image.url` pointing straight at
`/og?report=...&fight=...&view=awards` — this reuses `/og`'s existing awards-card rendering and
its `MIN_AWARDS_FOR_CARD` fallback-to-`ReportCard` safety net with zero new image logic, and does
not depend on any unverified third-party crawler behavior.

Fight selection for D-06 ("last recorded kill, falling back to longest wipe") must read the *raw*
WCL fight list (which carries `startTime`) rather than the already-mapped `ReportMeta.fights`
(which discards `startTime` in favor of a computed `duration`) — this needs to happen inside
`report-meta.ts` where the raw `WCLReportData` is still in scope, not in a later, already-mapped
layer.

The UI-SPEC for this phase is already locked and complete (visual/interaction contract, approved
7/7). This research does not re-derive any of it — it focuses on the two things the UI-SPEC
doesn't cover: the webhook backend, and the exact naming-collision risk between the phase's new
dedicated Discord and an unrelated, pre-existing `discord.gg/bigyikes` link already live on the
homepage.

**Primary recommendation:** Hook the webhook POST into `getReportMeta` via `after()`, guarded by a
permanent Redis `SET NX` dedup key; build the Discord embed's image field from the existing `/og`
route rather than duplicating award logic; keep the new invite link a hardcoded string (matching
the existing `discord.gg/bigyikes` pattern) and reserve the one new secret env var
(`DISCORD_ANNOUNCEMENTS_WEBHOOK_URL`) for the webhook URL only.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| "Report went public" detection + dedup | API/Backend (`lib/report-meta.ts`) | Database/Storage (Redis `SET NX`) | This is server-only side-effect logic triggered from an existing SSR data-fetch; the dedup key lives in the same Redis instance `kv-cache.ts` already uses |
| Fight selection for the auto-post (D-06) | API/Backend (`lib/report-meta.ts` / a new `lib/discord-announce.ts`) | — | Needs the raw WCL fight list (`startTime`), only available server-side before mapping |
| Discord embed construction + POST | API/Backend (new `lib/discord-announce.ts`) | — | Pure server-to-server HTTP; never touches the browser bundle |
| Awards image rendering | API/Backend (`app/og/route.tsx`, unchanged) | — | Already built (Phase 3); the webhook only *references* this route's URL, never re-renders the card |
| Footer link markup + hover/focus states | Browser/Client or Frontend Server (new `Footer` component) | — | Static, non-interactive `<a>` tags per D-04/UI-SPEC; could be a Server Component if PostHog capture is isolated to a small client wrapper |
| Cross-promo click instrumentation (PostHog) | Browser/Client | — | `posthog.capture` requires a client-side call; needs a `"use client"` boundary somewhere in the footer link markup |
| LootList+ footer link + its own PostHog capture | Browser/Client (LootList+ repo) | — | Same shape, mirrored in the sister repo's own `LandingFooter.tsx` |
| Server-side observability of the webhook post | API/Backend (`lib/observability.ts`'s `logEvent`) | — | This is a server-only event; the project has no server→PostHog bridge yet (see Pitfall 4) |

## Standard Stack

### Core

No new runtime dependency is needed. This phase's entire backend surface is:

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `next/server` `after()` | Next.js 16.1.6 (already installed) [VERIFIED: package.json:27 — `"next": "16.1.6"`] | Defer the webhook POST until after the SSR response streams | Stable since Next.js 15.1.0 [CITED: nextjs.org/docs/app/api-reference/functions/after]; usable in Server Components including `generateMetadata`, which is exactly `getReportMeta`'s call site |
| native `fetch()` | Node 20 built-in | POST the Discord webhook JSON body | Already the project's only pattern for outbound HTTP (`lib/wcl-client.ts`, `lib/rate-limit.ts`'s `@upstash/ratelimit` internals, LootList+'s `lib/discord.ts`) — a Discord webhook is "JSON over POST," no SDK adds value |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@upstash/redis` REST commands (existing `lib/kv-cache.ts` `redisCmd`) | 1.38.0 (already installed) | `SET key 1 NX` dedup guard for "already posted this report" | Reuse the existing `redisCmd` helper — do not add a new Redis client; follow the exact shape of `cacheLock` |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Raw webhook `fetch()` | `discord.js` or `discord-webhook-node` npm packages | Both pull in a full bot/gateway client for a single fire-and-forget POST — wrong tool, adds dependency weight for zero benefit, and neither is used by LootList+'s own `lib/discord.ts` (which is also raw `fetch`) |
| Relying on Discord's own link-unfurl crawler reading `/analyze`'s OG tags | Explicit `embeds[0].image.url` pointing at `/og` directly | The crawler path is *unverified in this project* (STATE.md: "real Discord unfurl NOT OBTAINED"); the explicit-embed path is self-contained and testable with a single `curl` to the webhook, no dependency on Discord's crawler ever visiting the page |
| `after()` for the deferred POST | Vercel's raw `waitUntil` from `@vercel/functions` | `after()` already wraps `waitUntil` internally on Vercel [CITED: nextjs.org/docs/app/api-reference/functions/after "Reference: supporting after for serverless platforms"] — using it directly would be redundant, lower-level, and inconsistent with the rest of the App Router codebase |

**Installation:** none — no new `npm install` for this phase's Discord integration.

**Version verification:** `next` is already `16.1.6` per `package.json:27` [VERIFIED: package.json:27]. `after()`'s stability (v15.1.0+) and import path (`import { after } from 'next/server'`, no `next.config.ts` flag required in the current stable docs) were confirmed against the live Next.js documentation page dated 2026-03-13, version `16.3.6` [CITED: https://nextjs.org/docs/app/api-reference/functions/after].

## Package Legitimacy Audit

No new external packages are installed by this phase (see Standard Stack — the integration is
native `fetch()` + the already-installed Redis client). The Package Legitimacy Gate is therefore
not triggered.

**Packages removed due to [SLOP] verdict:** none — none proposed.
**Packages flagged as suspicious [SUS]:** none.

## Architecture Patterns

### System Architecture Diagram

```
                         ┌────────────────────────────────────────────┐
                         │  Visitor requests /analyze/{code}           │
                         └───────────────────┬──────────────────────────┘
                                             ▼
                         ┌────────────────────────────────────────────┐
                         │ app/analyze/[reportCode]/page.tsx           │
                         │  + generateMetadata (React cache() dedupe)  │
                         └───────────────────┬──────────────────────────┘
                                             ▼
                         ┌────────────────────────────────────────────┐
                         │ lib/report-meta.ts → getReportMeta(code)    │
                         │  1. wclQuery(REPORT_META_QUERY)             │
                         │  2. report found & public?                 │
                         │  3. recordRecentReport(code, now)  (sitemap)│
                         │  4. NEW: after(() => maybeAnnounce(code,    │
                         │       report))   ← fire-and-forget          │
                         └───────────────────┬──────────────────────────┘
                                             │ (response streams to
                                             │  visitor immediately;
                                             │  step 4 runs after)
                                             ▼
                         ┌────────────────────────────────────────────┐
                         │ NEW: lib/discord-announce.ts                │
                         │  a. dedup guard: SET NX pf:discord_posted:  │
                         │     {code} — abort if already set           │
                         │  b. pick featured fight (last kill, else    │
                         │     longest wipe) from RAW WCLFight[]       │
                         │     (needs startTime — see Pitfall 2)       │
                         │  c. build embed: image.url → /og?report=.. │
                         │     &fight={id}&view=awards ; url →         │
                         │     /analyze/{code}?fight={id}&view=awards  │
                         │  d. POST to DISCORD_ANNOUNCEMENTS_WEBHOOK_  │
                         │     URL — never throws, logs via logEvent   │
                         └───────────────────┬──────────────────────────┘
                                             ▼
                         ┌────────────────────────────────────────────┐
                         │ Discord #announcements channel               │
                         │  (webhook posts the embed; Discord itself   │
                         │  fetches & caches the /og image URL)         │
                         └────────────────────────────────────────────┘

Separately, unrelated to the request path above:

  Every route's <body>
        │
        ▼
  app/layout.tsx → NEW Footer component (site-wide, "use client" for
  the onClick→posthog.capture handlers)
        │
        ├── <a href="https://discord.gg/{new-invite}">Join the Discord</a>
        │      (D-04: plain link, no widget; hardcoded string constant,
        │       NOT the existing discord.gg/bigyikes link — see Pitfall 1)
        │
        └── <a href="https://lootlistplus.com/?utm_source=parseforge...">
              Also by us — LootList+</a>
                   │
                   ▼ (mirrored in the sister repo)
     loot-list-plus/app/components/landing/LandingFooter.tsx
        existing "Parses by parseforge.gg" line gains the same UTM params
```

### Recommended Project Structure

```
lib/
├── discord-announce.ts   # NEW — dedup guard, fight selection, embed build, webhook POST
├── report-meta.ts         # MODIFIED — calls after(() => maybeAnnounce(...)) inside getReportMeta
└── kv-cache.ts             # UNCHANGED — reuse redisCmd via a new exported helper, or call
                            #   redisCmd's underlying SET NX pattern the same way cacheLock does
app/
├── layout.tsx              # MODIFIED — mount the new Footer as a sibling of {children}
└── components/
    └── Footer.tsx           # NEW — site-wide footer, two links (D-04 Discord, D-09 LootList+)
docs/
└── PROTECTED-ELEMENTS.md   # OPTIONAL — see Open Questions; not required by the UI-SPEC
```

### Pattern 1: Fire-and-forget side effect via `after()`

**What:** Schedule non-critical server work (the Discord POST) to run after the response has
already streamed to the client, so it can never add latency or fail the page render.
**When to use:** Any side effect triggered from a Server Component / `generateMetadata` /
Route Handler that must not block or risk the primary response — exactly `getReportMeta`'s
situation.
**Example:**
```typescript
// Source: https://nextjs.org/docs/app/api-reference/functions/after (official docs, 2026-03-13)
import { after } from 'next/server'

export default async function Page() {
  // ... render logic ...
  after(() => {
    // runs once the response has finished streaming
    logAnalyticsEvent()
  })
  return <h1>My Page</h1>
}
```
Applied to this phase, inside `getReportMeta` (a plain async function, not a component, but the
docs explicitly list Server Components *and* `generateMetadata` as valid call sites — `getReportMeta`
is invoked from both):
```typescript
// lib/report-meta.ts — pattern only, not the literal diff
import { after } from "next/server";
// ...
await recordRecentReport(code, Date.now());
after(() => maybeAnnounceReport(code, report)); // never awaited, never blocks
return { status: "ok", meta: mapReportMeta(report) };
```

### Pattern 2: Atomic "already done" guard (dedup), reusing the existing lock primitive

**What:** `lib/kv-cache.ts`'s `cacheLock` already implements exactly the atomic primitive this
phase needs (`SET key 1 NX EX ttl`) — reuse the same `redisCmd(["SET", key, "1", "NX", ...])`
shape for a *permanent* "posted" marker instead of a *short-lived* lock.
**When to use:** Any "do this exactly once, ever, across all serverless instances" requirement.
**Example:**
```typescript
// lib/report-meta.ts:113-131 pattern, adapted — VERIFIED: lib/kv-cache.ts:112-132
// (cacheLock's existing SET NX shape; the new dedup guard omits the EX ttl arg
// entirely for a permanent marker, or uses a very long TTL, e.g. 30 days)
export async function markAnnouncedOnce(code: string): Promise<boolean> {
  if (!usingSharedCache) return false; // no Redis → can't dedup safely, caller should skip
  try {
    const { result } = await redisCmd(["SET", `pf:discord_posted:${code}`, "1", "NX"]);
    return result === "OK"; // true only the first time, for this code, ever
  } catch {
    return false; // fail closed: on error, treat as "already posted" to avoid a duplicate post
  }
}
```

### Pattern 3: Reuse `/og` instead of recomputing awards

**What:** The webhook embed's image should be a URL pointing at the existing `/og` route
(`?report={code}&fight={id}&view=awards`), not a second computation of `computeAwards`.
**When to use:** Any consumer that wants "the exact awards card image" — `/og` already owns
`MIN_AWARDS_FOR_CARD`'s fallback-to-`ReportCard` safety net [VERIFIED: app/og/route.tsx:408-426,
"Falls through to the existing ReportCard branch below — the awards card never fails the unfurl,
it just isn't ready yet."]. Duplicating that logic in the webhook code would risk the two surfaces
disagreeing (the exact bug `computeAwards`'s own doc comment says it exists to prevent, per
`lib/awards-engine.ts:1-17`).
**Example:**
```typescript
// lib/discord-announce.ts — pattern only
const ogImageUrl = `https://parseforge.gg/og?report=${code}&fight=${fightId}&view=awards`;
const analyzeUrl = `https://parseforge.gg/analyze/${code}?fight=${fightId}&view=awards&ref=discordbot`;
const embed = {
  title: fightMeta.name,
  url: analyzeUrl,
  color: 0xd4a843, // GOLD, matches app/og/route.tsx:17 brand hex
  image: { url: ogImageUrl },
  timestamp: new Date().toISOString(),
};
```

### Anti-Patterns to Avoid

- **Hooking the webhook to `recordRecentReport` without a dedup guard:** `recordRecentReport`
  fires on *every* SSR render of a public report [VERIFIED: lib/report-meta.ts:65-67 — the call
  sits unconditionally inside the `try` block, after only a `!report` null check, with no "is this
  new" check anywhere in the function]. Without a guard, the demo report alone (linked from the
  homepage, visited constantly) would repost on every visit.
- **Recomputing awards inside the webhook code:** duplicates `computeAwards` and its
  `MIN_AWARDS_FOR_CARD` fallback logic that already lives in `lib/awards-engine.ts` /
  `app/og/route.tsx` — build the embed's image URL against `/og` instead.
- **Adding a Discord bot / `DISCORD_BOT_TOKEN`:** LootList+'s `lib/discord.ts` uses a bot token +
  the `channels/{id}/messages` REST endpoint because it also needs to send **DMs** (see
  `sendDirectMessage`) — a capability this phase does not need. A plain incoming webhook URL
  (`discord.com/api/webhooks/{id}/{token}`) needs no bot user, no `DISCORD_BOT_TOKEN`, and no
  `Authorization` header at all — simpler and lower-privilege. Do not port the bot-token pattern
  over; it solves a different problem than this phase has.
- **Blocking the SSR response on the webhook fetch:** even a slow/failing Discord response must
  never add latency to a visitor's page load — always via `after()`, never `await`ed inline before
  `return`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Posting a rich-media message to a Discord channel | A custom Discord bot / gateway client | A plain incoming webhook (`fetch` + JSON POST) | Webhooks are the documented, zero-auth-overhead mechanism for exactly this one-directional "post a message" use case [CITED: https://docs.discord.com/developers/resources/webhook] |
| "Already posted" dedup across serverless instances | A new locking mechanism | The existing `redisCmd(["SET", key, "1", "NX"])` shape already proven by `cacheLock` in `lib/kv-cache.ts:112-132` | Same Redis instance, same atomic primitive, zero new infrastructure |
| Deferring work past the response | A manual `setTimeout`/background promise left dangling | `after()` from `next/server` | Manually un-awaited promises in a serverless function can be killed mid-flight once the response is sent; `after()` is specifically designed (via Vercel's `waitUntil`) to keep the invocation alive until the callback settles [CITED: nextjs.org/docs/app/api-reference/functions/after] |

**Key insight:** every piece of this phase's backend is already a solved problem somewhere in this
same codebase (locking in `kv-cache.ts`, retryable fetch in `wcl-client.ts`, deferred logging noted
as a TODO pattern in `observability.ts`) or in the sister repo (webhook POST shape in
`lib/discord.ts`/`lib/discord-loot-announcements.ts`). The work is wiring, not invention.

## Runtime State Inventory

Not applicable — this phase is not a rename/refactor/migration. No existing string, key, or ID is
being renamed. New state introduced by this phase (the `pf:discord_posted:{code}` Redis keys, the
`DISCORD_ANNOUNCEMENTS_WEBHOOK_URL` env var) is additive, not a migration of existing data.

## Common Pitfalls

### Pitfall 1: Two different Discord links on the same homepage

**What goes wrong:** `app/components/LandingHero.tsx` already renders a footer-area link to
`discord.gg/bigyikes` [VERIFIED: app/components/LandingHero.tsx:161 — `<a href="https://discord.gg/bigyikes" ... >Big Yikes</a>` in `<footer className="text-xs text-muted-foreground space-y-1">`]. This is the **same** community LootList+'s own footer already links (`discord.gg/JNJewThYAB`, labelled "Big Yikes" too [VERIFIED: /Users/alexander.mayes/Code/personal/loot-list-plus/app/components/landing/LandingFooter.tsx:83-89]) — it is the developer's personal/general WoW-community Discord, unrelated to the **new, dedicated ParseForge Discord** this phase creates (D-01). If the new site-wide `Footer` (mounted in `app/layout.tsx`) simply adds a *second* Discord link without addressing the homepage-only footer in `LandingHero.tsx`, the homepage will show **two different "join our Discord"-shaped links** pointing at two different servers, which is confusing and undercuts D-01's entire "land in a real ParseForge community" goal.
**Why it happens:** `LandingHero.tsx`'s footer is homepage-only and pre-existing (Phase 3 or earlier); this phase's new `Footer` is being added independently as a *site-wide* component per the UI-SPEC.
**How to avoid:** The planner must decide explicitly, as a plan task, whether to (a) leave `LandingHero.tsx`'s `discord.gg/bigyikes` link untouched and clearly differentiate the two (e.g. relabel it "Dev's community" or move it out of the primary footer flow), or (b) remove/absorb it into the new site-wide `Footer` now that a real ParseForge Discord exists. The UI-SPEC does not resolve this — it only specifies the *new* footer's two links, and is silent on `LandingHero.tsx`'s existing one.
**Warning signs:** A UAT reviewer visiting `/` sees two "Discord" links with different destinations and no obvious differentiation.

### Pitfall 2: Fight-order assumption for D-06's "last recorded kill" rule

**What goes wrong:** `mapReportMeta` (used by `getReportMeta`) drops each fight's `startTime`/`endTime` in favor of a computed `duration` [VERIFIED: lib/report-meta.ts:18-28 — the `.map()` only emits `{ id, name, encounterID, kill, difficulty, bossPercentage, duration }`]. The raw `WCLFight` type *does* carry `startTime`/`endTime` [VERIFIED: lib/wcl-types.ts:3-13 — `interface WCLFight { id; name; encounterID; kill; startTime; endTime; difficulty; bossPercentage; fightPercentage; }`]. If the "featured fight" selection logic is written against the already-mapped `ReportMeta.fights` and assumes array order = chronological order, that assumption is untested in this codebase (no fixture with multi-fight order exists in `lib/__fixtures__/`) — [ASSUMED] only, based on general WCL API behavior, not confirmed against a real multi-fight payload this session.
**Why it happens:** The mapping in `report-meta.ts` was written for the analyze page's own needs (Phase 1–3), which never needed absolute ordering — only per-fight facts.
**How to avoid:** Implement the fight-selection logic (last kill, else longest wipe) inside `report-meta.ts` (or a helper it calls) against the **raw** `report.fights` (which has `startTime`), sorting explicitly by `startTime` descending — do not rely on array order, and do not perform this selection against the already-mapped `ReportMeta.fights`.
**Warning signs:** The auto-posted card features a fight that isn't actually the most recent kill in the raid night.

### Pitfall 3: The demo report and repeat-view amplification

**What goes wrong:** The hardcoded `DEMO_REPORT` is linked from the homepage's "see a live example"
CTA and is also permanently pinned into `app/sitemap.ts` [VERIFIED: app/sitemap.ts:20-24 —
"The landing-page "See a live example" report. Hardcoded so at least one real, indexable report
page is always crawlable"]. It is visited far more often than a typical report. Without the
Pitfall-1-adjacent dedup guard (Pattern 2), the demo report would attempt to post to Discord on
every single visit.
**Why it happens:** The demo report is deliberately evergreen and heavily linked — exactly the
kind of report that gets rendered thousands of times.
**How to avoid:** The `pf:discord_posted:{code}` guard from Pattern 2 handles this correctly by
design (posts once, ever, for any code including the demo) — just make sure the guard is checked
**before** any Discord POST is attempted, not after.

### Pitfall 4: No existing server→PostHog bridge

**What goes wrong:** The phase description implies "the webhook post" should be PostHog-visible,
but this codebase's server-side observability (`lib/observability.ts`) explicitly has **no**
PostHog forwarding yet — it's documented only as a future "Extension point" [VERIFIED:
lib/observability.ts:9-11 — "Extension point: to also stream these into PostHog (project 337485)
alongside the client events, forward from `logEvent` via posthog-node here, flushing in a Vercel
`after()` callback so it never blocks the response."]. Building a full `posthog-node` server
integration just for this one event would be significant new scope beyond this phase's stated
footprint.
**Why it happens:** All existing `posthog.capture(...)` calls in this codebase are from
browser-side client components [VERIFIED via grep: every `posthog.capture` call site listed is
under `app/components/*.tsx` or `app/analyze/[reportCode]/hooks/*.ts`, all client-side hooks/components].
**How to avoid:** Instrument the webhook post server-side via the existing `logEvent` pattern
(`logEvent("discord_report_announced", { report_code, fight_id, kill })`), matching `wclQuery`'s
own `logEvent("wcl_retry", ...)` convention — do not build a new server-side PostHog client for
this one event. The PostHog instrumentation the phase description actually requires (per OPS-01
and the phase's own success criteria) is for the **footer link clicks**, which are genuinely
client-side and need no new infrastructure.

### Pitfall 5: Client-boundary requirement for a footer that "has no interactive components"

**What goes wrong:** The UI-SPEC states "No new interactive components... no data-dependent
states," which might read as "this can be a Server Component." But OPS-01 requires the cross-promo
link clicks to be PostHog-instrumented, and every `posthog.capture` call in this codebase lives
inside a `"use client"` boundary (browser SDK requirement) — there is no server-side capture path
(Pitfall 4). A `Footer` built as a pure Server Component would have nowhere to put the `onClick`
handler.
**Why it happens:** "No interactive UI states" (loading/empty/error) is a different claim than "no
event handlers at all" — the UI-SPEC's scoping is about visual/UX states, not about whether a
click handler exists.
**How to avoid:** Give the two `<a>` tags (or a small wrapping component) a `"use client"` boundary
so `posthog.capture("cross_promo_click", {...})` can fire in an `onClick`, exactly like every other
tracked link/button in this codebase (`ThemeToggle.tsx`, `ComparisonSummary.tsx`).

## Code Examples

### Discord webhook JSON payload shape

```json
// Source: https://docs.discord.com/developers/resources/webhook (official Discord docs)
POST https://discord.com/api/webhooks/{webhook.id}/{webhook.token}
Content-Type: application/json

{
  "embeds": [
    {
      "title": "Gruul the Dragonkiller",
      "url": "https://parseforge.gg/analyze/AbC123XyZ?fight=7&view=awards&ref=discordbot",
      "color": 13938243,
      "image": { "url": "https://parseforge.gg/og?report=AbC123XyZ&fight=7&view=awards" },
      "timestamp": "2026-09-23T18:00:00.000Z"
    }
  ]
}
```
Discord returns `204 No Content` on success [CITED: https://docs.discord.com/developers/resources/webhook].
Embed limits (relevant ones): title ≤256 chars, total embed ≤6,000 chars — comfortably within
what a fight name + URL needs [CITED: https://docs.discord.com/developers/resources/webhook].

### 429 handling (if ever hit — expected volume makes this rare)

```
// Source: https://discord.com/developers/docs/topics/rate-limits (official Discord docs)
// On HTTP 429, the JSON body includes `retry_after` (seconds, float, ms precision) and
// `global` (true if the 50/s per-token global limit was hit, not just this webhook).
// Per-webhook limit: ~30 requests/60s. Per-channel: 5 requests/5s (shared across all
// webhooks posting to that channel). At "one post per newly-public report," this phase's
// volume is far below any of these — a single retry-after-wait-then-give-up is sufficient;
// no queueing/backoff infrastructure is needed.
```

### Reusing the existing atomic-SET pattern for dedup (adapt, don't duplicate)

```typescript
// Source: lib/kv-cache.ts:112-132 (VERIFIED, read this session) — cacheLock's existing shape,
// adapted for a permanent (no EX) "posted once" marker instead of a 20s lock:
export async function cacheLock(key: string): Promise<boolean> {
  if (!usingSharedCache) return false;
  try {
    const { result } = await redisCmd(["SET", `lock:${key}`, "1", "NX", "EX", LOCK_TTL_SEC]);
    return result === "OK";
  } catch (err) {
    console.error(`[kv-cache] cacheLock ${key} failed: ${(err as Error).message}`);
    return false;
  }
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|---------------|--------|
| Manual `waitUntil`/dangling promise for post-response work | `after()` from `next/server` | Stable since Next.js 15.1.0 [CITED: nextjs.org] | This project is on 16.1.6, well past stabilization — `after()` is the correct, supported primitive, not an experimental one requiring a `next.config.ts` flag |

**Deprecated/outdated:** `unstable_after` (the pre-15.1.0 name) — this project should import the
stable `after` export directly; no legacy naming applies here.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `report.fights` (raw WCL payload) is returned in chronological/fight-order, so sorting by `startTime` (not array position) reliably yields "the last recorded kill" — no fixture in this codebase confirms ordering for a real multi-fight report | Pitfall 2 / Pattern 3 | If WCL's fight order is ever non-chronological, sorting explicitly by `startTime` (recommended) sidesteps this entirely — the assumption is about *why* to sort by `startTime` rather than trust array order, not about the sort itself being wrong |
| A2 | The developer will create the new dedicated Discord server and its webhook manually (per D-10) before this phase's code can be tested end-to-end — the webhook URL literally does not exist yet at planning time | Environment Availability | Any plan must gate the "post a test message to the real webhook" verification step behind a `checkpoint:human-verify` (developer creates server + webhook, supplies the URL as a Vercel env var) |
| A3 | Recommending the explicit-embed approach (image.url → `/og`) over relying on Discord's own link-unfurl crawler is the safer implementation choice, given this project's own unresolved "real Discord unfurl NOT OBTAINED" finding (STATE.md) — but a plain-URL message *would* also work if Discord's crawler correctly reads `/analyze`'s OG meta tags; this has genuinely never been confirmed for this domain in production | Summary / Pattern 3 | Low risk either way — the explicit-embed approach is strictly more control, not a correctness gamble, but the plan should note this decision is a deliberate hedge against an unverified assumption elsewhere in the project, not a proven requirement |
| A4 | `Footer` should be built with a `"use client"` boundary (or a small client wrapper for just the two links) to support `posthog.capture` on click, per Pitfall 5 | Pattern discussion / Pitfall 5 | If built as a pure Server Component instead, the OPS-01 PostHog-instrumentation requirement for cross-promo clicks cannot be met without a follow-up change |

## Open Questions

1. **Should `LandingHero.tsx`'s existing `discord.gg/bigyikes` link be changed at all?**
   - What we know: it's the developer's own general WoW-community Discord (same one LootList+
     also links), pre-existing, unrelated to this phase's new dedicated ParseForge Discord.
   - What's unclear: 05-CONTEXT.md's decisions (D-01 through D-10) never mention this existing
     link at all — it's out of the discussed decision set entirely.
   - Recommendation: Treat as in-scope-but-undecided. The plan should include an explicit task
     that either (a) leaves it untouched and relies on the two links' different labels/positions
     to avoid confusion, or (b) removes/relabels it now that a real ParseForge Discord exists —
     and should record which was chosen and why, since neither option is implied by any locked
     decision.

2. **Does the new site-wide `Footer` replace `LandingHero.tsx`'s homepage-only footer block, or
   coexist with it?**
   - What we know: `LandingHero.tsx`'s footer currently carries WCL attribution, supported-versions
     note, the Big Yikes credit, a GitHub link, and Privacy/Terms links — none of which are this
     phase's concern.
   - What's unclear: whether the new `Footer` (mounted in `app/layout.tsx`, appearing on every
     route) should absorb the homepage-only content, or the homepage should end up with two
     stacked footers (the new site-wide one plus the old homepage-only one).
   - Recommendation: Simplest correct answer — mount the new `Footer` as a genuinely new,
     site-wide element (per the UI-SPEC's own framing) and leave `LandingHero.tsx`'s existing
     footer exactly where it is; the homepage will show both, which is not wrong, just worth the
     planner deciding on purpose (rather than by accident) given Open Question 1's overlap.

3. **Should the two new footer links be added to `docs/PROTECTED-ELEMENTS.md`?**
   - What we know: the file's own stated purpose is protecting share-loop surfaces from later
     ad/redesign crowding (Phase 4, Phase 7); 05-CONTEXT.md's `code_context` section flags this as
     a maybe ("may need a new row"), and the UI-SPEC's own Registry Safety section says no new
     registry risk exists this phase.
   - What's unclear: whether Phase 7's redesign gate should be forced to preserve these two links
     specifically, or whether that's over-engineering for a two-link footer with no crowding risk
     yet identified.
   - Recommendation: Claude's discretion, as 05-CONTEXT.md itself says. Given the UI-SPEC found no
     registry/crowding risk this phase, the pragmatic default is **not** to add new
     `data-protected` rows now — Phase 7's own SEO-preservation gate (`npm run seo-invariants`)
     already covers "internal links remain real `<a>` tags," which is this phase's actual concern.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Upstash Redis (`KV_REST_API_URL`/`TOKEN` or `UPSTASH_REDIS_REST_*`) | Dedup guard (Pattern 2), single-flight cache reuse | ✓ in production (per CLAUDE.md: provisioned via Vercel Marketplace, resource `upstash-kv-amber-bell`) | — | Local dev has no Redis; `usingSharedCache` is `false` there — recommend the webhook trigger no-op entirely when `!usingSharedCache`, matching the existing graceful-degradation contract, rather than risk unguarded reposting |
| A real Discord server + `#announcements` webhook URL | The entire SHARE-04 auto-post feature | ✗ — does not exist yet; D-10 has the developer creating the server manually as part of this phase's own rollout | — | None — this is genuinely new infrastructure this phase creates. Gate the "post a real test message" verification step behind `checkpoint:human-verify` |
| `DISCORD_ANNOUNCEMENTS_WEBHOOK_URL` env var in Vercel | Same as above | ✗ — new secret, must be added to Vercel env (Production, and Preview if the plan wants to test there) | — | Code must treat an unset value as "feature disabled," same pattern as `lib/ads.ts`'s `adsEnabled()` gate |
| Node.js 20 / npm on local PATH | Local `npx tsc --noEmit` verification | ✓ (per CLAUDE.md, requires prepending `~/.local/node20/bin`) | 20 | — |

**Missing dependencies with no fallback:**
- The real Discord server, its `#announcements` channel, and that channel's webhook URL — this
  phase's own D-10 decision is what creates them; there is no way to fully verify the live posting
  path until the developer has done that manual step and supplied the URL.

**Missing dependencies with fallback:**
- Local Redis absence (local dev) — the webhook trigger should simply no-op, exactly like
  `adsEnabled()`/`usingSharedCache` already do elsewhere in this codebase.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest (already installed and used project-wide) [VERIFIED: package.json — `"test": "vitest run"`; `vitest.config.ts` present at repo root] |
| Config file | `vitest.config.ts` |
| Quick run command | `npx vitest run lib/discord-announce.test.ts` (once the new test file exists) |
| Full suite command | `npm test` (aliases `vitest run`) |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SHARE-04 | Dedup guard: second call for the same report code returns `false` without a second webhook POST | unit | `npx vitest run lib/discord-announce.test.ts -t "dedup"` | ❌ Wave 0 — new file |
| SHARE-04 | Fight selection: given fights with a mix of kills/wipes, the last kill (by `startTime`) is chosen; given only wipes, the longest wipe is chosen | unit | `npx vitest run lib/discord-announce.test.ts -t "fight selection"` | ❌ Wave 0 — new file |
| SHARE-04 | Webhook POST failure (network error, non-2xx) never throws out of `maybeAnnounceReport` | unit | `npx vitest run lib/discord-announce.test.ts -t "never throws"` | ❌ Wave 0 — new file |
| COMM-02 | UTM query string on both footer links matches the agreed convention exactly | unit (string-shape assertion) or a small `Footer.test.tsx` | `npx vitest run app/components/Footer.test.tsx` | ❌ Wave 0 — new file |
| COMM-01 / COMM-02 | Footer renders both links unconditionally on every route (no data-dependent state, per UI-SPEC) | unit (render test) | same file as above | ❌ Wave 0 — new file |

### Sampling Rate

- **Per task commit:** `npx vitest run lib/discord-announce.test.ts` (and/or the new `Footer.test.tsx`)
- **Per wave merge:** `npm test` (full suite — this project already has 226+ passing tests per
  STATE.md's Phase 3 close-out; keep it green)
- **Phase gate:** Full suite green before `/gsd-verify-work`, plus the manual Discord-post
  checkpoint (Environment Availability) since no automated test can confirm a real Discord message
  was received.

### Wave 0 Gaps

- [ ] `lib/discord-announce.test.ts` — covers the dedup guard, fight-selection rule, and
  never-throws webhook contract (no existing file covers any of this)
- [ ] `app/components/Footer.test.tsx` — covers the two links' hrefs/UTM params and unconditional
  rendering
- [ ] No framework install needed — Vitest is already fully wired project-wide

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | No new authentication surface — the webhook URL itself *is* the credential (bearer-token-shaped secret embedded in the URL path) |
| V3 Session Management | no | Not applicable — server-to-server POST, no session |
| V4 Access Control | no | Not applicable |
| V5 Input Validation | yes | The webhook trigger only ever consumes data this project's own `wclQuery`/`mapReportMeta` already validated (report code regex, fight shape); no new untrusted input surface is introduced. The new footer links carry only static, hardcoded/constant UTM strings — no user input flows into either link's `href` |
| V6 Cryptography | no | Not applicable — no new crypto; the webhook URL's secret token is opaque to this app, never parsed or stored beyond the env var |
| V9 Communications (data in transit) | yes | The webhook URL must be HTTPS (Discord's webhook endpoints are HTTPS-only by default) and must never be logged in full — `logEvent` calls should log `report_code`/`fight_id`, never the webhook URL itself |
| V14 Configuration | yes | `DISCORD_ANNOUNCEMENTS_WEBHOOK_URL` must be a **non**-`NEXT_PUBLIC_`-prefixed secret (never bundled to the client), following this project's existing `WCL_CLIENT_ID`/`WCL_CLIENT_SECRET` convention, and must never be committed or printed (per CLAUDE.md's standing secrets policy) |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Webhook URL leaked into client bundle or logs | Information Disclosure | Never prefix the env var with `NEXT_PUBLIC_`; never `console.log`/`logEvent` the full URL; only reference it inside the server-only `lib/discord-announce.ts` module |
| Webhook URL leaked via a thrown error's stack trace reaching the client | Information Disclosure | The webhook POST logic must catch all errors internally (never rethrow) — matches the "never fail an unfurl"/never-throw contract already established by `app/og/route.tsx` and this project's other best-effort helpers (`cacheGet`/`cacheSet`/`cacheLock`) |
| A malicious actor spamming report submissions to flood `#announcements` | Denial of Service (of the Discord channel, not the app) | D-05 deliberately accepts "every new public report triggers a post, no filter" as the simplest rule; the existing per-IP rate limit on `/api/report/[code]` (`checkRateLimit`, bucket `"report"`) already caps how fast a single IP can mint new "public report" renders, which indirectly caps webhook-post volume too |
| SSRF via a webhook URL an attacker controls | Tampering | Not applicable — the webhook URL is a fixed env var the developer sets, never derived from user input; there is no user-supplied URL anywhere in this flow |

## Sources

### Primary (HIGH confidence — direct file reads this session)

- `lib/report-meta.ts` (full file) — `getReportMeta`'s exact hook point and `recordRecentReport` call site
- `lib/kv-cache.ts` (full file) — `cacheLock`/`redisCmd` atomic-SET pattern, `usingSharedCache` gate
- `lib/wcl-client.ts` (full file) — outbound-fetch/retry conventions, token caching pattern
- `lib/rate-limit.ts` (full file) — fail-open Redis-backed rate limiting pattern
- `lib/ads.ts` (full file) — env-var feature-flag pattern (`adsEnabled()`), `NEXT_PUBLIC_` convention
- `lib/observability.ts` (full file) — server-side logging convention, explicit "no PostHog bridge yet" note
- `app/og/route.tsx` (full file) — awards-card rendering, `MIN_AWARDS_FOR_CARD` fallback, never-fail-an-unfurl contract
- `lib/wcl-types.ts` (`WCLFight` interface, lines 3-13) — raw fight shape including `startTime`
- `app/components/LandingHero.tsx` (footer section, lines 130-172) and `app/components/Navbar.tsx` (full file) — existing link/footer conventions
- `app/layout.tsx` (full file) — current root layout, confirmed no footer exists site-wide today
- `docs/PROTECTED-ELEMENTS.md` (full file) — protected-elements mechanism and scope
- `.env.example` — env var naming convention (`WCL_CLIENT_ID`/`SECRET` unprefixed secrets vs. `NEXT_PUBLIC_*` public config)
- `.planning/phases/05-community-cross-promotion/05-CONTEXT.md`, `05-UI-SPEC.md`, `.planning/REQUIREMENTS.md`, `.planning/STATE.md`, `.planning/config.json` — phase decisions, UI contract, requirements, project history, workflow settings
- `/Users/alexander.mayes/Code/personal/loot-list-plus/lib/discord.ts`, `lib/discord-loot-announcements.ts`, `app/components/landing/LandingFooter.tsx` — sister-repo prior art (bot-token DM/channel pattern, existing `discord.gg/JNJewThYAB` link, existing "Parses by parseforge.gg" line)

### Secondary (MEDIUM confidence — official docs fetched this session)

- https://nextjs.org/docs/app/api-reference/functions/after — `after()`'s stability, import path, call-site restrictions (fetched live, version `16.3.6`, dated 2026-03-13)
- https://docs.discord.com/developers/resources/webhook — webhook execute payload shape, embed field limits (via WebSearch summary)
- https://discord.com/developers/docs/topics/rate-limits — 429/`Retry-After` semantics, per-webhook/per-channel/global limits (via WebSearch summary)

### Tertiary (LOW confidence)

- None — every claim above is either a direct file read this session or a fetched/searched
  official documentation source. Assumption A1 (fight ordering) is explicitly logged rather than
  presented as verified.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new dependency; `after()`'s stability confirmed against live official docs, existing patterns confirmed by direct file reads
- Architecture: HIGH — hook point, dedup risk, and fight-selection data-availability issue all confirmed by reading the actual source files this session
- Pitfalls: HIGH — every pitfall traces to a specific line range read this session, not inference

**Research date:** 2026-09-23
**Valid until:** 30 days (stable Next.js API + a small, self-contained backend feature; the one
volatile fact — Discord's webhook rate-limit numbers — is unlikely to change but should be
re-checked if implementation is delayed past ~90 days)
