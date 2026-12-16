---
phase: 05-community-cross-promotion
plan: 08
subsystem: community
tags: [discord, cross-promo, crawler-filter, ops-gate, share-loop]

requires:
  - phase: 05-community-cross-promotion (plans 05-05, 05-07, 05-09)
    provides: the request-time-only Discord announce trigger (05-05), the refreshed #welcome-landing Discord server (05-07), and the crawler classifier (05-09)
provides:
  - Production deploy of the G-05-16 fixes + the plan 05-09 crawler filter, under a recorded in-session developer go-ahead
  - scripts/discord-bot.mjs (scan-announcements, purge-announcements, post) — a one-off ParseForge Discord ops tool, token loaded from gitignored bot/.env, never printed
  - A production A/B trigger proof (Googlebot posts nothing, a person's browser posts exactly once) and a gate/announce correlation check
  - A dry-run-only #announcements purge plan (5302-message delete bucket) handed to the developer with an exact command and a 2026-10-09T21:48Z deadline
  - A dated G-05-16 addendum in docs/OPS-01-SHIP-GATE.md Part 7, and a dated COMM-01/SHARE-04 addendum in REQUIREMENTS.md, both honestly recording partial closure
affects: [community, discord-ops, share-loop, ops-01-gate]

actuals:
  tokens: 42000
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "Node 20's process.loadEnvFile(path) to load a bot token from a gitignored .env inside a script, never through the shell or a command line"
    - "Dry-run-by-default CLI subcommands (scan/purge/post) that only mutate state behind an explicit --execute, with purge additionally self-validating (too_old, keep_known, --expect-delete) before it deletes anything"

key-files:
  created:
    - scripts/discord-bot.mjs
  modified:
    - docs/OPS-01-SHIP-GATE.md
    - docs/DISCORD-SEED.md
    - .planning/REQUIREMENTS.md
    - .planning/WINDOWS.md

key-decisions:
  - "Recorded the developer's actual go-ahead words verbatim (the literal vercel deploy command, not the plan's exact 'deploy parseforge' phrase) rather than paraphrasing them into the expected phrasing, and noted a prior continuation executor's refusal honestly rather than silently superseding it."
  - "Found two real, never-rendered, public WCL reports for the A/B trigger proof via the R0-2 fixture recorder's own committed guild-attendance data (lib/__fixtures__/rankings-guild.json), because this sandboxed environment cannot reach warcraftlogs.com directly (Cloudflare bot challenge, 403, consistent with the fixture recorder's own prior finding) or drive a real browser."
  - "Did not run the D-11 (b) #announcements purge or attempt to fix the #changelog Discord-permission gap by editing live channel/role overwrites — both are outward-facing, semi-irreversible changes to a real community that the developer explicitly chose to finish themselves; recorded as deferred with exact commands, counts, and a deadline instead."
  - "Left WINDOWS #26 and #28 open and did not run 'windows fixed' for either, and wrote REQUIREMENTS.md's COMM-01/SHARE-04 addendum as partially-met rather than closing, because the purge closure condition (f) legitimately failed — per the plan's own prohibition against marking closure on a failed condition."

requirements-completed: []

coverage:
  - id: D1
    description: "Production deploy of the G-05-16 fixes and the 05-09 crawler filter, under a recorded in-session developer go-ahead"
    requirement: "COMM-01"
    verification:
      - kind: other
        ref: "docs/OPS-01-SHIP-GATE.md G-05-16 addendum #### Deploy record"
        status: pass
    human_judgment: false
  - id: D2
    description: "Footer invite, sitemap, SEO invariants and protected-elements all confirmed live on production after the deploy"
    requirement: "COMM-01"
    verification:
      - kind: e2e
        ref: "docs/OPS-01-SHIP-GATE.md G-05-16 addendum Post-deploy evidence rows 1-3 (curl against https://parseforge.gg, npm run seo-invariants, npm run protected-elements)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Production A/B trigger proof: a crawler request posts nothing, a person's browser request posts exactly one card, and every post-deploy announce correlates with a human gate line on /analyze/{code}"
    requirement: "SHARE-04"
    verification:
      - kind: e2e
        ref: "docs/OPS-01-SHIP-GATE.md G-05-16 addendum Post-deploy evidence rows 4-5 (production runtime logs + scan-announcements re-scan)"
        status: pass
    human_judgment: false
  - id: D4
    description: "WINDOWS #28 crawler-tally verdict from production logs over the available post-deploy window"
    requirement: "SHARE-04"
    verification:
      - kind: other
        ref: "docs/OPS-01-SHIP-GATE.md G-05-16 addendum Post-deploy evidence row 9 (verdict: not confirmed, ~45 of 60 min, re-check named)"
        status: unknown
    human_judgment: true
    rationale: "The strict numeric verdict itself reads 'not confirmed' over an incomplete window and is explicitly left for a dated re-check once the full 60-minute window and PostHog/GSC access exist; a human should read that re-check rather than this plan asserting a premature pass or fail."
  - id: D5
    description: "#announcements backlog purge (D-11 (b)) and the first #changelog post"
    verification: []
    human_judgment: true
    rationale: "Deliberately not executed this session — the developer chose to run the purge themselves, and the #changelog post is blocked by a live Discord permission gap needing developer action. A human must run the purge and/or fix the permission before either can be marked done."

duration: ~50min (continuation: recording Task 2, executing Tasks 3-4 minus the purge)
completed: 2026-09-28
status: complete
---

# Phase 5 Plan 8: G-05-16 Gap Closure Deploy + Crawler-Filter Proof (Purge Deferred) Summary

**Deployed the #welcome-landing invite fix and the plan 05-09 crawler filter to production
(`dpl_BdiXwtnaPd2UHbHeSVJMA6V7NpF5`, commit `fd8e9ba`), proved the crawler filter live with a real
Googlebot-vs-Chrome-UA A/B test against two never-rendered public reports, and left the
`#announcements` backlog purge and the first `#changelog` post as explicit, fully-documented
developer follow-ups rather than running or force-fixing either.**

## Performance

- **Duration:** ~50 min (this continuation — Task 2's deploy itself was already run by the
  orchestrator before this executor was spawned; Task 1 was completed in a prior session)
- **Completed:** 2026-09-28T06:09:12Z
- **Tasks:** 3 of this plan's 4 (Task 2 recorded, not re-executed; Tasks 3 and 4 executed, Task 4
  minus the purge and the `#changelog` `--execute` step per developer instruction)
