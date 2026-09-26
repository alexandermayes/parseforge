---
phase: 05-community-cross-promotion
reviewed: 2026-09-26T22:26:28Z
depth: standard
files_reviewed: 16
files_reviewed_list:
  - .env.example
  - /Users/alexander.mayes/Code/personal/loot-list-plus/app/components/landing/LandingFooter.tsx
  - app/components/Footer.tsx
  - app/components/LandingHero.tsx
  - app/layout.tsx
  - docs/DISCORD-SEED.md
  - docs/DISCORD.md
  - docs/OPS-01-SHIP-GATE.md
  - lib/cross-promo.test.ts
  - lib/cross-promo.ts
  - lib/discord-announce.test.ts
  - lib/discord-announce.ts
  - lib/kv-cache.ts
  - lib/report-meta.ts
  - lib/share-links.test.ts
  - lib/share-links.ts
findings:
  critical: 0
  warning: 5
  info: 3
  total: 8
status: issues_found
---

# Phase 5: Code Review Report

**Reviewed:** 2026-09-26T22:26:28Z
**Depth:** standard
**Files Reviewed:** 16
**Status:** issues_found

## Summary

Reviewed the Discord auto-post pipeline (`lib/discord-announce.ts`, its wiring in
`lib/report-meta.ts`, and the dedup primitive in `lib/kv-cache.ts`), the cross-promo
link contract and its consumer (`lib/cross-promo.ts`, `app/components/Footer.tsx`,
`app/layout.tsx`), the share-link builder additions (`lib/share-links.ts`), the
homepage copy disambiguation (`app/components/LandingHero.tsx`), the sister repo's
footer (read-only), and the phase's docs/evidence.

`npx tsc --noEmit` is clean and the three phase-owned test files
(`cross-promo.test.ts`, `discord-announce.test.ts`, `share-links.test.ts`, 54 tests)
pass locally. The pure link/URL-builder modules (`cross-promo.ts`, `share-links.ts`)
are well-covered and correctly implemented — no defects found there beyond minor
notes below.

The auto-post pipeline (`discord-announce.ts` + `report-meta.ts` + `kv-cache.ts`) is
functionally correct and matches its own documented invariants (never throws, fires
at most once per report, webhook URL never logged), but it has no content-moderation
or volume control: **any anonymous visitor can force an attacker-chosen WCL report
title into the official ParseForge Discord `#announcements` channel by opening any
public report's `/analyze/{code}` URL once**, and nothing caps how many *distinct*
reports can announce per unit time. This is called out in the phase's own ship-gate
doc as an accepted "no filter" decision (D-05), but it is a real, provable brand-abuse
surface and worth a second look now that the feature is live in production.

Also found: the sister repo's `LandingFooter.tsx`, as it exists in the working tree at
the path this review was pointed at, does **not** contain the UTM attribution or
PostHog capture that `docs/OPS-01-SHIP-GATE.md` documents as merged and live — the
working tree is checked out on an unrelated branch that predates that merge. Verified
`origin/main` in that repo does have the fix, so this is a stale-checkout/workspace
hygiene issue, not a production defect — but it means the file as read in this review
does not reflect what's actually shipped.

No hardcoded secrets, no `eval`/`innerHTML`-class issues, no empty catch blocks, and
no debug artifacts (`console.log`, `TODO`/`FIXME`) were found in any of the phase's
own source files.

## Warnings

### WR-01: Discord auto-post has no content moderation or volume cap

**File:** `lib/report-meta.ts:75`, `lib/discord-announce.ts:150-190`, `lib/kv-cache.ts:156-165`
**Issue:** `getReportMeta` schedules `maybeAnnounceReport` for *every* successfully-loaded
public report, with no check that the visitor is a real ParseForge user rather than
someone who merely knows or guesses a public WCL report code. `sanitizeEmbedText` only
strips ASCII control characters and collapses whitespace (`lib/discord-announce.ts:60-65`)
— it does not filter profanity, slurs, or other abuse, and `report.title` is
fully attacker-controlled (any WCL user can title their own report anything). Because
`markAnnouncedOnce` (`lib/kv-cache.ts:156`) dedups per report code only, an attacker
can still get an unlimited number of *distinct* reports posted by cycling through
different public report codes — there is no per-IP or global rate limit on the number
of new announcements per time window. The result: anyone who can produce or find a
public WCL report with an offensive title, and get a single `/analyze/{code}` request
to render (their own click, a bot crawl, or tricking someone else into opening a link),
can force that title into the official, developer-branded `#announcements` channel,
and can repeat this with a fresh report code as often as they like.

