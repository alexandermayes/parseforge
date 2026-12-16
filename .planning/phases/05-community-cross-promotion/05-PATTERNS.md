# Phase 5: Community & Cross-Promotion - Pattern Map

**Mapped:** 2026-09-23
**Files analyzed:** 6 (2 new in parseforge, 2 modified in parseforge, 1 new + 1 modified in loot-list-plus)
**Analogs found:** 6 / 6

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|-----------------|---------------|
| `lib/discord-announce.ts` (NEW, parseforge) | service | event-driven (fire-and-forget outbound webhook, triggered by "report went public") | `lib/kv-cache.ts` (`cacheLock`/`redisCmd` for dedup) + `/Users/alexander.mayes/Code/personal/loot-list-plus/lib/discord-loot-announcements.ts` (embed/webhook shape) + `lib/ads.ts` (`adsEnabled()`-style env feature-flag gate) | role-match (composite: no single existing file does "dedup guard + webhook POST + feature flag" in one place, but each half has an exact analog) |
| `lib/discord-announce.test.ts` (NEW, parseforge) | test | unit | any `lib/*.test.ts` in this repo (e.g. `lib/consent.test.ts`/`lib/ads.test.ts` if present) — Vitest, colocated | role-match |
| `lib/report-meta.ts` (MODIFIED, parseforge) | service | request-response (SSR data fetch) + event-driven (new `after()` side effect) | itself (existing `recordRecentReport` call site is the exact hook point) | exact |
| `app/components/Footer.tsx` (NEW, parseforge) | component | request-response (static render, client-side click capture) | `app/components/Navbar.tsx` (site-wide chrome component, link styling, PostHog-adjacent client component) + `app/components/LandingHero.tsx` footer block (existing footer markup/copy conventions) | exact (Navbar for site-wide-chrome-as-client-component pattern; LandingHero footer for footer-specific markup) |
| `app/components/Footer.test.tsx` (NEW, parseforge) | test | unit (render test) | none found — no existing `.test.tsx` for a chrome component in this repo; treat as **no analog**, build from RESEARCH.md's Vitest + Testing Library convention | no analog |
| `app/layout.tsx` (MODIFIED, parseforge) | config/layout | request-response | itself (already renders `<Navbar />` as a sibling of `{children}` — same slot pattern for `<Footer />`) | exact |
| `/Users/alexander.mayes/Code/personal/loot-list-plus/app/components/landing/LandingFooter.tsx` (MODIFIED, loot-list-plus) | component | request-response | itself (existing "Parses by parseforge.gg" `<a>` at lines 91-101 — add UTM params + click capture, don't rebuild) | exact |

## Pattern Assignments

### `lib/discord-announce.ts` (service, event-driven)

**Analogs:** `lib/kv-cache.ts` (dedup lock primitive), `/Users/alexander.mayes/Code/personal/loot-list-plus/lib/discord-loot-announcements.ts` (webhook embed shape), `lib/ads.ts` (feature-flag gate), `lib/wcl-client.ts` (retry/never-throw outbound-fetch convention)

**Dedup guard pattern** — reuse `redisCmd`'s atomic `SET NX` shape, but adapt `cacheLock`'s *temporary* lock into a *permanent* "posted once" marker (no `EX`, or a very long TTL):
```typescript
// lib/kv-cache.ts:112-132 (VERIFIED — cacheLock, the exact primitive to adapt)
export async function cacheLock(key: string): Promise<boolean> {
  if (!usingSharedCache) return false;
  try {
    const { result } = await redisCmd([
      "SET", `lock:${key}`, "1", "NX", "EX", LOCK_TTL_SEC,
    ]);
    // SET ... NX returns "OK" when the key was set, null when it already exists.
    return result === "OK";
  } catch (err) {
    console.error(`[kv-cache] cacheLock ${key} failed: ${(err as Error).message}`);
    return false;
  }
}
```
Adapt to (new exported helper, either added to `kv-cache.ts` or inline in `discord-announce.ts` calling the exported `redisCmd`-equivalent — `redisCmd` itself is not exported today, so either export it or add a new `kv-cache.ts` helper following the exact same shape):
```typescript
// pattern only — mirrors cacheLock but permanent, and fails CLOSED (treats
// an error as "already posted" to avoid ever double-posting, the opposite
// bias from cacheLock's fail-open "not acquired")
export async function markAnnouncedOnce(code: string): Promise<boolean> {
  if (!usingSharedCache) return false;
  try {
    const { result } = await redisCmd(["SET", `pf:discord_posted:${code}`, "1", "NX"]);
    return result === "OK";
  } catch {
    return false;
  }
}
```

**Feature-flag gate pattern** (mirrors `adsEnabled()`'s "env var unset → byte-identical to before" discipline):
```typescript
// lib/ads.ts:121-125 (VERIFIED)
export function adsEnabled(): boolean {
  const enabled = process.env.NEXT_PUBLIC_ADS_ENABLED === "1";
  const pubId = process.env.NEXT_PUBLIC_ADSENSE_PUB_ID ?? "";
  return enabled && pubId !== "";
}
```
Adapt (note: `DISCORD_ANNOUNCEMENTS_WEBHOOK_URL` must NOT be `NEXT_PUBLIC_`-prefixed — it's a secret, unlike the ad IDs):
```typescript
// pattern only
function discordAnnounceEnabled(): boolean {
  return Boolean(process.env.DISCORD_ANNOUNCEMENTS_WEBHOOK_URL) && usingSharedCache;
}
```

**Webhook embed + POST pattern** — reuse the embed shape from LootList+'s proven pattern, but a plain incoming webhook (no bot token, no `Authorization` header — see RESEARCH.md's explicit anti-pattern warning against porting the bot-token approach):
```typescript
// Source: /Users/alexander.mayes/Code/personal/loot-list-plus/lib/discord-loot-announcements.ts:91-116 (VERIFIED)
const embed = {
  title,
  description,
  color: EMBED_COLOR_ORANGE,
  timestamp: new Date().toISOString(),
  footer: { text: 'LootList+' },
}
const res = await discordFetch(
  `https://discord.com/api/v10/channels/${settings.raid_summary_channel_id}/messages`,
  {
    method: 'POST',
    headers: { Authorization: `Bot ${botToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ embeds: [embed] }),
  }
)
if (!res.ok) {
  const text = await res.text()
  console.error(`[loot-announce] discord post failed (${res.status}): ${text}`)
  return false
}
return true
```
Adapt for parseforge (no bot token — an incoming webhook URL is the entire credential; POST straight to it, no `channels/{id}/messages` REST call, no `Authorization` header):
```typescript
// pattern only, per RESEARCH.md's Code Examples section
const embed = {
  title: fightMeta.name,
  url: `https://parseforge.gg/analyze/${code}?fight=${fightId}&view=awards&ref=discordbot`,
  color: 0xd4a843, // GOLD — matches app/og/route.tsx brand hex
  image: { url: `https://parseforge.gg/og?report=${code}&fight=${fightId}&view=awards` },
  timestamp: new Date().toISOString(),
};
try {
  const res = await fetch(process.env.DISCORD_ANNOUNCEMENTS_WEBHOOK_URL!, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ embeds: [embed] }),
  });
  logEvent("discord_report_announced", { report_code: code, fight_id: fightId, ok: res.ok, status: res.status });
} catch (err) {
  logEvent("discord_report_announced", { report_code: code, fight_id: fightId, ok: false, error: (err as Error).message });
  // never rethrow — matches app/og/route.tsx's "never fail an unfurl" contract
}
```

**Retry/never-throw outbound-fetch convention** — for the optional 429-retry-once behavior (RESEARCH.md notes expected volume makes this rare; a single retry-then-give-up is sufficient — do not port LootList+'s full 3-attempt `discordFetch` wrapper, that's over-engineering for a fire-and-forget single POST). If any retry is added, follow `lib/wcl-client.ts`'s general "catch, classify, don't rethrow past the boundary" shape rather than inventing a new one — read `lib/wcl-client.ts` directly at plan time if a retry is added.

**Fight-selection pattern** — must read the RAW `WCLFight[]` (has `startTime`), not the already-mapped `ReportMeta.fights` (drops it):
```typescript
// lib/wcl-types.ts:3-13 (VERIFIED) — the raw shape to select against
export interface WCLFight {
  id: number;
  name: string;
  encounterID: number;
  kill: boolean;
  startTime: number;
  endTime: number;
  difficulty: number;
  bossPercentage: number;
  fightPercentage: number;
}
```
```typescript
// lib/report-meta.ts:18-28 (VERIFIED) — the ALREADY-MAPPED shape that must NOT
// be used for fight selection (no startTime field survives the .map()):
fights: report.fights
  .filter((f) => f.encounterID > 0)
  .map((f) => ({
    id: f.id, name: f.name, encounterID: f.encounterID, kill: f.kill,
    difficulty: f.difficulty, bossPercentage: f.bossPercentage,
    duration: f.endTime - f.startTime,
  })),
