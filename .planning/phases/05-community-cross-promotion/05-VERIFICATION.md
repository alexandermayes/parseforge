---
phase: 05-community-cross-promotion
verified: 2026-09-26T23:15:00Z
status: human_needed
score: 8/10 must-haves verified
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "Confirm Discord seeding is actually done (D-10) — welcome message pinned in #announcements/#feedback, and the remaining two backfill reports (Magtheridon, Archimonde per docs/DISCORD-SEED.md) actually opened/posted"
    expected: "A first-time visitor who clicks the site-wide footer's Discord link lands in a room that reads as a real, active community — not two auto-posted cards and two channel names with nothing else"
    why_human: "Only a person looking at the live Discord channels can judge this; the phase's own sign-off (docs/OPS-01-SHIP-GATE.md Part 7) explicitly records this as 'infrastructure-met, seeding-pending' and 'not yet confirmed done' — not something code or grep can confirm"
  - test: "Query PostHog project 337485 for the fixed window [2026-09-25T22:47:22Z, 2026-09-25T23:47:22Z] and report the three UAT-7 figures: $pageview count, distinct non-consent-region $geoip_country_code count, and cross_promo_click count"
    expected: "$pageview ≥ 20, distinct country codes ≥ 2, a cross_promo_click count (any value, including 0) — actual counted events, not an event-definition check"
    why_human: "UAT test 7 was marked pass by the developer without supplying these figures (UAT's own recorded note); docs/OPS-01-SHIP-GATE.md Part 7 row 3 still reads 'no-data, pending re-check' as of this verification — the roadmap's own wording ('with UTM attribution showing the traffic in PostHog on both sides') is not yet backed by a counted number on either side"
---

# Phase 5: Community & Cross-Promotion Verification Report

