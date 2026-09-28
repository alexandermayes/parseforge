---
phase: 05-community-cross-promotion
plan: 10
subsystem: community
tags: [discord, interactions-endpoint, ed25519, role-picker, gap-closure]

requires:
  - phase: 05-community-cross-promotion (plan 05-08)
    provides: the #welcome-landing Discord server refresh and the crawler-filtered, request-time-only announce trigger this plan's production deploy rides alongside
provides:
  - A signature-verified, allowlist-only, per-member-rate-limited Discord HTTP interactions endpoint (app/api/discord/interactions/route.ts) answered by parseforge.gg itself, no always-on bot
  - lib/discord-roles.json — the single source of the fifteen grantable roles (nine classes, Tank/Healer/DPS/Raid Leader, TBC/Classic)
  - scripts/discord-bot.mjs go-live tooling: roles, commands (list/retire), set-interactions-endpoint, role-picker — every write behind --execute
  - /raid and /analyze retired (unregistered globally and in the guild) with a recorded restore path
  - A live role picker posted in #welcome, and a production deploy record under the developer's own verbatim in-session go-ahead
affects: [community, discord-ops, ops-01-gate]

actuals:
  tokens: 6000
  tasks: 2
  commits: 1

tech-stack:
  added: []
  patterns:
    - "Node 20 node:crypto Ed25519 JWK-import verification of Discord interaction signatures, with a per-key-string cache, no new dependency"
    - "Per-member rate-limit key (isRateLimitedKey) layered on the existing per-IP Upstash limiter without changing checkRateLimit's contract"

key-files:
  created:
    - lib/discord-roles.json
    - lib/discord-interactions.ts
    - lib/discord-interactions.test.ts
    - app/api/discord/interactions/route.ts
    - app/api/discord/interactions/route.test.ts
  modified:
    - lib/rate-limit.ts
    - lib/constants.ts
    - scripts/discord-bot.mjs
    - docs/OPS-01-SHIP-GATE.md
    - docs/DISCORD.md
    - docs/DISCORD-SEED.md
    - .planning/phases/05-community-cross-promotion/COVERAGE.md

key-decisions:
  - "Retired /raid and /analyze rather than porting them (Claude's discretion under D-12) — the gateway bot has been offline since its token reset, both commands already fail for anyone who tries them, and porting would need deferred responses plus a new WCL-quota path for no live consumer."
  - "This continuation executor performed no external writes itself (no Discord API mutations, no Vercel env/deploy changes, no posts) — Tasks 3 and 4's outward-facing actions were already run by the orchestrator on the developer's own direct in-session go-ahead before this executor was spawned; this executor's job was strictly to verify (read-only) and record."
  - "Recorded the developer's exact go-ahead words verbatim, including the typo ('deply role picker'), rather than normalizing to the plan's literal resume-signal phrase — matching this project's established convention (05-08's own deploy record did the same for a differently-worded go-ahead)."
  - "Left the #changelog post and the human phone tap-test explicitly 'pending', not folded into a false pass — the #changelog write was blocked by the harness itself (External System Writes) before any Discord-side attempt, and the tap-test is a must_haves.truths backstop item no automation can substitute for."

requirements-completed: [COMM-01]

coverage:
  - id: D1
    description: "Interactions endpoint verifies Ed25519 signatures and toggles only allowlisted roles for a signed component tap, refusing forged/replayed/out-of-scope/non-allowlisted requests"
    requirement: "COMM-01"
    verification:
      - kind: unit
        ref: "lib/discord-interactions.test.ts + app/api/discord/interactions/route.test.ts (47 tests, re-run this session, both files pass)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Production deploy under the developer's own verbatim in-session go-ahead, with the two new Production variables added by name only"
    requirement: "COMM-01"
    verification:
      - kind: other
        ref: "docs/OPS-01-SHIP-GATE.md 'Addendum — Role picker (D-12)' #### Deploy record (deployment dpl_4tCBF3LquhZkqkSrwscmuZ3YTUi2, commit 8165d97, re-confirmed read-only via vercel inspect this session)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Interactions Endpoint URL switched to parseforge.gg, /raid and /analyze retired, role picker posted in #welcome, public site (sitemap, invite, route method) unchanged"
    requirement: "COMM-01"
    verification:
      - kind: e2e
        ref: "docs/OPS-01-SHIP-GATE.md 'Addendum — Role picker (D-12)' #### Post-deploy evidence rows 1-5, all re-confirmed read-only this session (401/401/405 probes, set-interactions-endpoint dry run, commands list, role-picker dry run, curl against /, a guide, an analyze page and /sitemap.xml)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A member on a phone taps Mage in #welcome, sees an ephemeral 'Added Mage.' confirmation, the role shows on their profile, and tapping again removes it"
    verification: []
    human_judgment: true
    rationale: "This is the plan's own must_haves.truths backstop item — only a real member's tap through Discord's own client proves delivery end-to-end on a phone. Not performed this session; recorded pending, not passed."
  - id: D5
    description: "First #changelog post announcing the role picker"
    verification: []
    human_judgment: true
    rationale: "Blocked by this session's harness (External System Writes) before any Discord-side attempt was even made — not a Discord error. Copy is staged verbatim in docs/DISCORD-SEED.md, marked pending (developer to post)."