```
Selection logic (pattern only, sort explicitly by `startTime`, don't trust array order per RESEARCH.md Pitfall 2/Assumption A1):
```typescript
function pickFeaturedFight(fights: WCLFight[]): WCLFight | null {
  const real = fights.filter((f) => f.encounterID > 0);
  const kills = real.filter((f) => f.kill).sort((a, b) => b.startTime - a.startTime);
  if (kills.length) return kills[0];
  const wipes = real.filter((f) => !f.kill).sort((a, b) => (b.endTime - b.startTime) - (a.endTime - a.startTime));
  return wipes[0] ?? null;
}
```

**Server-side logging** (mirrors the codebase's only server-observability convention):
```typescript
// lib/observability.ts:16-25 (VERIFIED)
export function logEvent(event: string, props: LogProps = {}): void {
  try {
    console.log(JSON.stringify({ metric: event, ...props }));
  } catch {
    // Observability must never break a request.
  }
}
```
Use exactly this — `logEvent("discord_report_announced", { report_code, fight_id, kill })` — never log the webhook URL itself (Security Domain V9/V14 in RESEARCH.md).

---

### `lib/report-meta.ts` (service, request-response + event-driven, MODIFIED)

**Analog:** itself — the exact hook point already exists.

**Current hook point** (VERIFIED, full file read this session):
```typescript
// lib/report-meta.ts:1-6 (imports — add `after` from "next/server" and the new
// module here)
import { cache } from "react";
import { wclQuery, WCLError } from "@/lib/wcl-client";
import { REPORT_META_QUERY } from "@/lib/wcl-queries";
import { recordRecentReport } from "@/lib/kv-cache";
import type { WCLReportData, ReportMeta } from "@/lib/wcl-types";
```
```typescript
// lib/report-meta.ts:58-67 (VERIFIED) — exact insertion point, right after the
// existing recordRecentReport call, before the ok return:
const data = await wclQuery<{ reportData: { report: WCLReportData | null } }>(
  REPORT_META_QUERY,
  { code },
);
const report = data.reportData.report;
if (!report) return { status: "not_found" };
// Record this public report so the sitemap can surface it for crawling.
await recordRecentReport(code, Date.now());
return { status: "ok", meta: mapReportMeta(report) };
```
Adapt (pattern only — insert `after(() => maybeAnnounceReport(code, report))` between the `recordRecentReport` await and the `return`; `report` here is the RAW `WCLReportData`, which still has `startTime` per fight — this is why the hook must live here, not in a later layer per RESEARCH.md's Architecture section):
```typescript
import { after } from "next/server";
import { maybeAnnounceReport } from "@/lib/discord-announce";
// ...
await recordRecentReport(code, Date.now());
after(() => maybeAnnounceReport(code, report)); // never awaited, never blocks, never throws into SSR
return { status: "ok", meta: mapReportMeta(report) };
```

**Error handling pattern already in place** (unchanged, for reference — the discriminated-union "errors as data" convention every consumer of this function relies on):
```typescript
// lib/report-meta.ts:68-76 (VERIFIED)
} catch (err) {
  if (err instanceof WCLError) {
    if (err.kind === "not_found") return { status: "not_found" };
    if (err.kind === "private") return { status: "private" };
  }
  return { status: "error" };
}
```

---

### `app/components/Footer.tsx` (component, request-response, NEW)

**Analogs:** `app/components/Navbar.tsx` (site-wide client-component chrome shell), `app/components/LandingHero.tsx` footer block (existing footer link markup/copy), `app/components/RaidOverview.tsx` (PostHog click-capture-in-handler pattern)

**Client-component + import pattern** (mirrors `Navbar.tsx`'s shell — the footer needs `"use client"` for the `posthog.capture` `onClick` handlers per RESEARCH.md Pitfall 5/A4):
```typescript
// app/components/Navbar.tsx:1-16 (VERIFIED)
"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Hammer, Shield, TrendingUp, Sparkles, BarChart3, History } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import ThemeToggle from "./ThemeToggle";
```
Adapt for `Footer.tsx` (per UI-SPEC: `MessageCircle` for Discord, `ExternalLink` for LootList+, no dialog/button needed — plain `<a>` tags):
```typescript
"use client";