**Phase Goal:** Feedback and new reports flow into a real ParseForge community instead of the owner's personal DMs
**Verified:** 2026-09-26T23:15:00Z
**Status:** human_needed
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | A dedicated ParseForge Discord server exists with real `#announcements`/`#feedback` channels (not a channel inside the existing LootList+/Big Yikes server) | ✓ VERIFIED | `docs/DISCORD.md` records dedicated server, exactly two channels, sole-admin moderation, permanent invite `https://discord.gg/rYQB5ftUh9`; `lib/cross-promo.ts:28` pins the same URL; UAT test 9 (source: automated) pass; UAT test 3/4 human-confirmed real embeds exist inside `#announcements` |
| 2 | The Discord shows visible activity, not an empty room (seeding, D-10) | ⚠️ Open — routed to human verification | Only two real auto-posted cards confirmed present (UAT 3/4); the phase's own sign-off (`docs/OPS-01-SHIP-GATE.md` Part 7 Sign-off) explicitly records COMM-01 as "infrastructure-met, seeding-pending" and the developer's own hand-posting of the welcome message + remaining backfill "has not been confirmed as done" |
| 3 | New feedback arrives in a Discord feedback channel rather than the owner's personal Discord | ✓ VERIFIED | `#feedback` channel exists and is the documented feedback mechanism (`docs/DISCORD.md`: "the invite link below *is* the feedback mechanism this phase"); `grep` of `app/` for personal-DM/social contact funnels found none; footer's Discord link (`app/components/Footer.tsx`) is site-wide, replacing the prior personal-DM path |
| 4 | A visitor on LootList+ can reach ParseForge and vice versa via real footer links carrying UTM attribution | ✓ VERIFIED | Live production check (this verification, independent of SUMMARY): `curl https://parseforge.gg/` → `utm_source=parseforge` + both `discord.gg/bigyikes` and `discord.gg/rYQB5ftUh9` present; `curl https://www.lootlistplus.com/pricing` → `parseforge.gg/?utm_source=lootlistplus&utm_medium=footer&utm_campaign=cross_promo` present. Both are real `<a href>` elements (`app/components/Footer.tsx:31`, sister repo `LandingFooter.tsx` confirmed on `origin/main` via `git show`) |
| 5 | UTM-attributed cross-promo traffic is showing in PostHog on both sides | ⚠️ Open — routed to human verification | Click instrumentation is wired (`cross_promo_click` capture in `Footer.tsx`), but no counted PostHog evidence exists yet — `docs/OPS-01-SHIP-GATE.md` Part 7 records this row as explicit "no-data, pending re-check"; UAT test 7 was marked pass without the three requested figures (UAT's own note) |
| 6 | New public reports auto-post to Discord and the post unfurls with the Phase 3 awards/roast card, exactly once per report | ✓ VERIFIED | `lib/discord-announce.ts` (`buildAnnouncementEmbed`, `pickFeaturedFight`, `maybeAnnounceReport`) wired via `after()` in `lib/report-meta.ts:75`; `markAnnouncedOnce` (`lib/kv-cache.ts:156`) is a Redis `SET NX` permanent claim; proven end-to-end twice — once on a Vercel preview (`ZjKgNYxVcAqR8pGJ`, 3 renders, 1 post) and once in production (`CyhwP713Dqf8RWvZ`, 2 renders, 1 post) via Vercel runtime logs; UAT tests 3 and 4 have a human confirming the embed actually rendered (boss title, real awards-card image, correct footer) rather than a broken-image placeholder |
| 7 | Cross-promo links and Discord entry points are instrumented in PostHog | ✓ VERIFIED | `app/components/Footer.tsx:36-42` fires `posthog.capture("cross_promo_click", { destination, route, consent_gate_path })` on both links; `docs/OPS-01-SHIP-GATE.md` pre-deploy grep confirms exactly one call site per repo |
| 8 | Cross-promo links are real, crawlable `<a>` elements that don't break the sitemap or leak PageRank badly (OPS-01 gate) | ✓ VERIFIED | `Footer.tsx` renders real `href`/`rel` anchors (not buttons/router pushes); Discord link carries `nofollow` (external, non-content destination), LootList+ link is deliberately followed (first-party sibling); `npm run seo-invariants` gate-mode exit 0 pre- and post-deploy (zero canonical/robots/structured-data regressions); `curl -o /dev/null -w '%{http_code}' https://parseforge.gg/sitemap.xml` → `200` (independently re-checked, this verification) |
| 9 | The webhook URL and its env var name never leak into source, app/, docs, or logs | ✓ VERIFIED | `git grep -I 'discord.com/api/webhooks/'` matches only planning docs/test fixtures; `grep -r DISCORD_ANNOUNCEMENTS_WEBHOOK_URL app/` no match; `docs/DISCORD.md` explicitly states the value is never recorded there; code review found no hardcoded secrets |
| 10 | The LootList+ half of the cross-promo was committed only in the sister repo's own history, never from the ParseForge working tree | ✓ VERIFIED | `git status` in this repo shows no LootList+ path staged/tracked; sister repo's `origin/main` (`git show origin/main:app/components/landing/LandingFooter.tsx`, re-checked independently this verification) contains the UTM + capture fix, matching what's live on `lootlistplus.com/pricing` |

**Score:** 8/10 truths verified (2 routed to human verification — external evidence, not code defects)

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `docs/DISCORD.md` | Server facts, invite URL, webhook policy | ✓ VERIFIED | Contains `https://discord.gg/rYQB5ftUh9`, channel list, moderation, tracer evidence; no webhook value present |
| `lib/discord-announce.ts` | `discordAnnounceEnabled`, `pickFeaturedFight`, `sanitizeEmbedText`, `buildAnnouncementEmbed`, `maybeAnnounceReport` | ✓ VERIFIED | All five exports present and match plan spec; wrapped in try/catch, never throws |
| `lib/discord-announce.test.ts` | Dedup/fight-selection/sanitization/never-throws coverage | ✓ VERIFIED | Part of 54 passing tests (`vitest run` re-executed this verification) |
| `lib/cross-promo.ts` | Single source of truth for both link specs, UTM convention, mirrored inbound URL | ✓ VERIFIED | `CROSS_PROMO_LINKS`, `PARSEFORGE_DISCORD_INVITE_URL`, `LOOTLISTPLUS_CROSS_PROMO_URL`, `PARSEFORGE_INBOUND_URL_FOR_LOOTLISTPLUS`, `buildCrossPromoUrl` all present and exported |
| `app/components/Footer.tsx` | Site-wide footer, both links, PostHog click capture | ✓ VERIFIED | Maps `CROSS_PROMO_LINKS`, holds no hardcoded href/UTM, real anchors, `rel` per destination |
| `app/layout.tsx` | `<Footer />` mounted inside `PostHogProvider` | ✓ VERIFIED | `grep -n "Footer" app/layout.tsx` shows import + single `<Footer />` mount |
| `docs/DISCORD-SEED.md` | Welcome message, channel topics, backfill list | ✓ VERIFIED (content); seeding-execution unconfirmed | File exists with required sections (UAT test 6); whether it was actually posted is the open human item above |
| `docs/OPS-01-SHIP-GATE.md` Part 7 | Pre-deploy gate, deploy record, post-deploy evidence | ✓ VERIFIED (present, honest) | Section exists with real exit codes; explicitly records PostHog/GSC as no-data rather than a false pass — but has not been updated since the 2026-09-26 UAT to reflect UAT tests 7/8's later "pass" (see Gaps Summary) |
| LootList+ `LandingFooter.tsx` | UTM + capture on the existing anchor | ✓ VERIFIED | Confirmed on `origin/main` (git show) and live on production `/pricing`; local working tree at the sister-repo path is stale (REVIEW WR-05, not a production defect) |

### Key Link Verification

| From | To | Via | Status | Details |
|------|-----|-----|--------|---------|
| `app/layout.tsx` | `app/components/Footer.tsx` | `<Footer />` mount | ✓ WIRED | Confirmed in source and in production HTML |
| `app/components/Footer.tsx` | `lib/cross-promo.ts` | `CROSS_PROMO_LINKS.map(...)` | ✓ WIRED | Confirmed in source |
| `lib/report-meta.ts` | `lib/discord-announce.ts` | `after(() => maybeAnnounceReport(code, report))` | ✓ WIRED | Confirmed in source (line 75); confirmed at runtime via preview and production Vercel logs |
| `lib/discord-announce.ts` | `lib/kv-cache.ts` | `markAnnouncedOnce(code)` claim-before-send | ✓ WIRED | Confirmed in source; dedup held across 3 preview renders and 2 production renders |
| LootList+ `LandingFooter.tsx` | `lib/cross-promo.ts` (ParseForge) | mirrored `PARSEFORGE_INBOUND_URL_FOR_LOOTLISTPLUS` string | ✓ WIRED | Byte-for-byte match confirmed independently via live curl of both sides |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Production footer + Discord links present in served HTML | `curl -s https://parseforge.gg/ \| grep -o 'utm_source=parseforge\|discord\.gg/...'` | `utm_source=parseforge`, `discord.gg/bigyikes`, `discord.gg/rYQB5ftUh9` all present | ✓ PASS |
| LootList+ production footer links back with attribution | `curl -s https://www.lootlistplus.com/pricing \| grep -o 'parseforge\.gg...'` | `utm_source=lootlistplus&utm_medium=footer&utm_campaign=cross_promo` present | ✓ PASS |
| Sitemap not broken by footer change | `curl -o /dev/null -w '%{http_code}' https://parseforge.gg/sitemap.xml` | `200` | ✓ PASS |
| Sister repo `origin/main` carries the merged fix (independent of local stale checkout) | `git show origin/main:app/components/landing/LandingFooter.tsx \| grep parseforge` | UTM string + `posthog.capture` present | ✓ PASS |
| Phase test suite passes | `npx vitest run lib/discord-announce.test.ts lib/cross-promo.test.ts lib/share-links.test.ts` | 3 files / 54 tests passed | ✓ PASS |
| Typecheck clean | `npx tsc --noEmit` | exit 0, no output | ✓ PASS |
| No debt markers in phase files | `grep -nE "TBD\|FIXME\|XXX\|TODO\|HACK\|PLACEHOLDER"` across all phase-modified files | none (one benign textual match in a doc, "broken-image placeholder", describing what the embed must NOT look like) | ✓ PASS |

### Requirements Coverage

| Requirement | Source Plan(s) | Description | Status | Evidence |
|-------------|-----------------|--------------|--------|----------|
| COMM-01 | 05-01, 05-02, 05-03, 05-04 | Dedicated ParseForge Discord exists, seeded 1–2 weeks, then promoted site-wide | ⚠️ Infrastructure met, seeding open | Server/channels/footer link/auto-post all live; seed-kit content written but not confirmed posted (human item #1 above). REQUIREMENTS.md marks this "Complete" — this verification finds that rounding-up premature on the seeding clause specifically, though the phase's own ship-gate doc already flags the same gap honestly ("infrastructure-met, seeding-pending") rather than hiding it |
| COMM-02 | 05-02, 05-03, 05-04 | Two-way cross-promotion live, UTM on both sites | ✓ SATISFIED (link mechanism); PostHog traffic count still open | Both directions confirmed live in production HTML (independent re-check, this verification); PostHog counted-traffic clause open per human item #2 |
| SHARE-04 | 05-01, 05-04 | New public reports auto-post to Discord via webhook | ✓ SATISFIED | Proven on preview and production, dedup holds, embed renders correctly per human-confirmed UAT |

**Orphaned requirements check:** `grep -E "Phase 5" .planning/REQUIREMENTS.md` surfaces only COMM-01, COMM-02, SHARE-04 — all three are declared in plan frontmatter (`05-01-PLAN.md`, `05-02-PLAN.md`, `05-03-PLAN.md`, `05-04-PLAN.md`). No orphaned requirement found.

### Anti-Patterns Found

None blocking. Code review (`05-REVIEW.md`, 2026-09-26) found 0 critical, 5 warnings, 3 info — all advisory, none contradicting a must-have truth:

| File | Concern | Severity | Impact |
|------|---------|----------|--------|
| `lib/report-meta.ts` / `lib/discord-announce.ts` | No content moderation or per-hour volume cap on auto-post (WR-01) — explicitly accepted trade-off (D-05) | ⚠️ Warning (advisory, pre-accepted) | Real brand-abuse surface now live in production; does not block the phase goal, worth a follow-up |
| `lib/discord-announce.ts:174-189` | `status` field logs a number on success, a string on failure (WR-02) | ℹ️ Info | Downstream log queries on `status` are unreliable |
| `lib/discord-announce.ts:150-172` / `lib/kv-cache.ts` | Dedup claim burned before POST succeeds — a transient failure permanently loses that report's one announcement (WR-03) | ⚠️ Warning (advisory) | Silent, unrecoverable miss with no alerting |
| `lib/discord-announce.ts:91-110` | `embed.title` (fight.name) not routed through `sanitizeEmbedText`, unlike `author.name`/`footer.text` (WR-04) | ⚠️ Warning (advisory, low current risk) | Currently safe because `fight.name` only ever comes from WCL's own boss-name dataset (`pickFeaturedFight` filters to `encounterID > 0`) |
| Sister repo `LandingFooter.tsx` (local working tree) | Stale local checkout on unrelated branch (WR-05) | ⚠️ Warning (workspace hygiene, not production) | Confirmed via `git show origin/main:...` this verification — production and `origin/main` are correct; only the local sister-repo checkout is behind |
| `app/components/Footer.tsx` | External links give no "opens in a new tab" accessibility cue (IN-01); no colocated component test (IN-02) | ℹ️ Info | Minor a11y/testing gaps, not phase-blocking |
| `lib/discord-announce.ts:60-65` | `sanitizeEmbedText` truncates by UTF-16 code unit, could split a surrogate pair (IN-03) | ℹ️ Info | Very low probability, low impact |

### Human Verification Required

### 1. Discord seeding actually completed

**Test:** Look at the live `#announcements` and `#feedback` channels. Confirm the welcome message from `docs/DISCORD-SEED.md` is posted/pinned, and the remaining two backfill reports (Magtheridon, Archimonde) have been opened so their auto-post cards exist alongside the already-posted C'Thun card.
**Expected:** A first-time visitor sees a room with a pinned welcome message, a populated `#feedback` opener, and at least the three backfill cards in `#announcements` — reading as a real, started community rather than two isolated auto-posted cards.
**Why human:** Only a person looking at the actual Discord channels can confirm this; the phase's own sign-off already records it as not yet confirmed done (D-10, developer's own hand-posting task).

### 2. PostHog counted traffic for the post-deploy window

**Test:** In PostHog project 337485, query the fixed window `[2026-09-25T22:47:22Z, 2026-09-25T23:47:22Z]` for `$pageview` count, distinct non-consent-region `$geoip_country_code` count, and `cross_promo_click` count.
**Expected:** `$pageview` ≥ 20, distinct country codes ≥ 2, and a `cross_promo_click` count (any value including 0) — actual numbers recorded in `docs/OPS-01-SHIP-GATE.md` Part 7 row 3, replacing the current "no-data" entry.
**Why human:** No PostHog tool access in this verification session; UAT test 7 itself was marked pass without supplying these figures, and the ship-gate document still reads no-data as of this check — this is the roadmap's own "showing the traffic in PostHog" clause, not yet backed by a counted number.

## Gaps Summary

No artifact is missing, stubbed, or unwired, and no key link is broken — the mechanism this phase built (Discord server + webhook auto-post, site-wide footer cross-promo, sister-repo mirror) is real, live in production on both parseforge.gg and lootlistplus.com (independently re-verified via direct curl in this session, not taken from SUMMARY claims), and covered by 54 passing unit tests plus two independent end-to-end production proofs (preview + live) of the auto-post/dedup behavior.

What remains open is evidence, not code: (1) whether the Discord room has actually been seeded per D-10 so a first visitor doesn't find it thin, and (2) counted PostHog traffic figures for the cross-promo/Discord clauses of the roadmap's own wording. Both are already honestly flagged as open in the phase's own `docs/OPS-01-SHIP-GATE.md` Sign-off rather than hidden, and neither reflects a coding defect — they route to human verification rather than to a gap requiring a new plan. `docs/OPS-01-SHIP-GATE.md` itself is one day stale relative to today's UAT (it has not been updated to reflect UAT test 7/8's "pass," even though UAT test 7's own note says the required PostHog figures still weren't supplied) — worth a follow-up edit to that doc for consistency, but not a blocker.

REQUIREMENTS.md marks COMM-01 "Complete" — this verification finds the auto-post/infrastructure/footer half fully met, but the "seeded activity for 1–2 weeks" clause of COMM-01's own definition not yet confirmed, matching what the phase's own Part 7 Sign-off already says in its own words ("infrastructure-met, seeding-pending"). This is a documentation/tracking nuance, not a newly-discovered gap.

---

_Verified: 2026-09-26T23:15:00Z_
_Verifier: Claude (gsd-verifier)_