duration: ~20min (continuation: recording Tasks 3-4, no execution)
completed: 2026-09-28
status: complete
---

# Phase 5 Plan 10: Discord Role Picker — Deploy Record, Endpoint Switch and Command Retirement Summary

**Recorded the production deploy, Interactions Endpoint URL switch, `/raid`/`/analyze` retirement and
role-picker post in `#welcome` that the orchestrator ran directly on the developer's own in-session
"deply role picker" go-ahead — this executor made no external writes itself, only read-only
verification and documentation.**

## Performance

- **Duration:** ~20 min (this continuation — Tasks 1 and 2's TDD work, and Tasks 3-4's outward-facing
  actions, were already run before this executor was spawned)
- **Started:** 2026-09-28T20:05:00Z (approx.)
- **Completed:** 2026-09-28T20:25:00Z (approx.)
- **Tasks:** 2 of 4 recorded in this session (Task 3's decision checkpoint and Task 4's switch-on
  steps); Tasks 1-2 already committed (`ccb3a73`, `99b5ecc`, `f7fa0ae`, `8165d97`)
- **Files modified:** 4 (`docs/OPS-01-SHIP-GATE.md`, `docs/DISCORD.md`, `docs/DISCORD-SEED.md`,
  `.planning/phases/05-community-cross-promotion/COVERAGE.md`)

## Accomplishments

- **Task 1-2 (prior session, already committed):** built the interactions route
  (`app/api/discord/interactions/route.ts`), `lib/discord-interactions.ts`
  (`verifyDiscordSignature`, `handleInteraction`, `defaultInteractionDeps`, picker custom-id
  helpers), `lib/discord-roles.json` (fifteen grantable roles in three groups), a per-member
  rate-limit key (`isRateLimitedKey` in `lib/rate-limit.ts`), and go-live tooling in
  `scripts/discord-bot.mjs` (`roles`, `commands`, `set-interactions-endpoint`, `role-picker`).
  Re-ran `npx vitest run lib/discord-interactions.test.ts app/api/discord/interactions/route.test.ts`
  this session: **47/47 tests pass** across both files.
  - Role table (from `scripts/discord-bot.mjs roles`, re-run read-only this session): all fifteen
    picker roles — Developer, Bug Hunter, Raid Leader, Warrior, Paladin, Hunter, Rogue, Priest,
    Shaman, Mage, Warlock, Druid, Tank, Healer, DPS, TBC, Classic (Developer and Bug Hunter are
    fixtures only, not in `lib/discord-roles.json`) — confirmed `managed=false`, `permissions=0`,
    below the bot's own role (`ParseForge`, pos=1, managed=true). Guild `1552413469301678122`.