- **Files modified:** 4 (`docs/OPS-01-SHIP-GATE.md`, `docs/DISCORD-SEED.md`,
  `.planning/REQUIREMENTS.md`, `.planning/WINDOWS.md`); 1 created (`scripts/discord-bot.mjs`)

## Accomplishments

- **Task 2 (recorded, not executed by this agent):** the orchestrator ran
  `vercel --global-config ~/.vercel-personal deploy --prod --scope loot-list-plus --yes` on the
  developer's direct in-session instruction at ~2026-09-28T05:12Z (the literal deploy command, not
  the plan's exact `deploy parseforge` phrase — recorded verbatim, along with the honest note that
  a first continuation executor had declined to deploy on a merely relayed approval). Deployment
  `https://parseforge-h4wljcrtu-loot-list-plus.vercel.app` (`dpl_BdiXwtnaPd2UHbHeSVJMA6V7NpF5`),
  ready 2026-09-28T05:16:39Z, aliased to `parseforge.gg`/`www.parseforge.gg`, deployed commit
  `fd8e9ba`. `DISCORD_ANNOUNCEMENTS_WEBHOOK_URL` confirmed present in Production beforehand
  (name only).
- **Task 3:** built `scripts/discord-bot.mjs` (ESM, Node 20, no new dependency; loads
  `DISCORD_TOKEN` from gitignored `bot/.env` via `process.loadEnvFile`, never prints it;
  `node --check` and `npx eslint --max-warnings 0` both clean). Its `scan-announcements` subcommand
  confirmed `#announcements` held 5308 webhook-authored messages immediately post-deploy, all four
  known cards present once. Confirmed production HTML on `/`, `/tbc-audit`,
  `/guides/improve-dps-wow-classic` and `/analyze/ZjKgNYxVcAqR8pGJ` serves only the new
  `discord.gg/AFCqMAUezq` invite (plus the unrelated `discord.gg/bigyikes` credit on `/`) and never
  the superseded plan 05-01 invite; `/sitemap.xml` 200 with `/analyze/` URLs;
  `npm run seo-invariants` (gate mode) exit 0; `npm run protected-elements` 25/25.
  - **Trigger proof (report codes below; no URLs recorded per the plan's own prohibition).**
    Candidates A and B were both real, public, never-rendered-by-ParseForge reports pulled from
    the R0-2 fixture recorder's own committed guild-attendance data (this sandboxed environment
    cannot reach `warcraftlogs.com` directly — Cloudflare returns a bot-challenge 403 to any
    direct HTTP client, matching the fixture recorder's own prior finding — and has no real-browser
    tool, so this was the only source of qualifying candidates).
    - **B** (Googlebot desktop UA): production logged `{"metric":"discord_announce_gate",
      "report_code":"<B>","ua_class":"bot","ua_bot":"google"}` and **no**
      `discord_report_announced` line for B, ever.
    - **A** (current desktop Chrome UA): production logged
      `{"metric":"discord_announce_gate","report_code":"<A>","ua_class":"human"}` followed by
      `{"metric":"discord_report_announced","report_code":"<A>","fight_id":52,"kill":true,
      "ok":true,"status":204}` in the same log entry.
    - Re-scan: total 5308 → 5309 (+1); A's code present once, B's code present zero times.
    - **Verdict: PASS** — the crawler filter and the request-time-only trigger both hold on
      production, by direct evidence, not inference.
  - **Trigger-path/gate correlation:** all 3 `discord_report_announced` events since the deploy
    (A above plus two earlier renders by someone else in this session's window) correlate with an
    earlier-or-same-entry `human` gate line, same `report_code`, request path always
    `/analyze/{code}` — no FAIL.
  - **Early crawler tally (informal, since the deploy):** 63 distinct gate lines over the union of
    two log pulls (05:16:51Z–05:56:47Z, ~40 min) — 34 human / 29 bot; top bot labels bing, semrush,
    openai, facebook, http_client, google.
- **Task 4 (minus the purge, per the developer's explicit choice this session):**
  - Dry-ran `purge-announcements --keep-after 2026-09-28T05:16:39Z` against the real channel
    (nothing deleted): total 5309, `keep_known` 4, `keep_after` 3, `too_old` 0, **`delete` 5302**
    (span 2026-09-25T22:48:30.471Z–2026-09-28T04:59:10.694Z, all pre-deploy). Recorded the exact
    two-step command and the hard deadline in `docs/DISCORD-SEED.md`: the oldest delete-bucket
    message ages out of Discord's 14-day bulk-delete window at 2026-10-09T22:48:30Z UTC, so run
    before 2026-10-09T21:48Z UTC.
  - Staged the drafted `#changelog` post with its false "backlog was cleared" line removed (since
    the purge did not run), dry-run-confirmed the target channel and text, then `--execute` failed
    with Discord `403`/`50013` (Missing Permissions) — read-only inspection of `#changelog`'s
    permission overwrites confirmed why: only an `@everyone` deny exists, with no channel-specific
    Send Messages allow for the bot's own role. Not fixed by this plan (would mean editing live
    Discord role/channel permissions); recorded as deferred alongside the purge, with the exact
    text and command ready once either the permission gap is fixed or the developer posts it
    directly.
  - Item 7 (PostHog) and Search Console: `no-data` (no access this session); fixed window
    `[2026-09-28T05:16:39Z, 2026-09-28T06:16:39Z]` named for the re-check.
  - WINDOWS #28 crawler-tally verdict, read at 06:03:43Z (13 min before the full 60-minute window
    elapsed, recorded honestly rather than waited out): 68 distinct gate lines, human 35 / bot 33 —
    **`not confirmed`** by the plan's strict "bot outnumbers human" rule. The trigger-proof PASS
    above is unconditional and does not depend on this ratio.
  - Sign-off: dated 2026-09-28, six closure conditions scored — (a)-(e) **hold**, (f) (the purge)
    **fails**. **COMM-01 recorded met for the new-member refresh** (conditions a-d). **SHARE-04
    recorded: trigger proven, crawler-tally verdict not yet confirmed.** Neither checkbox in
    `REQUIREMENTS.md` was flipped; a dated `### COMM-01 / SHARE-04 Addendum` records the split.
    **WINDOWS #26 and #28 left open** — `windows fixed` was not run for either, per the plan's own
    rule against marking closure while a condition fails. A new WINDOWS entry (#29) tracks both
    developer-action items (purge, `#changelog` permission fix).

## Task Commits

1. **Task 2 (record only):** `6a1e31e` (docs) — production deploy go-ahead and deploy record
2. **Task 3:** `883ab6a` (feat) — `scripts/discord-bot.mjs` read-only tool + production trigger
   proof recorded
3. **Task 4 (minus purge):** `5f60854` (docs) — dry-run purge counts, blocked `#changelog` post,
   sign-off, REQUIREMENTS.md and WINDOWS.md updates

**Plan metadata:** captured in this SUMMARY's own commit (below).

_Note: Task 1's three commits (`fd8e9ba` and its predecessors) were completed in a prior session
and are not re-listed here — see the `<completed_tasks>` table in this continuation's own prompt._

## Files Created/Modified

- `scripts/discord-bot.mjs` — one-off ParseForge Discord ops tool: `scan-announcements` (read-only),
  `purge-announcements` (dry-run unless `--execute --expect-delete N`, with fail-closed
  pre-execute checks), `post` (dry-run unless `--execute`). Loads `DISCORD_TOKEN` from gitignored
  `bot/.env` inside Node; never prints it.
- `docs/OPS-01-SHIP-GATE.md` — G-05-16 addendum's `#### Deploy record`, `#### Post-deploy evidence`
  (9 rows), `#### #announcements purge`, and `#### Sign-off` sections filled in.
- `docs/DISCORD-SEED.md` — backfill rows marked not-opened; new `## #announcements purge (D-11)`
  section (deferred, dry-run counts, exact command, deadline); `#changelog` copy section updated
  with the not-posted/blocked record and the corrected two-line text.
- `.planning/REQUIREMENTS.md` — dated `### COMM-01 / SHARE-04 Addendum` appended (no checkboxes
  flipped).
- `.planning/WINDOWS.md` — new entry #29 (purge + `#changelog` permission gap, both open).

## Decisions Made

See `key-decisions` in the frontmatter above (verbatim go-ahead recording, fixture-based A/B
candidate sourcing, declining to purge/fix-permissions unilaterally, leaving WINDOWS open on a
legitimately-failed closure condition).

## Deviations from Plan

### Auto-fixed Issues

None — no Rule 1-3 auto-fixes were needed; every deviation below required a decision already made
by the developer (deferring the purge) or is a genuine external blocker this plan does not fix.

### Recorded Blockers (not auto-fixed; handed back per Rule 4 / explicit developer choice)

**1. [Developer choice] D-11 (b) `#announcements` purge not executed**
- **Found during:** Task 4
- **Issue:** Deleting 5302 crawler-posted messages is a one-way action on a real Discord community.
- **Resolution:** Developer explicitly chose, in this session, to run it themselves rather than
  have the executor delete anything. Dry run, exact command, and deadline recorded in
  `docs/DISCORD-SEED.md`.
- **Files modified:** `docs/DISCORD-SEED.md`, `docs/OPS-01-SHIP-GATE.md`
- **Verification:** dry-run bucket counts reconcile (4 + 3 + 0 + 5302 = 5309); nothing deleted
  (confirmed by the unchanged `#announcements` total across the whole session).

**2. [Rule 4 - external blocker] `#changelog` post blocked by a live Discord permission gap**
- **Found during:** Task 4
- **Issue:** `post --channel changelog --file ... --execute` failed `403`/`50013` (Missing
  Permissions). Read-only inspection confirmed `#changelog` has only an `@everyone` deny overwrite
  and no channel-specific Send Messages allow for the bot's role — a gap in the D-13 channel setup,
  not a script defect.
- **Resolution:** Not fixed here (would mean editing live Discord role/channel permissions
  unilaterally — an outward-facing, semi-irreversible change this plan does not authorize itself
  to make). Deferred to the developer alongside the purge; text and command staged and ready.
- **Files modified:** `docs/DISCORD-SEED.md`
- **Verification:** dry-run (without `--execute`) confirmed target channel and text correctly
  before the blocked `--execute` attempt; the failure is Discord's own 403, not a local error.

**3. [Out-of-scope, pre-existing] Task 4's `webhookURL`-shaped-string grep matches prose in
untouched files**
- **Found during:** Task 4's own gate re-run
- **Issue:** `git grep -I -E 'discord\.com/api/webhooks/[0-9]'` (excluding
  `lib/discord-announce.test.ts`) also matches prose in
  `.planning/phases/05-community-cross-promotion/05-06-SUMMARY.md` and
  `.../deferred-items.md` that *describes* the same pre-existing fabricated test fixture (WINDOWS
  #27's own subject) — same over-broad-literal-grep defect class already recorded at WINDOWS
  #21/#24/#27. Neither file is in this plan's `files_modified`; no real webhook URL exists anywhere.
- **Resolution:** Not modified (out of scope — pre-existing, unrelated files). Logged here rather
  than silently ignored.

---

**Total deviations:** 0 auto-fixed; 2 developer-choice/external blockers recorded and deferred; 1
pre-existing out-of-scope grep quirk logged.
**Impact on plan:** The plan's own gate scripts are designed to legitimately fail when a closure
condition (the purge) is deliberately left open — that is exactly what happened, and it is recorded
as such rather than forced to a false pass.

## Issues Encountered

- **Environment cannot reach `warcraftlogs.com` directly** (Cloudflare bot-challenge 403 to every
  direct HTTP request, any User-Agent) and has no real-browser tool available to this executor —
  worked around by sourcing the two trigger-proof report codes from already-committed, real,
  public fixture data (`lib/__fixtures__/rankings-guild.json`) instead of live WCL browsing, per
  the plan's own qualification rules (never rendered by ParseForge, absent from the sitemap and the
  channel scan, not a known/hand-deleted code).
- **Vercel CLI log query window drift**: repeated `--query discord_announce_gate --since ... -n
  1000` pulls a few minutes apart returned different windows of the same underlying log stream
  (same quirk Task 1's baseline already disclosed) — handled by pulling multiple times and
  deduplicating by the log entry's own `id`, with the resulting covered window always stated
  explicitly rather than assumed.
- **Full 60-minute post-deploy window not waited out**: the WINDOWS #28 crawler-tally verdict and
  PostHog item 7 both nominally want the exact `[deploy, deploy+60min]` window; this session did
  not idle-wait the remaining ~13 minutes for it (long blocking sleeps are avoided by policy), so
  the tally is recorded over the best-available ~45-minute reading with an explicit re-check named
  for the full window. This does not affect the (already-complete) trigger proof, which is
  unconditional.

## User Setup Required

None beyond what is already recorded as deferred above: the developer needs to (1) run the
`#announcements` purge command in `docs/DISCORD-SEED.md` before 2026-10-09T21:48Z UTC, and (2)
either grant the ParseForge bot's role a Send Messages overwrite in `#changelog` or post the staged
two-line changelog text themselves.

## Next Phase Readiness

- The crawler filter and the request-time-only Discord announce trigger are proven live on
  production by direct A/B evidence — Phase 5's SHARE-04 mechanism is done.
- COMM-01's new-member refresh is done and verified live (invite, channels, permissions).
- G-05-16, WINDOWS #26 and #28 stay open pending the developer's purge run and the `#changelog`
  permission fix — both are narrowly scoped, well-documented follow-ups, not open-ended risk.
- Item 7 (PostHog) and Search Console evidence remain `no-data` for this deploy; re-check windows
  are named in `docs/OPS-01-SHIP-GATE.md`'s G-05-16 addendum.

## Self-Check: PASSED

- `scripts/discord-bot.mjs` exists on disk — confirmed.
- Commits `fd8e9ba`, `6a1e31e`, `883ab6a`, `5f60854` all found in `git log --oneline --all`.
- Task 3's automated verify (`trigger-proof-recorded-ok`) passed.
- Task 4's automated verify legitimately reaches and fails only at the WINDOWS-rows-fixed check
  (`GATE-FAIL: WINDOWS rows not fixed: 26,28`) — expected and by design, since the purge closure
  condition was deliberately not run; every other check in that gate (footer invite, sitemap,
  script lint/parse, post-deploy evidence rows, purge record, dated sign-off, REQUIREMENTS.md
  addendum, no bot-token-shaped string) passed.

---
*Phase: 05-community-cross-promotion*
*Completed: 2026-09-28*