import posthog from "posthog-js";
import { MessageCircle, ExternalLink } from "lucide-react";
```

**Existing link styling/hover convention to reuse exactly** (UI-SPEC calls for `hover:text-gold-from` + underline-on-hover, matching both of these existing conventions):
```typescript
// app/components/Navbar.tsx:90-95 (VERIFIED)
<Link
  href="/tbc-audit"
  className="text-xs text-muted-foreground hover:text-gold-from transition-interactive"
>
  TBC Audit
</Link>
```
```typescript
// app/components/LandingHero.tsx:150-159 (VERIFIED) — this is the existing
// homepage-only footer's exact link style/target/rel convention; the new
// site-wide Footer's outbound links should match this exactly (external,
// new tab, gold-from + hover:underline):
<a
  href="https://www.warcraftlogs.com"
  target="_blank"
  rel="noopener noreferrer"
  className="text-gold-from hover:underline"
>
  Warcraft Logs
</a>
```
Adapt (pattern only, per UI-SPEC copy contract + D-04/D-09):
```tsx
<a
  href={DISCORD_INVITE_URL}
  target="_blank"
  rel="noopener noreferrer"
  className="inline-flex items-center gap-2 text-xs text-gold-from hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
  onClick={() => posthog.capture("cross_promo_click", { destination: "discord", consent_gate_path })}
