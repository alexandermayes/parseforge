---
status: testing
phase: 05-community-cross-promotion
source: [05-01-SUMMARY.md, 05-02-SUMMARY.md, 05-03-SUMMARY.md, 05-04-SUMMARY.md, 05-05..05-10-SUMMARY.md, 05-VERIFICATION.md]
started: 2026-09-26T21:45:23Z
updated: 2026-09-28T20:39:26Z
---

## Current Test

number: 18
name: PostHog + Search Console figures for the 05-08 deploy window
expected: |
  Real PostHog counts for [2026-09-28T05:16:39Z, 06:16:39Z] and a GSC read for / and /analyze/ZjKgNYxVcAqR8pGJ
awaiting: user response

Note (2026-09-28 re-verification): test 16's G-05-16 issue was addressed by gap-closure plans 05-05..05-10
(#welcome landing, pinned welcome/rules/feedback copy, crawler-filtered auto-posts, role picker) — re-verified
live in 05-VERIFICATION.md; tests 18-20 are the remaining human-only checks.

## Tests

### 1. Site-wide footer — layout, themes, focus
expected: On https://parseforge.gg — check the homepage, one guide (e.g. /guides/improve-dps-wow-classic) and one report (e.g. /analyze/CyhwP713Dqf8RWvZ) — a footer sits below the content with a thin top border and two small gold links, centered: "Join the Discord" (with icon) and "Also by us — LootList+". Both are readable in light AND dark theme. At phone width (~384px and 320px) the links wrap cleanly with no horizontal scroll. Tabbing onto each link shows a visible focus ring. Clicking opens the destination in a new tab (Discord invite / lootlistplus.com with ?utm_source=parseforge&utm_medium=footer&utm_campaign=cross_promo).
result: pass
coverage_id: 05-02/D2

### 2. Homepage's two Discord links read as different destinations
expected: On the homepage, the hero credit now reads "Built with ♥ by Big Yikes, the developer's own WoW community." — "Big Yikes" still links to discord.gg/bigyikes. The footer's "Join the Discord" goes to the ParseForge server. Reading the page as a stranger, it's clear these are two different communities, not a duplicate/confusing link. (If you'd rather drop the Big Yikes link entirely, say so — that's your call.)
result: pass
coverage_id: 05-02/D3

### 3. Preview tracer embed rendered in #announcements
expected: In the ParseForge Discord #announcements channel there is exactly ONE auto-posted card for report ZjKgNYxVcAqR8pGJ (from the 05-01 preview test). The card shows: the report title as the small header line, the boss name as the clickable title (links to parseforge.gg/analyze/ZjKgNYxVcAqR8pGJ?fight=23…), a large awards-card image that actually loads (not a broken-image placeholder), and a footer line "<zone> · Kill".
result: pass
coverage_id: 05-01/D2

### 4. Production auto-post embed rendered in #announcements
expected: #announcements also has exactly ONE card for report CyhwP713Dqf8RWvZ (the 05-04 production test): header = report title, title = "C'Thun" linking to parseforge.gg/analyze/CyhwP713Dqf8RWvZ?fight=70…, awards-card image loads, footer "Temple of Ahn'Qiraj · Kill". Clicking the title opens the awards view for that fight. No duplicate card from the repeat fetch.
result: pass
coverage_id: 05-04/D4

### 5. LootList+ footer links back with attribution
expected: On https://www.lootlistplus.com (e.g. /pricing), the footer's existing "Parses by parseforge.gg" link is still there and still reads the same. Hovering/clicking goes to https://parseforge.gg/?utm_source=lootlistplus&utm_medium=footer&utm_campaign=cross_promo in a new tab. There is only one parseforge.gg link in that footer.
result: pass
coverage_id: 05-03/D1

### 6. Discord seed kit content review
expected: docs/DISCORD-SEED.md reads in your voice and is something you'd actually post: channel topics for #announcements/#feedback, a pinned welcome message, invite-sharing copy, a 3-report backfill table (C'Thun / Magtheridon / Archimonde), and a "what this deliberately does not include" section. You're happy showing those three reports to a stranger. Note: CyhwP713Dqf8RWvZ (C'Thun) was already auto-posted by the 05-04 production test, so only the other two still need opening to backfill.
result: pass
coverage_id: 05-03/D2

### 7. PostHog live-traffic counts for the post-deploy window
expected: In PostHog project 337485, with an explicit time range 2026-09-25T22:47:22Z → 23:47:22Z: $pageview count ≥ 20, distinct non-consent-region $geoip_country_code ≥ 2, and a cross_promo_click count recorded (any value, including 0). Reply with the three numbers, or "skip" to leave it as the open no-data row.
result: pass
note: "Passed by the developer without the three figures in the reply; docs/OPS-01-SHIP-GATE.md Part 7 row 3 stays no-data until the counts are appended."
coverage_id: 05-04/D6

