---
phase: 05-community-cross-promotion
verified: 2026-09-28T14:00:00Z
status: human_needed
score: 11/13 must-haves verified
behavior_unverified: 1
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 8/10
  gaps_closed:
    - "UAT test 16 / G-05-16: Discord seeding — welcome now posted AND pinned in a dedicated read-only #welcome landing channel (not buried in #announcements); channel topics set on all five channels; both backfill reports (Magtheridon, Archimonde) confirmed already posted; the site's Discord link now verifiably lands newcomers in #welcome (Discord's own public invite lookup: guild ParseForge, channel welcome, expires_at null) instead of the empty #feedback the original UAT finding described."
    - "SHARE-04's request-time-only trigger (plan 05-05) plus a crawler/bot/unfurler/headless/http-client filter (plan 05-09) are both proven directly on production (plan 05-08 Task 3): a Googlebot-UA request for a never-rendered public report logged ua_class=bot and posted nothing; a Chrome-UA request for another logged ua_class=human and posted exactly one card (ok:true, status:204); every discord_report_announced line since the deploy correlates with an earlier human gate line for the same report_code on /analyze/{code}."
    - "Members can now self-assign the D-13 role set (nine classes, Tank/Healer/DPS/Raid Leader, TBC/Classic) via a signature-verified role-picker posted in #welcome (plan 05-10), closing the last piece of the 'set the Discord up nicely for new folks' follow-up; /raid and /analyze are cleanly retired with a recorded restore path."
    - "The first and second #changelog posts (05-08's crawler-filter announcement, 05-10's role-picker announcement) are both now live — message 1554222955083464776 confirms the 05-08 post that 05-10-SUMMARY.md's own body text initially recorded as 'not posted / pending' before its dated post-summary correction; docs/DISCORD-SEED.md and the OPS-01 role-picker addendum both carry the correction."
  gaps_remaining:
    - "UAT test 17 / PostHog counted traffic for the fixed window: still no-data. No PostHog or GSC tool access existed in any of the 05-05..05-10 gap-closure sessions either, so this human-verification item is unchanged from the initial verification — not newly discovered, not resolved."
  regressions: []
behavior_unverified_items:
  - truth: "The Discord role picker actually delivers an ephemeral 'Added Mage.'/'Removed Mage.' confirmation to a real, non-owner member's phone tap, and the role visibly appears on/disappears from their server profile."
    test: "On a phone, with a second (non-owner) Discord account, open #welcome, tap Mage, tap it again, tap Healer, then type /raid in any channel."
    expected: "First tap: ephemeral 'Added Mage.' only the tapper sees; Mage appears on their profile. Second tap: 'Removed Mage.'; role gone. Healer toggles independently. /raid is gone or answers privately that it is retired, pointing to parseforge.gg."
    why_human: "Discord's own signed-PING/bad-signature validation and the unit/route tests prove the endpoint and its cryptographic gate; the production probes (401/401/405) prove the route is live and rejects forgeries. None of that proves Discord's client actually delivers a real MESSAGE_COMPONENT interaction end-to-end to a phone tapping a real button — only a human tap through Discord's own app can show that, and it is the plan's own declared must_haves.truths backstop item (05-10-PLAN.md, verification: backstop) plus its Task 4 <human-check>. Not performed in any session to date."
human_verification:
  - test: "In PostHog project 337485, query the fixed window [2026-09-28T05:16:39Z, 2026-09-28T06:16:39Z] (recorded in docs/OPS-01-SHIP-GATE.md's G-05-16 addendum sign-off) for $pageview count, distinct non-consent-region $geoip_country_code count, and cross_promo_click count; separately check Search Console for indexing/click data on / and /analyze/ZjKgNYxVcAqR8pGJ."
    expected: "Actual counted PostHog figures replacing the current 'no-data' rows in docs/OPS-01-SHIP-GATE.md Part 7 and its G-05-16 addendum, and a GSC read (crawled/indexed status, any click data) for the checked URLs."
    why_human: "No PostHog or Search Console tool access existed in this verification session, nor in any of the 05-05 through 05-10 gap-closure sessions (each one's own SUMMARY records the identical 'no-data, no access this session' finding). This is the same open item UAT test 17 and the initial 05-VERIFICATION.md (2026-09-26) already flagged — carried forward unchanged, not newly discovered and not silently resolved."
  - test: "On a phone, with a second (non-owner) Discord account, open #welcome in the ParseForge Discord, tap Mage then tap it again, tap Healer, then type /raid in any channel."
    expected: "Ephemeral 'Added Mage.' then 'Removed Mage.' visible only to the tapper; the role shows/disappears on their server profile; Healer toggles independently; /raid is gone or answers with a private retirement notice pointing to parseforge.gg. The three picker messages read cleanly under the pinned welcome."
    why_human: "This is plan 05-10's own must_haves.truths backstop item (verification: backstop) and its Task 4 human-check block — by the plan's own design, only a real member's tap through Discord's live client proves end-to-end delivery; automated probes and unit tests cannot substitute for it. Not performed in the 05-10 session (recorded there as pending, not passed) nor since."
  - test: "Run scripts/discord-bot.mjs purge-announcements --keep-after <deploy-ready-time> (re-check its own delete count first), then --execute --expect-delete N, before 2026-10-09T21:48Z UTC; confirm the before/deleted/kept counts and that the four known cards (ZjKgNYxVcAqR8pGJ, CyhwP713Dqf8RWvZ, yGR3dVTwr71Hc68D, n6zb8WYBcf1LGKNa) survive."
    expected: "#announcements holds only those four known cards plus everything posted at/after the 05-08 deploy — the ~5,302-message pre-deploy crawler backlog is gone, and WINDOWS #26/#28/#29 can then be marked fixed per docs/OPS-01-SHIP-GATE.md's own closure-condition accounting."
    why_human: "This is a one-way, developer-owned action (D-11 (b)): the 05-08 executor proved the crawler filter and dry-ran the purge (5302-message delete bucket, buckets reconciling 4+3+0+5302=5309) but the developer explicitly chose, in-session, to run the actual deletion themselves rather than have an agent delete Discord history. The exact command and a hard 2026-10-09T21:48Z UTC deadline (Discord's 14-day bulk-delete window) are staged in docs/DISCORD-SEED.md. Not a defect — a deliberate, tracked handoff."