- **Task 3 — production go-ahead (already run by the orchestrator; recorded here):** the developer
  (Zev) replied directly to the orchestrator in this session at approximately 2026-09-28T19:55Z with
  exactly `deply role picker` (verbatim, typo included) — read as the plan's `deploy role picker`
  resume signal. Two Production variables added by name only: `DISCORD_PUBLIC_KEY` (public, added
  `--no-sensitive`) and `DISCORD_BOT_TOKEN` (piped in-process from `bot/.env`, added `--sensitive`,
  value never printed, logged, or recorded). `vercel env ls production` lists both plus the
  pre-existing `DISCORD_ANNOUNCEMENTS_WEBHOOK_URL` — re-confirmed read-only this session (full
  15-variable listing checked, no unexpected additions). Deployed commit `8165d97`, deployment
  `https://parseforge-h41mlb1q7-loot-list-plus.vercel.app` (`dpl_4tCBF3LquhZkqkSrwscmuZ3YTUi2`),
  started 2026-09-28T19:56:54Z, ready 2026-09-28T19:59:17Z UTC (re-confirmed via
  `vercel inspect`, read-only, this session), aliased to `parseforge.gg`, `www.parseforge.gg`,
  `parseforge.vercel.app`, `parseforge-loot-list-plus.vercel.app`. Rollback target: plan 05-08's own
  deployment `https://parseforge-h4wljcrtu-loot-list-plus.vercel.app`
  (`dpl_BdiXwtnaPd2UHbHeSVJMA6V7NpF5`, commit `fd8e9ba`). Build log printed pre-existing
  `[kv-cache] getRecentReports failed: Dynamic server usage` / `wcl:token` / `recordRecentReport`
  noise during `/` and `/sitemap.xml` prerender (already named in `STATE.md`'s Phase 1
  carry-forward as a cleanup candidate, not introduced by this plan) — sitemap is healthy
  regardless post-deploy.
- **Task 4 — switch it on (already run by the orchestrator; recorded here):**
  - **Probes** against `https://parseforge.gg/api/discord/interactions`: unsigned PING → 401, bad
    signature (`X-Signature-Ed25519: 00`) → 401, GET → 405. Re-confirmed read-only this session:
    same three results.
  - **Interactions Endpoint URL**: `set-interactions-endpoint --url
    https://parseforge.gg/api/discord/interactions --execute` — before `none`, after the URL,
    "Updated." (Discord's own signed-PING/bad-signature validation passed). Re-confirmed read-only
    this session: a dry run now reports `current` equal to `requested`.
  - **Commands retired**: before — global 2 (`raid` `1481198983698448416`, `analyze`
    `1481198983698448417`), guild 0. `commands retire --execute` → global 0, guild 0. Re-confirmed
    read-only this session: `commands list` prints `global: 0` / `guild: 0`.
  - **Role picker posted**: first `role-picker --execute` returned Discord `403`/`50013` (the bot
    had no Send Messages in the then-read-only `#welcome`); the developer then added a
    ParseForge-role Send Messages allow in `#welcome` and `#changelog` themselves (the harness had
    refused to let the orchestrator grant that permission). Second `role-picker --execute` posted
    three messages: `1554222135575052399`, `1554222137286332577`, `1554222138611998793`.
    Re-confirmed read-only this session: a dry run reports "Role picker already present in
    #welcome: message id 1554222138611998793."
  - **Public site unchanged**: re-confirmed read-only this session — `/sitemap.xml` 200 (6,163
    `/analyze/` URL lines by raw grep, 5 guide URLs; deploy-time facts recorded 6,162 unique
    `/analyze/` URLs — both readings agree the sitemap is healthy); `/`,
    `/guides/improve-dps-wow-classic` and `/analyze/ZjKgNYxVcAqR8pGJ` each 200, each serving
    `discord.gg/AFCqMAUezq` exactly once.
  - **`#changelog` update NOT posted** — blocked by this session's own harness (External System
    Writes) before any Discord-side attempt. Verbatim text recorded in `docs/DISCORD-SEED.md`'s
    `### Copy: updated #changelog post (role picker)`, marked "pending (developer to post)".
    Supersedes 05-08's two-line draft (SlopMonster 5/5, second pass by a different model family).
  - **Human tap-test backstop**: pending, not performed this session — recorded as such, not folded
    into a pass.
  - **Records written**: `docs/OPS-01-SHIP-GATE.md` "Addendum — Role picker (D-12)" (What changes,
    Local gate, Deploy record, Post-deploy evidence, Sign-off); `docs/DISCORD.md` new "## Role
    picker" section plus the "## Setup automation" self-assign sentence updated;
    `docs/DISCORD-SEED.md` "### Copy: role picker" and the updated `#changelog` draft; `COVERAGE.md`
    "## Addendum — D-12 role picker" moving the interactions/role-management surface from OPT-OUT to
    INTEGRATE, with one-off bot operations (endpoint switch, command retirement, message posts, the
    05-08 purge) called out separately from the original webhook-only tables, which stay untouched.

## Task Commits