>
  <MessageCircle className="w-4 h-4" /> Join the Discord
</a>
```

**PostHog click-capture pattern** (the exact shape every tracked click in this codebase already uses):
```typescript
// app/components/RaidOverview.tsx:281-292 (VERIFIED)
const handleCopyAwardsLink = () => {
  const url = buildAwardsShareUrl(window.location.origin, { reportCode, fightId: fight.id });
  navigator.clipboard.writeText(url).then(() => {
    setCopied(true);
    posthog.capture("share_action", {
      kind: "awards_link",
      report_code: reportCode,
      fight_id: fight.id,
      tab: "raid",
    });
    setTimeout(() => setCopied(false), 2000);
  });
};
```
```typescript
// app/components/ReportUrlForm.tsx:27-48 (VERIFIED — simpler direct-capture
// shape, closer to what a static outbound link's onClick needs — no async
// clipboard step, just capture then let navigation proceed):
posthog.capture("report_url_invalid", { url });
// ...
posthog.capture("report_submitted", { ... });
// ...
posthog.capture("demo_report_clicked", { report_code: DEMO_REPORT.code });
```

**Root layout mount pattern** (exact slot Footer should occupy, sibling of Navbar):
```typescript
// app/layout.tsx:112-126 (VERIFIED — full body currently)
<body className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen bg-background bg-noise`}>
  <ThemeProvider>
    <PostHogProvider>
      <Navbar />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16">
        {children}
      </div>
    </PostHogProvider>
  </ThemeProvider>
  <Analytics />
  <SpeedInsights />
</body>
```
Adapt (add `<Footer />` after the content `<div>`, inside `PostHogProvider` so `posthog.capture` has its provider context — mirrors how `Navbar` sits at the same tree level):
```tsx
<Navbar />
<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16">
  {children}
</div>
<Footer />
```

---

### `/Users/alexander.mayes/Code/personal/loot-list-plus/app/components/landing/LandingFooter.tsx` (component, request-response, MODIFIED — sister repo)

**Analog:** itself — the existing "Parses by parseforge.gg" link is the exact element to extend, not replace.

**Existing link to modify** (VERIFIED, full file read this session):
```typescript
// app/components/landing/LandingFooter.tsx:91-101 (VERIFIED)
<p>
  Parses by{' '}
  <a
    href="https://parseforge.gg"
    target="_blank"
    rel="noopener noreferrer"
    className="text-[#bababa] hover:text-white transition-colors"
  >
    parseforge.gg
  </a>
</p>
```
Adapt (add UTM query params to the existing `href`, add an `onClick` posthog capture if LootList+ has an equivalent client-side analytics call elsewhere in that repo — check `lib/analytics.ts` or similar there at plan time; this file is already `'use client'` per line 1, so no new client boundary is needed):
```tsx
<a
  href="https://parseforge.gg?utm_source=lootlistplus&utm_medium=footer&utm_campaign=cross_promo"
  target="_blank"
  rel="noopener noreferrer"
  className="text-[#bababa] hover:text-white transition-colors"
  onClick={() => { /* mirror this repo's own click-tracking convention, if any */ }}
>
  parseforge.gg
</a>
```
**Note:** this file is already `'use client'` (line 1: `import { motion } from 'framer-motion'` requires it) and already uses `framer-motion`'s `fadeIn` variant — do not introduce a different animation approach; match the file's existing style exactly (raw hex colors `#bababa`/`#080808`, not this repo's design tokens — UI-SPEC explicitly says the LootList+ side is out of scope for ParseForge's own color/typography contract).