### 8. Search Console per-route inspection
expected: In Google Search Console, URL Inspection on / , one guide (e.g. /guides/improve-dps-wow-classic) and /analyze/ZjKgNYxVcAqR8pGJ shows no new errors since the 2026-09-25 deploy: indexing status unchanged from before, Google-selected canonical matches the param-free URL, no new "Excluded by noindex" or coverage errors. Reply "skip" to leave it as the open no-data row.
result: pass
coverage_id: 05-04/D7

### 9. Dedicated Discord server set up and documented
expected: A dedicated ParseForge Discord server exists with exactly #announcements and #feedback, moderated by Alexander alone, and docs/DISCORD.md records its permanent invite URL
result: pass
source: automated
coverage_id: 05-01/D1

### 10. Webhook secret never leaks
expected: The webhook URL and the DISCORD_ANNOUNCEMENTS_WEBHOOK_URL name never leak into source, app/, docs, or logs
result: pass
source: automated
coverage_id: 05-01/D3

### 11. Cross-promo link specs have one source of truth
expected: lib/cross-promo.ts is the single source of truth for both cross-promo link specs, the UTM convention, and the mirrored inbound URL the sister repo must use
result: pass
source: automated
coverage_id: 05-02/D1

### 12. Pre-deploy local gate recorded
expected: Pre-deploy local gate run in full (tsc, lint, test, theme-parity, token-audit, protected-elements) and recorded in Part 7 with real exit codes
result: pass
source: automated
coverage_id: 05-04/D1

### 13. ParseForge production deploy live
expected: ParseForge production deploy live-verified (footer + both Discord links present in served HTML)
result: pass
source: automated
coverage_id: 05-04/D2

### 14. LootList+ production deploy live
expected: LootList+ production deploy merged via PR #272, live-verified on /pricing (utm_source=lootlistplus present)
result: pass
source: automated
coverage_id: 05-04/D3

### 15. SEO invariants unchanged in production
expected: SEO invariants gate mode against production: zero canonical/robots/structured-data regressions from the phase's footer changes
result: pass
source: automated
coverage_id: 05-04/D5

### 16. Discord seeding done — room reads as an active community (D-10)
expected: In the ParseForge Discord: the welcome message from docs/DISCORD-SEED.md is posted and pinned, #announcements and #feedback have their channel topics set, and the two remaining backfill reports have been opened once so their cards auto-posted (Magtheridon: https://parseforge.gg/analyze/yGR3dVTwr71Hc68D?fight=18&view=awards&ref=discord, Archimonde: https://parseforge.gg/analyze/n6zb8WYBcf1LGKNa?fight=103&view=awards&ref=discord). A first-time visitor arriving from the footer's "Join the Discord" link would see a real, active room — not two cards and two empty channel names.
result: issue
reported: "It's not pinned."
severity: minor
source: 05-VERIFICATION.md

### 17. PostHog counted traffic for the post-deploy window (figures)
expected: In PostHog project 337485, explicit range 2026-09-25T22:47:22Z → 23:47:22Z: $pageview count ≥ 20, distinct non-consent-region $geoip_country_code ≥ 2, and a cross_promo_click count (any value, including 0). Reply with the three numbers so they can be recorded in docs/OPS-01-SHIP-GATE.md Part 7 row 3 (currently no-data).
result: pass
note: "Passed by the developer without the three figures in the reply (same as test 7); docs/OPS-01-SHIP-GATE.md Part 7 row 3 still reads no-data until the counts are appended."
source: 05-VERIFICATION.md

### 18. PostHog + Search Console figures for the 05-08 deploy window
expected: In PostHog project 337485, the fixed window [2026-09-28T05:16:39Z, 2026-09-28T06:16:39Z] yields real $pageview, non-consent-region $geoip_country_code and cross_promo_click counts replacing the "no-data" rows in docs/OPS-01-SHIP-GATE.md's G-05-16 addendum; Search Console shows crawl/index status for / and /analyze/ZjKgNYxVcAqR8pGJ.
result: [pending]

### 19. Role picker works for a real member (phone, second account)
expected: In #welcome, tap Mage → private "Added Mage." and the role appears on the profile; tap again → "Removed Mage."; Healer toggles independently; /raid is gone or answers privately that it is retired, pointing to parseforge.gg.
result: superseded — not run independently. At the plan 05.1-09 Task 2 go-ahead checkpoint
(2026-10-02T21:29:40Z), offered the choice to run this test first against today's HTTP-route
picker or let plan 05.1-09's own Task 3 step-c tap test (a real member's tap on the new gateway
path, taken right after the Interactions Endpoint URL is cleared) stand in its place, the
developer's verbatim answer was "cut over" — choosing the latter. See
docs/OPS-01-SHIP-GATE.md Part 8 `#### Deploy record — deploy 3` for the full context presented and
`#### Post-deploy evidence — deploy 3` for the step-c tap outcome once Task 3 runs.