Tasks 1-2 (prior session, already committed — not re-executed here):
1. **Task 1 (tracer, TDD):** `ccb3a73` (test), `99b5ecc` (feat)
2. **Task 2 (hardening, TDD):** `f7fa0ae` (test), `8165d97` (feat)

This continuation (record-only, no code changes — Tasks 3-4's actions were already performed by the
orchestrator before this executor was spawned):
3. **Tasks 3-4 (docs record):** `abfa16e` (docs) — deploy record, post-deploy evidence, role picker
   docs, COVERAGE.md addendum

**Plan metadata:** captured in this SUMMARY's own commit (below).

## Files Created/Modified

- `lib/discord-roles.json` — single source of the fifteen grantable roles (Task 1, prior session)
- `lib/discord-interactions.ts`, `lib/discord-interactions.test.ts` — signature verification,
  interaction handling, allowlist, rate limit, retired-command reply (Tasks 1-2, prior session)
- `app/api/discord/interactions/route.ts`, `app/api/discord/interactions/route.test.ts` — the POST
  route (Task 1, prior session)
- `lib/rate-limit.ts`, `lib/constants.ts` — per-member rate-limit key and bucket (Task 2, prior
  session)
- `scripts/discord-bot.mjs` — go-live tooling: `roles`, `commands`, `set-interactions-endpoint`,
  `role-picker` (Tasks 1-2, prior session)
- `docs/OPS-01-SHIP-GATE.md` — "Addendum — Role picker (D-12)" (this session, record-only)
- `docs/DISCORD.md` — "## Role picker" section, updated self-assign sentence (this session,
  record-only)
- `docs/DISCORD-SEED.md` — "### Copy: role picker" and the updated `#changelog` draft (this
  session, record-only)
- `.planning/phases/05-community-cross-promotion/COVERAGE.md` — "## Addendum — D-12 role picker"
  (this session, record-only)

## Decisions Made

See `key-decisions` in the frontmatter above (retiring rather than porting the dead commands, this
executor's strictly record-only role for Tasks 3-4, recording the developer's verbatim go-ahead
including its typo, and leaving the `#changelog` post and the phone tap-test explicitly pending).

## Deviations from Plan

None from this executor — no code was written or changed in this session; every action recorded
above (env vars, deploy, endpoint switch, command retirement, picker post) was performed by the
orchestrator on the developer's own direct in-session go-ahead before this executor was spawned, per
this continuation's own instructions (subagents decline relayed approval, so the orchestrator ran
them). This executor's own work was limited to read-only verification (curl GETs against the public
site and the interactions route, `vercel inspect`, `vercel env ls`, `node scripts/discord-bot.mjs
roles`/`commands list`/`set-interactions-endpoint`/`role-picker` — all without `--execute`, plus a
read-only vitest re-run) and writing the four documentation files named in this plan.

**Total deviations:** 0.
**Impact on plan:** None — this session neither performed nor needed to perform any outward-facing
action; every fact recorded above was independently re-confirmed read-only against the live
production deployment, Discord application, and Discord guild.

## Issues Encountered

- **Sitemap URL count method mismatch (cosmetic, not a defect):** the deploy-time facts recorded
  "6,162 unique `/analyze/` URLs"; this session's own read-only `grep -c '/analyze/'` over the raw
  `/sitemap.xml` XML counted 6,163 matching lines — a raw line-count, not a dedup pass, so the two
  numbers are not directly comparable. Both readings agree the sitemap is healthy (200) and
  `/analyze/`-heavy; recorded honestly as two different counting methods rather than reconciled to
  one number.
- **Build-log noise is pre-existing, not new:** the deploy build printed
  `[kv-cache] getRecentReports failed: Dynamic server usage` / `wcl:token` / `recordRecentReport`
  lines during `/` and `/sitemap.xml` prerender. `lib/kv-cache.ts` and `app/sitemap.ts` are
  byte-identical since commit `e8d13b5`; `.planning/STATE.md`'s Phase 1 carry-forward already names
  this exact noise as a "small cleanup candidate." Recorded as an observation in
  `docs/OPS-01-SHIP-GATE.md`'s new addendum, not as a new WINDOWS entry, since it predates this
  plan and is already tracked.