## Shared Patterns

### Redis dedup/lock primitive
**Source:** `lib/kv-cache.ts:112-132` (`cacheLock`), `redisCmd` (`lib/kv-cache.ts:49-58`)
**Apply to:** `lib/discord-announce.ts`'s "already posted" guard — same atomic `SET NX` shape, permanent instead of TTL'd, fail-closed instead of fail-open (see Pattern Assignments above for the exact adaptation and the reasoning for the flipped fail-direction).

### Fail-safe / never-throw outbound side effects
**Source:** `lib/kv-cache.ts` (`cacheGet`/`cacheSet`/`cacheLock` — every one catches and never rethrows), `app/og/route.tsx`'s "never fail an unfurl" contract (referenced in RESEARCH.md, not re-read this session since RESEARCH.md already quotes the relevant lines), `lib/report-meta.ts`'s discriminated-union error handling
**Apply to:** `lib/discord-announce.ts`'s entire webhook POST path — must never throw out of `after()`'s callback (an uncaught error there is invisible to the user but should still not spam error logs unnecessarily); must never let a slow/failing Discord response add latency to the SSR response (this is guaranteed structurally by using `after()`, not by any try/catch).

### Env-var feature flag (secret vs. public)
**Source:** `lib/ads.ts:121-125` (`adsEnabled()`, public `NEXT_PUBLIC_*` vars) contrasted with `.env.example`'s `WCL_CLIENT_ID`/`WCL_CLIENT_SECRET` convention (unprefixed = server-only secret)
**Apply to:** `DISCORD_ANNOUNCEMENTS_WEBHOOK_URL` — follow the **unprefixed-secret** half of this pattern (like `WCL_CLIENT_SECRET`), NOT the `NEXT_PUBLIC_` half `adsEnabled()` uses for its public config — the webhook URL must never reach the client bundle (Security Domain V14 in RESEARCH.md).

### PostHog client-side capture convention
**Source:** `app/components/RaidOverview.tsx:281-292`, `app/components/ReportUrlForm.tsx:27-48`
**Apply to:** `app/components/Footer.tsx`'s two `onClick` handlers (`posthog.capture("cross_promo_click", {...})`) and the LootList+-side mirror if that repo's footer link gains an equivalent handler. Follow this project's `snake_case` event-naming convention and include `consent_gate_path` per 03-CONTEXT.md D-14/D-16 (referenced in 05-CONTEXT.md's canonical_refs — read `lib/consent.ts` at plan time for the exact `consent_gate_path` accessor if not already in scope).

### Server-side structured logging
**Source:** `lib/observability.ts:16-25` (`logEvent`)
**Apply to:** `lib/discord-announce.ts`'s webhook-post outcome logging (`logEvent("discord_report_announced", {...})`) — this is the only server-side event this phase needs, and there is explicitly no server→PostHog bridge yet (RESEARCH.md Pitfall 4) so `logEvent` alone is correct, not a stopgap.

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `app/components/Footer.test.tsx` | test | unit (render test) | No existing `.test.tsx` for a site-wide chrome component was found in this repo (grep for `*.test.tsx` turned up none in `app/components/`); build from RESEARCH.md's stated Vitest convention (`vitest.config.ts` already wired project-wide) and standard React Testing Library render assertions (both links present, correct `href`s including UTM params, `target="_blank"`/`rel="noopener noreferrer"` present) rather than copying a non-existent analog. |

## Metadata

**Analog search scope:** `lib/` and `app/components/` in parseforge; `lib/`, `app/components/landing/` in `/Users/alexander.mayes/Code/personal/loot-list-plus` (per 05-CONTEXT.md's explicit canonical_refs pointers — no broader repo-wide glob search was needed since RESEARCH.md and CONTEXT.md already named every file to inspect).
**Files scanned:** 11 (10 read in full or targeted range this session, all confirmed git-tracked via `git ls-files`; 1 — `Footer.test.tsx`'s analog search — confirmed absent via grep, not read).
**Pattern extraction date:** 2026-09-23