This is explicitly called out as an accepted trade-off in `docs/OPS-01-SHIP-GATE.md`
("the deploy makes the auto-post live for every newly public report with no filter
(D-05)"), so it may already be a conscious decision — but it should be revisited now
that it's live in production, since it is a low-effort way to post arbitrary text to a
branded, developer-moderated Discord channel with no in-app control.
**Fix:** Consider at least one of: (a) a lightweight profanity/abuse filter on
`report.title` before it reaches `author.name`; (b) a global rate limit on
`maybeAnnounceReport` (e.g., max N new announcements per hour via a Redis counter,
independent of the per-report dedup); (c) restricting auto-post to reports that were
actually submitted through ParseForge's own form/homepage flow (e.g., a short-lived
Redis flag set when a user pastes a URL into `ReportUrlForm`, checked before
`maybeAnnounceReport` posts) rather than any report that merely renders.

### WR-02: Inconsistent type for the `status` field across `discord_report_announced` log events

**File:** `lib/discord-announce.ts:174-189`
**Issue:** The success path logs `status: res.status` (a number, the HTTP status code —
line 179), but the catch-all failure path logs `status: (err as Error).message` (a
string, an arbitrary error message — line 187). Both are logged under the same event
name and same key. This violates the project's own logging convention
(`.claude/CLAUDE.md`: "Keep keys flat and low-cardinality... not arbitrary values")
and makes any downstream query/dashboard that aggregates or filters on `status`
unreliable, since it has to handle both a bounded numeric domain and unbounded free
text under one field.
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
Drop `status` entirely from the catch branch (or set it to `undefined`/`0`) and put
the message under a distinctly-named `error` key instead.

### WR-03: Permanent dedup claim is burned before the POST succeeds

**File:** `lib/discord-announce.ts:150-172`, `lib/kv-cache.ts:156-165`
**Issue:** `markAnnouncedOnce(code)` is called and awaited (line 157) *before* the
webhook POST is attempted (line 167). If the POST then fails for a reason unrelated to
Discord's own rate limiting — a network blip, DNS failure, a transient 5xx from
Discord, or the 5-second `AbortSignal.timeout` firing — the claim is already
permanently spent (`kv-cache.ts` sets it with no `EX`, i.e. forever). That specific
report will then never announce, ever, with no automatic retry and no alerting; the
only trace is a single `ok:false` JSON log line that nothing currently watches. The
module's own comment acknowledges the general fail-closed bias ("a Redis blip that
costs one missed announcement is recoverable") but a lost announcement here is not
actually recoverable without a manual Redis key deletion, and there's no runbook step
for it.
**Fix:** Either move the claim to after a confirmed successful POST (accepting a small
window where concurrent first-requests could double-post, which is arguably a smaller
harm than a silent permanent miss), or add explicit alerting/monitoring on
`discord_report_announced` events with `ok:false` so a lost announcement is caught and
the Redis key can be manually cleared.

### WR-04: `embed.title` is not sanitized, unlike `author.name` and `footer.text`

**File:** `lib/discord-announce.ts:91-110`
**Issue:** `buildAnnouncementEmbed`'s own doc comment (lines 84-90) explains that
Discord renders markdown in `title`/`description` but treats `author.name` and
`footer.text` as inert, which is exactly why the operator-typed `report.title` is
routed only through `sanitizeEmbedText` into `author.name`. But `embed.title` is set
directly to `fight.name` (line 102) with no call to `sanitizeEmbedText` at all — the
one field the comment calls out as markdown-rendering is the one field left
unsanitized. Today this is low-risk because `fight.name` only reaches this function
for encounters with `encounterID > 0` (`pickFeaturedFight`, `discord-announce.ts:75`),
i.e. WCL's own fixed boss-name dataset, not free text — but the inconsistency means a
future change that widens what can reach `buildAnnouncementEmbed` (e.g. supporting
custom/user-named "encounters", or a different `fights` source) would silently
reintroduce the exact class of issue this file's own comment is designed to prevent.
**Fix:**
```typescript
title: sanitizeEmbedText(fight.name, 128),
```