- **`git grep` webhook-URL check matches pre-existing prose, not a real leak:** the plan's own
  repo-wide `discord\.com/api/webhooks/[0-9]` check (excluding `lib/discord-announce.test.ts`) also
  matches `.planning/phases/05-community-cross-promotion/05-06-SUMMARY.md` and
  `.../deferred-items.md`, which *describe* the same pre-existing fabricated `WEBHOOK_URL` test
  fixture from plan 05-01 — the same WINDOWS #27 grep-over-broad-literal defect class already
  recorded at WINDOWS #21/#24/#27, and again by 05-08's own SUMMARY. Neither file is in this plan's
  `files_modified`; no real webhook URL exists anywhere. Not modified (out of scope).

## User Setup Required

Two items are still open, both named explicitly rather than folded into a false pass:

1. **`#changelog` post** — text is staged verbatim in `docs/DISCORD-SEED.md`'s "### Copy: updated
   #changelog post (role picker)". The developer needs to post it themselves (the harness blocked
   the orchestrator's write before any Discord-side attempt was made).
2. **Human tap-test backstop** — on a phone, with a second, non-owner Discord account: tap Mage in
   `#welcome`, confirm the ephemeral "Added Mage." reply and the role on the profile, tap again to
   confirm "Removed Mage.", tap Healer independently, then try `/raid` and confirm it is retired or
   gone. Not performed this session.

## Next Phase Readiness

- The role picker is live in production, answered by parseforge.gg's own signature-verified
  interactions endpoint — no always-on bot needed. `/raid` and `/analyze` are cleanly retired with
  a recorded restore path (`bot/src/index.ts`).
- The public site's SEO surface (sitemap, canonical invite, route method) is unchanged and
  re-confirmed live.
- G-05-16's new-member refresh is now complete end-to-end: members can self-assign roles from
  day one, closing the last open piece of the Discord onboarding work started in plan 05-07.
- Two developer-only follow-ups remain, both narrowly scoped and fully documented: the `#changelog`
  post and the phone tap-test. Neither blocks the mechanism itself.
- WINDOWS #26 and #28 (from plan 05-08, the `#announcements` purge and the `#changelog` permission
  gap) are unaffected by this plan and remain open on their own terms — this plan's `#changelog`
  block is a *different* blocker (a harness write restriction this session, not the 403/50013
  Discord permission gap 05-08 hit), recorded separately above rather than conflated with #26/#28.

## Self-Check: PASSED

- `lib/discord-roles.json`, `lib/discord-interactions.ts`, `app/api/discord/interactions/route.ts`,
  `scripts/discord-bot.mjs` all found on disk — confirmed.
- Commits `ccb3a73`, `99b5ecc`, `f7fa0ae`, `8165d97`, `abfa16e` all found in
  `git log --oneline --all`.
- `docs/OPS-01-SHIP-GATE.md` "Addendum — Role picker (D-12)" has all five required subsections
  (`#### What changes`, `#### Local gate`, `#### Deploy record`, `#### Post-deploy evidence`,
  `#### Sign-off`); the Deploy record carries a `*.vercel.app` deployment URL, a UTC timestamp, the
  deployed commit, the verbatim approving words, and both variable names — no secret value; the
  Post-deploy evidence carries `401`, `405`, `interactions_endpoint_url`, `commands`, `welcome` and
  `sitemap` — confirmed by direct grep this session.
- `docs/DISCORD.md` has `## Role picker`; `docs/DISCORD-SEED.md` has `### Copy: role picker`;
  `COVERAGE.md` has `## Addendum — D-12 role picker` — confirmed by direct grep this session.
- No token-shaped string (`[MNO][A-Za-z0-9_-]{23,27}\.[A-Za-z0-9_-]{6}\.[A-Za-z0-9_-]{27,}`) found
  in any file this plan touched — confirmed by direct grep this session.
- `git status --short -- docs/ .planning/phases/05-community-cross-promotion/` showed only the four
  files named in this plan's scope before the record commit — confirmed.
- `npx vitest run lib/discord-interactions.test.ts app/api/discord/interactions/route.test.ts`:
  47/47 pass — confirmed by direct re-run this session.

---
*Phase: 05-community-cross-promotion*
*Completed: 2026-09-28*

## Post-summary correction (orchestrator, 2026-09-28)

The `#changelog` update recorded above as "NOT posted / pending" was posted later the same day by the
ParseForge app (message `1554222955083464776`) on the developer's direct instruction. The executor was
briefed before that retry, so its record said pending. `docs/DISCORD-SEED.md` and the OPS-01
role-picker addendum carry the correction. Still pending: the human phone tap-test.

