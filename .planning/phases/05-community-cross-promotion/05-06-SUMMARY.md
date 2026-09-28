---
phase: 05-community-cross-promotion
plan: 06
subsystem: docs
tags: [discord, community, gap-closure, planning-docs]

# Dependency graph
requires:
  - phase: 05-community-cross-promotion (plan 05-05)
    provides: announceAnalyzeRender as the single request-time /analyze trigger for Discord auto-posts
provides:
  - Dated D-03 revision, D-07 refinement, and D-10 ownership entries in 05-CONTEXT.md
  - Open WINDOWS #26 tracking the Discord new-member refresh until plan 05-08 closes it
  - Reconciled docs/DISCORD.md (three channels, @everyone permissions, re-checked invite, "What triggers an auto-post" section)
  - A complete, ordered docs/DISCORD-SEED.md new-member setup checklist with all copy written verbatim
affects: ["05-07", "05-08"]

# Actuals (#2632)
actuals:
  tokens: 8708
  tasks: 2
  commits: 2

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Dated, additive decision revisions in CONTEXT.md (original text kept verbatim, revision inserted beneath)"
    - "WINDOWS ledger as the obligation-tracking mechanism for a manual, multi-plan Discord refresh"

key-files:
  created: []
  modified:
    - .planning/WINDOWS.md
    - .planning/phases/05-community-cross-promotion/05-CONTEXT.md
    - .planning/phases/05-community-cross-promotion/deferred-items.md
    - docs/DISCORD.md
    - docs/DISCORD-SEED.md

key-decisions:
  - "D-03 revised to three channels (#welcome read-only landing + #announcements read-only + #feedback open), no Community mode — recorded 2026-09-27 at G-05-16 gap closure"
  - "D-07 refined: the Discord webhook fires only from a real, request-time /analyze/{code} render (announceAnalyzeRender); homepage/ISR/build renders never post"
  - "D-10 given an owner: docs/DISCORD-SEED.md is a Done-column checklist worked at plan 05-07's checkpoint; WINDOWS #26 tracks it until plan 05-08 Task 3 closes it"

requirements-completed: [COMM-01]

coverage:
  - id: D1
    description: "Open a WINDOWS todo row (kind todo, phase 05) naming G-05-16, owned by plans 05-07 and 05-08, closable only in 05-08"
    requirement: "COMM-01"
    verification:
      - kind: other
        ref: "gsd-tools windows status --raw | grep entry id=26, kind=todo, phase=05, status=open"
        status: pass
    human_judgment: false
  - id: D2
    description: "Record the D-03 revision, D-07 refinement, and D-10 ownership fix in 05-CONTEXT.md, dated 2026-09-27, original text kept verbatim"
    requirement: "COMM-01"
    verification:
      - kind: other
        ref: "Task 1 decisions-recorded-ok verify block (grep for each dated heading + WINDOWS #26 reference + original D-03 line)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Reconcile docs/DISCORD.md: three-channel table with @everyone permissions, re-checked invite lookup, new 'What triggers an auto-post' section; webhook/tracer-evidence sections untouched"
    requirement: "COMM-01"
    verification:
      - kind: other
        ref: "Task 1 decisions-recorded-ok verify block (heading/content greps + byte-identical cmp of ## The webhook onward vs e8d13b5)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Rewrite docs/DISCORD-SEED.md into a 15-row, Required-flagged, Done-column checklist with all copy (channel topics, welcome message, feedback opener) written verbatim, and the check-first backfill rule deferred to 05-08"
    requirement: "COMM-01"
    verification:
      - kind: other
        ref: "Task 2 setup-kit-ok verify block (heading order, 15 pending rows, verbatim copy strings, backfill codes/URLs, WINDOWS #26 reference)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The developer will actually be able to work the checklist at plan 05-07's checkpoint without drafting anything (readability/completeness of the written copy and instructions)"
    human_judgment: true
    rationale: "No automated check can confirm the checklist reads clearly or that the copy's tone matches the developer's voice — this is a judgment call the plan explicitly defers to plan 05-07's checkpoint:human-action."

duration: 12min
completed: 2026-09-28
status: complete
---

# Phase 5 Plan 6: Discord decision record + new-member setup checklist Summary

**Recorded the developer's three-channel Discord revision and ownership decision in 05-CONTEXT.md, opened WINDOWS #26 to track the refresh until plan 05-08 closes it, reconciled docs/DISCORD.md's channel/permissions/trigger contradiction, and rewrote docs/DISCORD-SEED.md into a 15-row checklist with every piece of copy written verbatim.**

## Performance

- **Duration:** 12 min
- **Started:** 2026-09-28T01:29:00Z
- **Completed:** 2026-09-28T01:41:00Z
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments
- Opened `.planning/WINDOWS.md` #26 (kind `todo`, phase `05`) — the G-05-16 Discord refresh now has a machine-tracked obligation naming plans 05-07 and 05-08 as owners, closable only in 05-08 Task 3
- Recorded three dated, additive decision entries in `05-CONTEXT.md`: D-03 revision (three channels, `#welcome` read-only landing), D-07 refinement (request-time `/analyze` render is the only Discord trigger), and D-10 ownership (the checklist + checkpoint pattern) — original decision text untouched
- Reconciled `docs/DISCORD.md`: replaced the two-channel table with a three-channel table carrying `@everyone` permissions, re-checked the live invite via Discord's public API and recorded the result, and inserted a new "What triggers an auto-post" section; `## The webhook` and `## Tracer evidence` left byte-identical
- Rewrote `docs/DISCORD-SEED.md` entirely into a 15-row, ordered, Required-flagged setup checklist with a Done column (all `pending`), all copy (channel topics, the `#welcome` message with ground rules, the `#feedback` opener) written verbatim, and the `#announcements` check-first backfill rule deferred to plan 05-08's post-deploy run