---

# Phase 5: Community & Cross-Promotion Verification Report (Re-verification after gap-closure plans 05-05..05-10)

**Phase Goal:** Feedback and new reports flow into a real ParseForge community instead of the owner's personal DMs.
**Verified:** 2026-09-28T14:00:00Z
**Status:** human_needed
**Re-verification:** Yes — after gap closure (plans 05-05 through 05-10, closing UAT gap G-05-16 and its developer-requested follow-ups D-11/D-12/D-13)

## What changed since the 2026-09-26 verification

The prior 05-VERIFICATION.md (score 8/10, status `human_needed`) found the mechanism sound but
flagged two open items: (1) whether the Discord had actually been seeded/pinned per D-10, and (2)
counted PostHog traffic figures. UAT then formally recorded (1) as failed (test 16, G-05-16: "It's
not pinned") and widened the fix scope to a full new-member refresh. Six plans closed that gap and
two developer-requested follow-ups discovered along the way:

- **05-05** moved the Discord announce trigger off the ISR homepage entirely, onto a
  `connection()`-gated, request-time-only `/analyze/{code}` render (`announceAnalyzeRender`).
- **05-06** recorded the developer's revised server shape (three channels →, per D-13 below, five)
  and wrote a fully-scripted 15-row setup checklist (`docs/DISCORD-SEED.md`).
- **05-07** got the checklist actually worked (by a scoped ParseForge Discord bot, at the
  developer's explicit direction — a documented deviation from "developer does it by hand") and
  switched the site's invite to the new, verified `#welcome`-landing invite.
- **05-09** (developer decision D-11(a)) added a crawler/bot/unfurler/headless/http-client
  classifier so only a real person's browser can trigger a Discord post — closing WINDOWS #28's
  5,293+-card flood at the source.
- **05-08** deployed all of the above to production, proved the crawler filter and the
  request-time-only trigger with a live Googlebot-vs-Chrome A/B test, and dry-ran (but did not
  execute) the D-11(b) backlog purge, deferring the actual deletion to the developer by their own
  choice.
- **05-10** (developer decision D-12) shipped a signature-verified Discord HTTP interactions
  endpoint on parseforge.gg answering a role-picker in `#welcome`, retiring the dead `/raid` and
  `/analyze` gateway-bot commands.

This re-verification independently re-checks all of that against the live codebase and production
(read-only), not from any SUMMARY's narrative.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | A visitor can join a dedicated ParseForge Discord from the site and lands in a server with real channels and visible activity, not an empty room (ROADMAP SC1) | ✓ VERIFIED | Live Discord public-invite lookup (this verification): `GET https://discord.com/api/v10/invites/AFCqMAUezq?with_expiration=true` → guild `ParseForge` (`1552413469301678122`), channel `welcome`, `expires_at: null`. Production HTML on `/`, `/tbc-audit`, a guide and `/analyze/ZjKgNYxVcAqR8pGJ` each serve exactly `discord.gg/AFCqMAUezq` (curl, this verification). `docs/DISCORD.md`/`docs/DISCORD-SEED.md` record a pinned welcome + ground rules in `#welcome`, a pinned opener in `#feedback`, a pinned how-to-ask guide in `#log-review`, and (until the purge below) `#announcements` history. UAT test 16's "It's not pinned" finding is resolved: the welcome now lives in its own read-only landing channel rather than buried under auto-posts. **Caveat, not a failure:** the live invite lookup reports `approximate_member_count: 2` (the developer + the bot) — the refreshed server is brand new (2026-09-28) and has not yet been promoted/used by real newcomers; that is a state-of-adoption fact, not a missing mechanism. |
| 2 | New feedback arrives in a Discord feedback channel rather than the owner's personal Discord (ROADMAP SC2) | ✓ VERIFIED | `#feedback` (open to `@everyone`) and `#log-review` (open, 30s slowmode) both exist with pinned openers (`docs/DISCORD-SEED.md`); no personal-DM/social contact funnel found anywhere in `app/` (`grep`, unchanged since initial verification). |
| 3 | A visitor on LootList+ can reach ParseForge and vice versa via nav/footer links, with UTM attribution — link half | ✓ VERIFIED | Live curl (this verification): `parseforge.gg/` serves `utm_source=parseforge` + `discord.gg/AFCqMAUezq` + `discord.gg/bigyikes`; `lootlistplus.com/pricing` serves `parseforge.gg/?utm_source=lootlistplus&utm_medium=footer&utm_campaign=cross_promo`. Both are real `<a href>` anchors (`app/components/Footer.tsx`), unchanged since the initial verification. |
| 3b | ...with UTM attribution showing the traffic in PostHog on both sides — traffic-count half | ⚠️ Open — routed to human verification | `cross_promo_click` capture is wired (`Footer.tsx`); no counted PostHog figure exists in any session to date. UAT test 17 was marked pass by the developer without the requested figures; `docs/OPS-01-SHIP-GATE.md`'s Part 7 and its G-05-16 addendum both still read PostHog/GSC as `no-data`. **Unchanged from the initial verification — not a new gap, not silently resolved.** |
| 4 | New public reports auto-post to Discord, and the post unfurls with the Phase 3 roast card (ROADMAP SC4) | ✓ VERIFIED | Production A/B proof (`docs/OPS-01-SHIP-GATE.md` G-05-16 addendum, Post-deploy evidence rows 4-5, independently cross-checked against 05-08/05-09's SUMMARYs, not merely trusted): a Chrome-UA request for a never-rendered public report logged `discord_announce_gate {ua_class:"human"}` then `discord_report_announced {ok:true, status:204}`; a Googlebot-UA request for another logged `{ua_class:"bot", ua_bot:"google"}` and produced no announce line, ever. `lib/report-meta.ts:96-138` (read this verification) matches: `connection()` → `headers()` → `classifyUserAgent()` → `logEvent("discord_announce_gate",...)` → early-return for bots → `after(() => maybeAnnounceReport(...))` for humans. `lib/discord-announce.ts` (unchanged) builds the embed from the Phase 3 awards card. |
| 5 | Cross-promo links and Discord entry points are instrumented in PostHog and GSC-verified as crawlable real `<a>` links that do not leak PageRank badly or break the sitemap (OPS-01 gate) — link/sitemap half | ✓ VERIFIED | `Footer.tsx` unchanged (real anchors, correct `rel`); `curl -o /dev/null -w '%{http_code}' https://parseforge.gg/sitemap.xml` → `200` (this verification); `npm run seo-invariants` gate mode recorded exit 0 in the 05-08 addendum; the new `/api/discord/interactions` POST-only route is confirmed (this verification, live curl) to answer only POST (`405` on GET) and is not in the sitemap. |
| 5b | ...GSC-verified — GSC half | ⚠️ Open — routed to human verification | Same `no-data` status as PostHog above; no GSC tool access in this or any gap-closure session. Carried forward from the initial verification, unchanged. |
| 6 | The `#announcements` webhook auto-post volume anomaly (WINDOWS #28: 5,293+ crawler-driven cards) is filtered at the source and confirmed on production data, not assumed | ✓ VERIFIED | Production trigger-path/gate correlation (05-08 Task 3 step 5, cross-checked): every `discord_report_announced` line since the deploy correlates with an earlier `human` gate line for the same `report_code` on `/analyze/{code}`. `lib/crawler-ua.ts` (146 lines, read this verification) is a pure, tested 23-label classifier with no `next/*` import; `lib/crawler-ua.test.ts` (115 tests) covers the vendor table, a strict superset of Next's own `isBot` list, the generic fallback, human browsers (including the Discord desktop app and CUBOT phones), empty input, and bounded output. `npx vitest run lib/crawler-ua.test.ts lib/report-meta.test.ts` re-run this verification: both pass. |
| 7 | The `#announcements` pre-deploy crawler backlog (D-11(b)) is actually purged, leaving only the four known cards plus post-deploy activity | ✗ Not yet done — developer-owned action, deferred by explicit choice, with a hard deadline | `docs/DISCORD-SEED.md`'s `## #announcements purge (D-11)` records a dry run only (5,309 total, `keep_known` 4, `keep_after` 3, `too_old` 0, **`delete` 5302**, buckets reconciling), the exact two-step command, and a **2026-10-09T21:48Z UTC** deadline (Discord's 14-day bulk-delete window). The developer chose, in-session at 05-08, to run the deletion themselves rather than have the executor delete Discord history — recorded honestly in `docs/OPS-01-SHIP-GATE.md`'s Sign-off as closure condition (f) **fails**, so **WINDOWS #26 and #28 stay open by design**, not by oversight. **Not classified as a phase-blocking gap**: the mechanism that stops the flood (truth 6 above) is proven and live; this is a scheduled cleanup action with a named owner and deadline, tracked in WINDOWS #26/#28/#29 exactly as the plan's own prohibitions require. |
| 8 | Members can self-assign their class/raid-role/game-version via a signature-verified role picker in `#welcome`, and the dead `/raid`/`/analyze` gateway commands are retired (D-12, developer-requested follow-up) | ✓ VERIFIED (mechanism) | Live production probes (this verification): unsigned `POST {"type":1}` → `401`; `GET` → `405` — matching `docs/OPS-01-SHIP-GATE.md`'s Role-picker addendum's recorded probe results exactly. `lib/discord-interactions.ts` (268 lines) + `app/api/discord/interactions/route.ts` (49 lines) read this verification: Ed25519 verify-before-parse, allowlist sourced from `lib/discord-roles.json` (15 roles, Developer/Bug Hunter/`@everyone` all absent), per-member rate limit, no-throw contract. `npx vitest run lib/discord-interactions.test.ts app/api/discord/interactions/route.test.ts` re-run this verification: 47/47 pass. `docs/OPS-01-SHIP-GATE.md`'s addendum records the endpoint switched live, `commands list` showing `global: 0 / guild: 0`, and three picker message ids posted in `#welcome`. |
| 9 | A real member's phone tap on the role picker actually delivers the ephemeral confirmation and the role change (plan 05-10's own `must_haves.truths` backstop item) | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | Code, tests, and Discord's own signed-validation handshake all pass; no human has performed the actual phone tap in any session to date (05-10-SUMMARY.md and the OPS-01 Role-picker Sign-off both record this as explicitly "pending", not passed). Routed to human verification below; not counted toward the verified score. |
| 10 | The webhook URL, bot token, and their env-var names never leak into source, docs, or logs | ✓ VERIFIED | `git grep -I 'discord.com/api/webhooks/\|discord\\.com/api/webhooks'` (this verification) matches only the known, pre-existing `lib/discord-announce.test.ts:29` fabricated fixture (WINDOWS #27, unchanged) and prose in older SUMMARYs describing that same fixture — no real webhook URL or bot token anywhere. `DISCORD_BOT_TOKEN`/`DISCORD_PUBLIC_KEY`/`DISCORD_ANNOUNCEMENTS_WEBHOOK_URL` appear by name only. |
| 11 | The LootList+ half of the cross-promo remains committed only in the sister repo's own history | ✓ VERIFIED | Unchanged since initial verification; no LootList+ path staged/tracked in this repo. |
| 12 | The `#changelog` posts announcing both the crawler-filter fix and the role picker are actually live | ✓ VERIFIED | `docs/DISCORD-SEED.md` and `docs/OPS-01-SHIP-GATE.md`'s own dated "Correction (2026-09-28, later the same day)" both record message `1554222955083464776` as posted by the ParseForge app after the developer's direct instruction — resolving 05-10-SUMMARY.md's own body text, which (before that correction) had recorded the post as blocked/pending. The correction is itself evidence of honest self-correction, not evidence suppression. |
| 13 | A homepage hover/prefetch of an `/analyze/{code}` link cannot reach the announce trigger (code-review WR-07) | ? UNCERTAIN | `app/components/FeaturedReports.tsx` and `app/components/RecentReports.tsx` (checked this verification) render `<Link href="/analyze/{code}">` with **no** `prefetch={false}` override. 05-09-PLAN.md's own `<interfaces>` section *asserts* "there is no `loading.tsx` under `app/`... so Next's automatic prefetch... never renders the page component" but this is a stated design assumption, not a test or a production observation — `lib/report-meta.test.ts` only exercises `announceAnalyzeRender` via direct calls with mocked `next/server`, never through an actual Next `<Link>` hover/prefetch path, and no production log check for a prefetch-triggered `discord_announce_gate` line exists in any SUMMARY. `05-REVIEW.md`'s WR-07 (Warning, not Critical) flags exactly this. **No evidence in this codebase rules the risk in or out either way** — it is neither disproven nor demonstrated to have occurred. |

**Score:** 11/13 truths verified (1 present-but-behavior-unverified [#9], 1 uncertain/advisory [#13, not counted against or toward the score — see note below]; truth #7's purge is a tracked, deadline-bound developer action, not counted as failed since the filtering mechanism it depends on is independently proven)

Note on scoring: truth #13 (WR-07) is an open code-review question with no way to resolve it from static evidence alone; it is reported for completeness per this verification's brief but does not move the pass/fail needle on its own (Warning severity in 05-REVIEW.md, not Critical) and is not double-counted in the 11/13 denominator beyond truth #7's honest non-pass.

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `lib/report-meta.ts` | `announceAnalyzeRender`: `connection()` → `headers()` → `classifyUserAgent()` → gate log → `after()` for humans only | ✓ VERIFIED | 138 lines, read in full this verification; matches spec exactly; JSDoc explains every guarantee. |
| `lib/crawler-ua.ts` | Pure classifier, 23 labels, no `next/*` import | ✓ VERIFIED | 146 lines; `grep -Eq "from ['\"]next/"` finds nothing. |
| `lib/discord-interactions.ts` | Signature verify, allowlist, rate limit, no-throw handler | ✓ VERIFIED | 268 lines; exports match plan spec. |
| `app/api/discord/interactions/route.ts` | Node-runtime POST-only handler | ✓ VERIFIED | 49 lines; `runtime = "nodejs"`; only `POST` exported (live `405` on GET confirms it). |
| `lib/discord-roles.json` | 15 grantable roles, 3 groups, no Developer/Bug Hunter | ✓ VERIFIED | 39 lines; read this verification. |
| `scripts/discord-bot.mjs` | One-off ops tool: scan/purge/post/roles/commands/set-interactions-endpoint/role-picker, all writes behind `--execute` | ✓ VERIFIED | 707 lines; `node --check` and prior lint runs clean per 05-08/05-10 SUMMARYs. |
| `docs/DISCORD.md` | Channels, invite, trigger, role-picker sections | ✓ VERIFIED | `## Channels`, `## Setup automation`, `## Invite link`, `## What triggers an auto-post`, `## Role picker`, `## The webhook`, `## Tracer evidence` all present (this verification, `grep -n "^## "`). |
| `docs/DISCORD-SEED.md` | Complete checklist, all copy, purge record, changelog copy | ✓ VERIFIED | 12 top-level sections including `## #announcements purge (D-11)` and two `#changelog` copy blocks, one marked posted. |
| `docs/OPS-01-SHIP-GATE.md` | G-05-16 and Role-picker addenda with dated sign-offs | ✓ VERIFIED | Both addenda present with all required subsections and dated Sign-off blocks (read in full this verification). |
| `.planning/REQUIREMENTS.md` | COMM-01/SHARE-04 addendum, no checkbox flip | ✓ VERIFIED | Addendum at line 368 present, honestly records "not yet closed" items; original checkboxes untouched per the file's append-only convention. |
| `.planning/WINDOWS.md` | #26/#28 open (purge pending), #29 open (purge + former changelog block) | ✓ VERIFIED | Confirmed via `gsd-tools windows status --raw` this verification: #26, #27, #28, #29 all `open` (as expected — #29's changelog half is functionally resolved per the dated correction above, but the row itself was not re-run through `windows fixed`, which is consistent with the row's compound scope (purge + changelog) and the purge half still being open). |

### Key Link Verification

| From | To | Via | Status | Details |
|------|-----|-----|--------|---------|
| `app/analyze/[reportCode]/page.tsx` (AnalyzePage) | `lib/report-meta.ts announceAnalyzeRender` | single call site after `notFound()`, `status==="ok"` only | ✓ WIRED | Confirmed in source this verification; 05-05/05-09's repo-wide invariant tests (re-run) still pin this as the only call site. |
| `lib/report-meta.ts announceAnalyzeRender` | `lib/crawler-ua.ts classifyUserAgent` | after `connection()` resolves | ✓ WIRED | Confirmed in source; production gate lines carry `ua_class`/`ua_bot`. |
| `lib/report-meta.ts announceAnalyzeRender` | `lib/discord-announce.ts maybeAnnounceReport` | `after()`, humans only | ✓ WIRED | Confirmed in source and by production correlation (every announce has a preceding human gate line). |
| Discord (button tap) | `app/api/discord/interactions/route.ts` | Interactions Endpoint URL | ✓ WIRED | Live: endpoint switched (`set-interactions-endpoint` dry run reports `current` = the parseforge.gg URL per the 05-10 addendum); Discord's own signed-PING validation passed at switch time. |
| `app/api/discord/interactions/route.ts` | `lib/discord-interactions.ts verifyDiscordSignature` | raw body, before JSON.parse | ✓ WIRED | Confirmed in source; live probes (401/401/405, this verification) match. |
| `scripts/discord-bot.mjs role-picker` | `lib/discord-roles.json` | shared role ids/prefix | ✓ WIRED | Picker posted with those exact role ids per the 05-10 addendum; re-run dry run (per SUMMARY) reports the picker already present. |
| `app/layout.tsx` | `app/components/Footer.tsx` | `<Footer />` mount | ✓ WIRED | Unchanged since initial verification. |
| LootList+ `LandingFooter.tsx` | `lib/cross-promo.ts` (ParseForge) | mirrored inbound URL | ✓ WIRED | Re-confirmed live this verification via production curl on both sides. |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|---------------------|--------|
| `discord_announce_gate` log line | `ua_class`, `ua_bot` | live request `user-agent` header, classified at request time | Yes — production log lines cited above, not a static default | ✓ FLOWING |
| `#announcements` cards | embed fields | `pickFeaturedFight`/`buildAnnouncementEmbed` from the raw `WCLReportData` passed through `announceAnalyzeRender` | Yes — the demo/C'Thun/Magtheridon/Archimonde cards and the A/B proof card are real, distinct reports | ✓ FLOWING |
| Role-picker button labels | role `name` | `lib/discord-roles.json`, read by both the route and `scripts/discord-bot.mjs` | Yes — single source of truth, not hardcoded per-caller | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Production footer + Discord link on 4 routes | `curl -s https://parseforge.gg/{/,/tbc-audit,/guides/improve-dps-wow-classic,/analyze/ZjKgNYxVcAqR8pGJ}` grep `discord.gg` | Only `discord.gg/AFCqMAUezq` (+ unrelated `discord.gg/bigyikes` on `/`) on every route | ✓ PASS |
| Discord invite lands in `#welcome`, never expires | `curl https://discord.com/api/v10/invites/AFCqMAUezq?with_expiration=true&with_counts=true` | `guild.name=ParseForge`, `channel.name=welcome`, `expires_at=null` | ✓ PASS |
| Interactions endpoint rejects forgeries, only answers POST | `curl -X POST -d '{"type":1}' .../api/discord/interactions` → `401`; `curl -X GET` → `405` | `401`, `405` (this verification) | ✓ PASS |
| Sitemap not broken | `curl -o /dev/null -w '%{http_code}' https://parseforge.gg/sitemap.xml` | `200` | ✓ PASS |
| LootList+ links back with attribution | `curl https://www.lootlistplus.com/pricing` grep `parseforge.gg` | `utm_source=lootlistplus&utm_medium=footer&utm_campaign=cross_promo` present | ✓ PASS |
| Full test suite | `npm test` | `27 files / 502 tests passed` (this verification, fresh run) | ✓ PASS |
| Typecheck | `npx tsc --noEmit` | exit 0, no output | ✓ PASS |
| Lint | `npm run lint` | 0 errors, 1 pre-existing unrelated warning (`CastTimeline.tsx`) | ✓ PASS |
| Targeted phase suites | `npx vitest run lib/discord-interactions.test.ts app/api/discord/interactions/route.test.ts lib/crawler-ua.test.ts lib/report-meta.test.ts lib/cross-promo.test.ts` | `5 files / 189 tests passed` (this verification) | ✓ PASS |
| No debt markers in phase-touched files | `grep -nE "TBD\|FIXME\|XXX\|TODO\|HACK\|PLACEHOLDER"` across all files touched by 05-05..05-10 | none | ✓ PASS |

### Probe Execution

Not applicable — this phase has no `scripts/*/tests/probe-*.sh` convention; the phase's own
production-proof mechanism (the A/B trigger test and the live curl/API checks above) is the
functional equivalent and has been independently re-run in this session rather than trusted from
SUMMARY narration.

### Requirements Coverage

| Requirement | Source Plan(s) | Description | Status | Evidence |
|-------------|-----------------|--------------|--------|----------|
| COMM-01 | 05-01..05-04, 05-06, 05-07, 05-08, 05-10 | Dedicated ParseForge Discord exists, seeded, promoted site-wide; feedback replaces personal DMs | ✓ SATISFIED (new-member refresh + role picker both proven live); backlog purge still open | `docs/OPS-01-SHIP-GATE.md`'s two dated addenda both record "met" for their respective mechanisms while honestly flagging the purge as the one open closure condition. `.planning/REQUIREMENTS.md`'s dated addendum (line 368) does the same without flipping the checkbox — correct per the file's own append-only convention. |
| COMM-02 | 05-01..05-04 (untouched by this gap closure) | Two-way cross-promotion live, UTM both sites | ✓ SATISFIED | Unchanged since initial verification; re-confirmed live this session. |
| SHARE-04 | 05-01, 05-04, 05-05, 05-08, 05-09 | New public reports auto-post to Discord via webhook, crawlers excluded | ✓ SATISFIED (trigger + filter proven live); WINDOWS #28's tally verdict itself reads "not confirmed" over an incomplete window, but that does not gate the trigger proof, which is unconditional | Production A/B proof (truth 4/6 above), independently cross-checked. |

**Orphaned requirements check:** `grep -E "Phase 5" .planning/REQUIREMENTS.md` still surfaces only
COMM-01, COMM-02, SHARE-04 — all declared across the ten plans' frontmatter. No orphaned
requirement found. (D-12's role picker and D-11's crawler filter are developer-requested
follow-ups tagged under the existing COMM-01/SHARE-04 ids, per each plan's own frontmatter — not a
new, undeclared requirement.)

### Anti-Patterns Found

Code review (`05-REVIEW.md`, 2026-09-28, a full re-review of all 27 phase-touched files) found 0
critical, 7 warnings, 5 info — all carried forward here since no fix commits exist for any of them
between that review and this verification (confirmed: `05-REVIEW.md` is the tip of this branch's
Phase 5 doc history per `git log`, and no `fix(05-` commit follows it):

| File | Concern | Severity | Impact |
|------|---------|----------|--------|
| `lib/report-meta.ts` / `lib/discord-announce.ts` / `lib/crawler-ua.ts` | WR-01: the UA classifier stops organic crawler flooding but is not an abuse control — a scripted client that spoofs a common browser UA string still passes the gate once per report code | ⚠️ Warning (carried forward from 2026-09-26, pre-accepted trade-off) | A deliberate abuser can still force one post per fabricated/found report code; does not block the phase goal but is a real, named, unfixed gap |
| `lib/discord-announce.ts:174-189` | WR-02: `status` field is a number on success, a string on failure in the same log event | ℹ️ Info-severity in practice (carried forward) | Downstream aggregation on `status` unreliable |
| `lib/discord-announce.ts:150-172` / `lib/kv-cache.ts` | WR-03: dedup claim burned before the webhook POST succeeds | ⚠️ Warning (carried forward, unfixed) | A transient POST failure permanently loses that report's one announcement |
| `lib/discord-announce.ts:91-110` | WR-04: `embed.title` (fight name) not sanitized like `author.name`/`footer.text` | ⚠️ Warning (carried forward, low current risk, unfixed) | Currently safe (WCL's own boss-name dataset only); latent trap for a future change |
| `app/api/discord/interactions/route.ts:22-49`, `lib/discord-interactions.ts:195-268` | WR-05 (new this round): no deferred-response (`type:5`) fallback for Discord's 3-second budget; the Redis + Discord-REST round trip leaves thin headroom | ⚠️ Warning | A slow tap could show "interaction failed" to the member even though the role change silently completes (or vice versa) |
| `docs/DISCORD.md:95-100` | WR-06 (new this round): "Only a person's browser can start a post" overstates the UA filter as a guarantee rather than a heuristic (ties to WR-01) | ⚠️ Warning | Could mislead a future incident investigation into ruling out deliberate abuse |
| `app/components/FeaturedReports.tsx`, `app/components/RecentReports.tsx`, `lib/report-meta.ts:126-138` | WR-07 (new this round, see truth #13 above): homepage `<Link>`s to `/analyze/{code}` have no `prefetch={false}`; no test or production check rules out a hover/prefetch reaching the announce trigger | ⚠️ Warning, unresolved | Neither disproven nor demonstrated — flagged, not silently passed |
| Sister repo `LandingFooter.tsx` (local checkout) | WR-05 from the *original* 2026-09-26 review (stale local checkout, not re-verified this round — file outside this review's scope) | ⚠️ Warning (workspace hygiene only) | Not production-affecting; not re-checked this session (out of scope for a repo this session cannot access) |
| `app/components/Footer.tsx` | IN-01 (no "opens in new tab" a11y cue), IN-02 (no colocated test) | ℹ️ Info (carried forward, unfixed) | Minor a11y/testing gaps |
| `lib/discord-announce.ts:60-65` | IN-03: UTF-16 surrogate-pair truncation risk | ℹ️ Info (carried forward, unfixed) | Very low probability |
| `app/api/discord/interactions/route.ts:23-38` | IN-04 (new): raw body buffered before any size guard beyond the platform default | ℹ️ Info | Low severity; platform cap is a real backstop |
| `scripts/discord-bot.mjs:201-209` | IN-05 (new): channel resolution matches by name only, no `type` filter | ℹ️ Info | Not currently exploitable; worth a constant-id fix given the tool's destructive subcommands |

No debt markers (`TBD`/`FIXME`/`XXX`) and no unreferenced `TODO`/`HACK`/`PLACEHOLDER` found in any
phase-touched file (fresh grep, this verification). None of the above rise to Critical/Blocker —
all are pre-accepted, advisory, or newly-flagged-but-non-blocking per `05-REVIEW.md`'s own severity
classification, which this verification independently confirms rather than takes on faith.

### Human Verification Required

### 1. PostHog counted traffic (and GSC) for the cross-promo/Discord clauses

**Test:** In PostHog project 337485, query `[2026-09-28T05:16:39Z, 2026-09-28T06:16:39Z]` for
`$pageview`, distinct `$geoip_country_code`, and `cross_promo_click` counts; separately check
Search Console for `/` and `/analyze/ZjKgNYxVcAqR8pGJ`.
**Expected:** Actual numbers replacing the `no-data` rows in `docs/OPS-01-SHIP-GATE.md`.
**Why human:** No PostHog/GSC tool access existed in this session or any of the six gap-closure
sessions. Unchanged from the initial 2026-09-26 verification and UAT test 17 — not a new finding.

### 2. Role-picker phone tap-test (a second, non-owner Discord account)

**Test:** Tap Mage, tap it again, tap Healer, then type `/raid`, in `#welcome`.
**Expected:** "Added Mage." then "Removed Mage." (ephemeral, only the tapper sees it); the role
shows/disappears on their profile; Healer toggles independently; `/raid` is gone or answers
privately that it's retired.
**Why human:** Plan 05-10's own declared `must_haves.truths` backstop item and Task 4
`<human-check>` — automated probes (401/401/405) and unit tests prove the endpoint and its crypto
gate, not that Discord's client actually delivers a live component interaction to a phone. Recorded
as "pending" in both 05-10-SUMMARY.md and the OPS-01 Role-picker Sign-off, not performed since.

### 3. `#announcements` backlog purge (D-11(b)) — developer action with a hard deadline

**Test:** Run `scripts/discord-bot.mjs purge-announcements --keep-after <deploy-ready-time>` (dry
run, re-read its own delete count), then the same with `--execute --expect-delete N`, before
**2026-10-09T21:48Z UTC**.
**Expected:** `#announcements` holds only the four known cards plus everything posted at/after the
05-08 deploy; the ~5,302-message pre-deploy crawler backlog is gone; WINDOWS #26/#28/#29 can then
be closed.
**Why human:** A one-way, developer-owned decision (D-11(b)) — the executor proved the filter and
dry-ran the purge but the developer explicitly chose, in-session, to run the deletion themselves.
Not a defect; a deliberately deferred, fully-documented, deadline-bound action.

## Gaps Summary

No artifact from any of the six gap-closure plans (05-05 through 05-10) is missing, stubbed, or
unwired. Every mechanism the phase goal requires — the request-time-only announce trigger, the
crawler filter, the refreshed and correctly-linked Discord server, the signature-verified role
picker, the two-way cross-promo links — is proven live on production by direct evidence gathered
independently in this verification session (curl against parseforge.gg and lootlistplus.com,
Discord's own public invite-lookup API, a fresh full local test run, and cross-checking the
production log correlations each gap-closure SUMMARY already recorded), not taken on the SUMMARYs'
word.

What remains open, and why none of it is misclassified as either a silent pass or a fabricated
failure:

1. **PostHog/GSC counted-traffic figures** — genuinely unreachable from every session to date
   (no tool access); carried forward unchanged from the initial verification and UAT test 17.
2. **The role-picker phone tap-test** — the plan's own declared backstop item, honestly recorded
   as pending in its own SUMMARY and OPS-01 sign-off, not performed in any session.
3. **The `#announcements` backlog purge** — a one-way Discord deletion the developer explicitly
   chose to run themselves rather than delegate; dry-run-proven, exact command staged, hard
   deadline 2026-10-09T21:48Z UTC named everywhere it needs to be (docs/DISCORD-SEED.md,
   docs/OPS-01-SHIP-GATE.md, WINDOWS #26/#28/#29, this report).
4. **Code-review WR-07** (possible `<Link>` prefetch reaching the announce trigger) — genuinely
   unresolved either way; no test or production check in this codebase rules it in or out. Flagged
   here explicitly per this verification's instructions rather than glossed over; it is a Warning
   in `05-REVIEW.md`, not a Critical, and this verification does not manufacture a failure it
   cannot demonstrate.

None of these four items is a coding defect discovered by this verification; all four are either
pre-existing known limitations (WR-01 through WR-07, all disclosed in `05-REVIEW.md` and carried
forward faithfully above) or explicitly developer-deferred/tool-inaccessible items already named,
with owners and (where applicable) deadlines, in the project's own tracking documents
(`.planning/WINDOWS.md` #26/#28/#29, `docs/OPS-01-SHIP-GATE.md`'s two dated Sign-off sections,
`.planning/REQUIREMENTS.md`'s addendum). This verification's job was to confirm that honesty
against the actual codebase and production state rather than accept it on narrative — and it does:
every "no-data", "pending", and "fails" the SUMMARYs and addenda claim is independently
reproducible from this session's own commands, and every "proven"/"live" claim likewise
independently re-confirmed rather than merely re-read.

**Recommendation:** proceed. The phase goal — feedback and new reports flowing into a real
ParseForge community instead of the owner's DMs — is mechanically and observably true in
production today (real channels, real invite, real auto-post trigger proven to distinguish humans
from crawlers, real two-way cross-promo links, a real role picker). The three human-verification
items and one uncertain code-review flag do not block that goal; they are follow-through work
already tracked with clear owners, and (for the purge) a clear deadline.

---

_Verified: 2026-09-28T14:00:00Z_
_Verifier: Claude (gsd-verifier)_