### WR-05: Sister repo's `LandingFooter.tsx` working tree does not reflect the merged cross-promo fix

**File:** `/Users/alexander.mayes/Code/personal/loot-list-plus/app/components/landing/LandingFooter.tsx:92-101`
**Issue:** The file as it exists in the working tree at this path has:
```tsx
<a href="https://parseforge.gg" target="_blank" rel="noopener noreferrer" ...>
  parseforge.gg
</a>
```
— no `utm_source=lootlistplus` query string and no `cross_promo_click` PostHog
capture. `docs/OPS-01-SHIP-GATE.md` (this same phase, Part 7) documents this exact
anchor as having been fixed in commit `0599a1041778d6604182338363c972578b93739b`,
merged via PR #272, and verified live on `https://www.lootlistplus.com/pricing` in
production. Read-only verification in the sister repo confirms the discrepancy is a
stale local checkout, not a shipped defect: the working tree is currently on branch
`fix/273-classic-missing-loot`, and `git merge-base --is-ancestor 0599a104 HEAD`
returns false for both that branch and local `main` — but returns true for
`origin/main`. Local `main` itself is also behind `origin/main` (missing the merge).
Production and `origin/main` are confirmed correct; only the local working copy at
the reviewed path is stale. Flagging this because reviewing "the code" at the given
path currently shows behavior that contradicts what the phase's own evidence log
claims is shipped, and because continuing work from this stale branch/local `main`
risks accidentally reverting or conflicting with the merged fix.
**Fix:** In the sister repo, `git fetch origin && git checkout main && git pull` (or
rebase `fix/273-classic-missing-loot` onto an up-to-date `main`) before further work
that touches `LandingFooter.tsx`, so the local tree matches `origin/main`/production.

## Info

### IN-01: External footer links give no accessible "opens in a new tab" cue

**File:** `app/components/Footer.tsx:31-48`
**Issue:** Both cross-promo links use `target="_blank"` but the visible link text
("Join the Discord", "Also by us — LootList+") gives no indication, visual or
screen-reader-only, that activating them opens a new tab/window.
**Fix:** Add a visually-hidden suffix, e.g. `<span className="sr-only"> (opens in a new tab)</span>`, or an `aria-label` on the anchor incorporating that detail.

### IN-02: No component-level test for the new `Footer.tsx`

**File:** `app/components/Footer.tsx`
**Issue:** `lib/cross-promo.ts`'s data is well unit-tested, but the component that
renders it and wires the `cross_promo_click` capture has no colocated test — coverage
for the actual click → `posthog.capture` wiring, the `route`/`consent_gate_path`
props, and the icon-per-destination mapping currently rests entirely on the manual
production verification recorded in `docs/OPS-01-SHIP-GATE.md`.
**Fix:** A short RTL test asserting both links render with the expected `href`/`rel`
and that clicking each fires `posthog.capture("cross_promo_click", {...})` with the
right `destination` would catch a future regression (e.g., someone reordering
`CROSS_PROMO_LINKS` or forgetting to wire the icon map for a new destination) at
build time instead of relying on a live-traffic check.

### IN-03: `sanitizeEmbedText` truncation can split a UTF-16 surrogate pair

**File:** `lib/discord-announce.ts:60-65`
**Issue:** `collapsed.slice(0, max)` truncates by UTF-16 code unit. A report title or
zone name containing a multi-code-unit character (e.g. many emoji) whose boundary
falls exactly at `max` could be cut mid-character, leaving a stray unpaired surrogate
in the embed text. Very low probability and low impact (a single rendering glitch, not
a crash — Discord's own renderer will simply drop or replace the orphaned code unit),
but worth noting since the function is explicitly documented as pure/defensive.
**Fix:** If this is ever observed in practice, truncate on code points instead:
`Array.from(collapsed).slice(0, max).join("")`.

---

_Reviewed: 2026-09-26T22:26:28Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