### 20. #announcements crawler backlog purged (D-11(b), before 2026-10-09T21:48Z UTC)
expected: `node scripts/discord-bot.mjs purge-announcements --keep-after 2026-09-28T05:16:39Z --execute --expect-delete 5302` (re-check the dry-run count first) leaves only the four known cards (ZjKgNYxVcAqR8pGJ, CyhwP713Dqf8RWvZ, yGR3dVTwr71Hc68D, n6zb8WYBcf1LGKNa) plus everything posted after the deploy; WINDOWS #26/#28/#29 can then close.
result: [pending]

## Summary

total: 20
passed: 16
issues: 1
pending: 3
skipped: 0
blocked: 0

## Gaps

- gap_id: G-05-16
  truth: "The docs/DISCORD-SEED.md welcome message is posted AND pinned in the ParseForge Discord, channel topics set, remaining backfill cards posted — a first-time visitor sees an active room"
  status: failed
  reason: "User reported: It's not pinned."
  user_followup: "I think we should probably do a refresh of the Discord in general and make sure it's setup nicely for new folks."
  scope_note: "Fix scope widened by the developer from pinning the welcome message to a general new-member refresh of the ParseForge Discord. Discord setup is manual — the app holds only a write-only webhook (COVERAGE.md opts out of every management capability)."
  severity: minor
  test: 16
  root_cause: "(A) Ownership gap: D-10 seeding (post + pin welcome, channel topics, backfill) was moved outside every executable plan (05-04-PLAN:58) and the 05-VALIDATION.md:71 manual gate ('seeding live before the footer goes live') was dropped, so it was only ever recorded as prose ('seeding-pending') while COMM-01 was marked Complete. (B) Spec gap: even fully executed, the seed kit does not produce a good first visit — the invite lands in #feedback (05-01-PLAN) which gets no opener (promised in 05-03 must-haves, never drafted), the welcome is pinned in the auto-post-flooded #announcements, DISCORD.md:13 says no human posts there, and nothing defines rules, Community mode/Welcome Screen/Server Guide, permissions, branding or invite landing; D-03 (exactly two channels) blocks Discord's own onboarding features."
  artifacts:
    - path: "docs/DISCORD-SEED.md"
      issue: "Scope too narrow: welcome aimed at #announcements, no #feedback opener, no rules/onboarding/permissions/branding/invite-settings items, backfill step lacks a 'check #announcements first' step"
    - path: "docs/DISCORD.md"
      issue: "No invite landing channel or channel permissions recorded; line 13 'no human posts in #announcements' contradicts pinning the welcome there"
    - path: ".planning/phases/05-community-cross-promotion/05-CONTEXT.md"
      issue: "D-03 (exactly two channels) conflicts with Discord Community/Onboarding requirements; D-10 leaves seeding ownerless"
    - path: ".planning/phases/05-community-cross-promotion/05-04-PLAN.md"
      issue: "Line 58 moved seeding outside any executable plan; 05-VALIDATION.md:71 manual gate dropped"
    - path: "lib/report-meta.ts + app/components/FeaturedReports.tsx"
      issue: "Adjacent, outside G-05-16: getReportMeta queues after(maybeAnnounceReport) on every call, and the ISR homepage calls it for up to 7 featured reports each hourly revalidation — so homepage renders can auto-post featured reports (including ones the seed kit excluded) once each"
  missing:
    - "Decide what 'set up nicely for new folks' means: landing channel, whether to revise D-03, whether to enable Community mode (Rules Screening / Welcome Screen / Server Guide)"
    - "Rewrite docs/DISCORD-SEED.md into a complete new-member setup checklist + copy with a done column (channels/topics, permissions, welcome placement + pin, #feedback opener, rules text, Community settings, icon/banner/description, invite settings, check-#announcements-first backfill)"
    - "Fix the docs/DISCORD.md contradiction and record the invite's landing channel"
    - "Add a human-action checkpoint with a verifiable resume signal (plus WINDOWS/todo row) so the Discord-UI work cannot lapse again"
    - "Dated addenda to OPS-01 Part 7 and COMM-01 once closed"
    - "Decide whether homepage/ISR renders may auto-post to Discord at all"
  debug_session: ".planning/debug/discord-onboarding-not-ready.md"
  decisions:  # developer answers, 2026-09-27, before gap-closure planning
    server_shape: "Add a #welcome channel — invite lands in a read-only #welcome holding the welcome message + short rules; #announcements stays auto-posts only (read-only for @everyone); #feedback stays open. Revises D-03 from exactly two channels to three. No Community mode."
    homepage_autopost: "Fix in this gap closure — only a real /analyze/{code} render may trigger a Discord announcement; homepage/ISR rebuilds must never post. Code change + tests; production deploy still needs explicit developer confirmation."
    discord_ui_owner: "Developer does the Discord-UI steps from a complete checklist with exact copy; the plan pauses on a human-action checkpoint with a verifiable resume signal."