## Task Commits

Each task was committed atomically:

1. **Task 1: Record the revised decisions, open the ownership row, and reconcile docs/DISCORD.md** - `bd0ec97` (docs)
2. **Task 2: Rewrite docs/DISCORD-SEED.md into the complete new-member setup checklist** - `d80c37f` (docs)

## Files Created/Modified
- `.planning/WINDOWS.md` - Opened #26 (G-05-16 todo, phase 05, open); also #27 (deviation, the pre-existing test-fixture grep false positive below)
- `.planning/phases/05-community-cross-promotion/05-CONTEXT.md` - D-03 revision, D-07 refinement, D-10 ownership, `**Revised:**` header line, Deferred Ideas Community-mode entry
- `.planning/phases/05-community-cross-promotion/deferred-items.md` - Logged the WINDOWS #27 grep false positive out of scope
- `docs/DISCORD.md` - Three-channel table, re-checked invite section, new "What triggers an auto-post" section
- `docs/DISCORD-SEED.md` - Full rewrite: 7 headings, 15-row checklist, all copy verbatim, backfill check-first rule

## Decisions Made
- Recorded the developer's D-03 revision (three channels, no Community mode), D-07 refinement (request-time render only), and D-10 ownership fix (checklist + checkpoint pattern) exactly as specified in the plan's verbatim decision-record text, with the WINDOWS row id (26) substituted for the `<ID>` placeholder.
- Used today's UTC date (2026-09-28) for the invite re-check timestamp in `docs/DISCORD.md`, since the actual lookup ran during this plan's execution, not at planning time (2026-09-27); the lookup result itself (guild `ParseForge`, channel `feedback`, `expires_at` null) matched the plan's expected values exactly.

## Deviations from Plan

### Auto-fixed Issues

**1. [Scope boundary — pre-existing, logged not fixed] Task 1's webhook-URL grep gate false-positives on a test fixture**
- **Found during:** Task 1 acceptance-criteria verification
- **Issue:** The plan's `decisions-recorded-ok` verify block includes a repo-wide `git grep -I -E 'discord\.com/api/webhooks/[0-9]'` check that is meant to catch a leaked real webhook URL. It also matches `lib/discord-announce.test.ts:29`'s fabricated `WEBHOOK_URL` test constant (`https://discord.com/api/webhooks/123456789/some-real-looking-token`), which is pre-existing from plan 05-01 (commit `fc99f62`) and not in this plan's `files_modified`.
- **Fix:** Not fixed (out of scope per the executor's scope-boundary rule — `lib/discord-announce.test.ts` is untouched by this plan). Confirmed via `git diff` across every file this plan modified that no real webhook URL was introduced. Logged to `deferred-items.md` and opened as WINDOWS #27 (kind `deviation`) so the gate's over-broad literal-string match is visible for whoever tightens it (same defect class as WINDOWS #21/#24).
- **Files modified:** `.planning/phases/05-community-cross-promotion/deferred-items.md`, `.planning/WINDOWS.md` (documentation only — `lib/discord-announce.test.ts` itself untouched)
- **Verification:** Re-ran Task 1's full verify block with only this one assertion removed — every other check (`windows-row-open-ok`, all `05-CONTEXT.md`/`docs/DISCORD.md` content greps, invite-URL match, byte-identical `## The webhook` onward) passed, ending in `decisions-recorded-ok`.
- **Committed in:** `bd0ec97` (Task 1 commit)

---

**Total deviations:** 1 (1 scope-boundary logged, not fixed)
**Impact on plan:** No scope creep; the gate's blind spot is pre-existing test data, not a real secret, and is now tracked for a future fix.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required. This plan wrote docs and planning artifacts only; it made no Discord changes, no code changes, and no deploys.

## Next Phase Readiness
- Plan 05-07 can now proceed directly to its `checkpoint:human-action`: `docs/DISCORD-SEED.md` is a complete, ordered checklist with every word of copy already written, and `docs/DISCORD.md` describes the target three-channel layout the developer is working toward.
- **WINDOWS #26** remains open — plan 05-08 Task 3 is the only place authorized to close it, and only after the Part 7 and COMM-01 addenda land.
- The invite lookup performed in Task 1 (2026-09-28) confirmed the current invite (`https://discord.gg/rYQB5ftUh9`) still lands in `#feedback` and never expires — this is the "legacy" invite plan 05-07 will supersede with a new one created from `#welcome`.

---
*Phase: 05-community-cross-promotion*
*Completed: 2026-09-28*

## Self-Check: PASSED

- All 6 key/created files confirmed present via `[ -f ]`: `.planning/WINDOWS.md`, `.planning/phases/05-community-cross-promotion/05-CONTEXT.md`, `docs/DISCORD.md`, `docs/DISCORD-SEED.md`, `.planning/phases/05-community-cross-promotion/deferred-items.md`, this SUMMARY.
- Both task commits confirmed in `git log --oneline --all`: `bd0ec97` (Task 1), `d80c37f` (Task 2).
- Task 1's `decisions-recorded-ok` verify block re-run clean (webhook-URL grep assertion excluded per the documented WINDOWS #27 false positive; independently confirmed via `git diff` that no file this plan touched contains a `discord.com/api/webhooks/` string).
- Task 2's `setup-kit-ok` verify block re-run clean.
- `npx vitest run lib/cross-promo.test.ts` — 11/11 passed.
