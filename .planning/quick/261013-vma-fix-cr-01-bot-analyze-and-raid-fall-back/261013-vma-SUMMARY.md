---
phase: quick-261013-vma
plan: 01
subsystem: bot
tags: [discord-bot, cr-01, fight-selection, accuracy]
requires: []
provides:
  - "pickDefaultFight / describeFightPick shared helper (bot/src/commands/pick-fight.ts)"
  - "fight_pick field on command_run logs (explicit | last_kill | last_pull)"
affects:
  - bot/src/commands/raid.ts
  - bot/src/commands/analyze.ts
tech-stack:
  added: []
  patterns:
    - "Single shared fight-selection helper; handlers hold no selection logic"
    - "Pick note disclosed on success and error replies"
key-files:
  created:
    - bot/src/commands/pick-fight.ts
  modified:
    - bot/src/commands/raid.ts
    - bot/src/commands/analyze.ts
    - bot/src/commands.test.ts
    - docs/DISCORD.md
decisions:
  - "No URL-parser change: fight=last and a bare link both reach the bot as fightId undefined and want the same behaviour, so the bot treats undefined as 'pick for me'. Both parsers stay byte-for-byte equivalent and the site is untouched."
  - "Did not adopt the review's alternative of refusing when a source is given without a fight (see below)."
metrics:
  duration: "~6 minutes"
  completed: 2026-10-13
status: complete
actuals:
  tokens: 14000
  tasks: 2
  commits: 2
---

# Phase quick-261013-vma Plan 01: Fix CR-01 (bot /analyze and /raid fall back to the last kill) Summary

Bot `/analyze` and `/raid` now resolve a bare link or `#fight=last` to the report's last kill (highest fight id with `kill === true`), falling back to the last pull only when the report has no kills, and every reply where the bot chose the fight carries one italic line naming the fight, its id and why.

## What was done

- **Task 1 (tracer, 0503421):** new `bot/src/commands/pick-fight.ts` with `pickDefaultFight(fights)` (single pass by highest id, no sort, no mutation, ES2022-safe, `kill` must be strictly `true`) and `describeFightPick(pick)` (exact one-line copy, fight name through `sanitizeForPublic`, whitespace collapsed so the note can never contain a newline). `/raid` wired to it, with the pick note on success (`{ ...embed, content }`) and on error (`note\nerror`). `fight_pick` added to the `command_run` ok and api_error logs.
- **Task 2 (5062883):** `/analyze` wired the same way on both paths (player analysis, and the no-source raid-overview fallback where the pick note goes on the line above the unchanged "No player source specified in URL" copy). Documented `fight_pick` in `docs/DISCORD.md`.

## Decisions

- **Parser unchanged.** `lib/url-parser.ts` and `bot/src/util/parse-url.ts` have no diff, so the "port any change to both" invariant holds, the root test pinning `fight=last` is unaffected, and the bot gains no import from the site's `lib/` (D-02).
- **Planner's note, not adopted: "refuse when a player (source) is given but no fight".** The review offered this as an alternative. It was deliberately not adopted. WCL source ids are report-wide actor ids, so the player identity carries over to the picked fight. `/api/analyze` already returns 404 "Player not found in fight" when that player was not in the picked fight, and the pick note now precedes that error, so the member sees which fight was tried. Covered by the test "when the picked fight does not contain the player, the error reply names the fight that was tried".

## Verification and gate output

| Gate | Result |
|------|--------|
| Bot baseline before | `Tests 130 passed (130)` (11 files) |
| After Task 1 | `Tests 143 passed (143)`, `npx tsc --noEmit` clean |
| After Task 2 (final) | `Test Files 11 passed (11)`, `Tests 150 passed (150)`, `npx tsc --noEmit` clean |
| RED confirmed first | Task 1: module missing, then 5 /raid handler tests failing once helper existed. Task 2: 6 /analyze tests failing before wiring. |
| `grep -v '^\s*//' raid.ts \| grep -c 'fights\[0\]'` | `0` |
| `grep -v '^\s*//' analyze.ts \| grep -c 'fights\[0\]'` | `0` |
| `grep -c pickDefaultFight raid.ts` / `analyze.ts` | `2` / `2` |
| `grep -c sanitizeForPublic pick-fight.ts` | `3` |
| `grep -c 'No player source specified in URL — showing raid overview instead.' analyze.ts` | `1` (copy kept) |
| `grep -c fight_pick docs/DISCORD.md` | `1` |
| `git diff --name-only 81688f1 -- lib app bot/src/util/parse-url.ts bot/railway.json bot/Dockerfile` | empty |
| `git diff --name-only 81688f1 HEAD` | the 5 owned files only |

Root `tsc`/`vitest` (471) were not rerun: nothing under `lib/`, `app/` or root config was touched, and both exclude `bot/`.

New tests: helper unit tests (8), /raid handler tests (bare, fight=last, no-kill, explicit, error path, no_fights; the old first-fight test was rewritten), /analyze handler tests (7), plus a no-`content` assertion on the explicit-fight tracer test. Net +20 tests.

## Deviations from Plan

None - plan executed exactly as written. Minor additions inside the plan's scope: `no_fights` handler tests for both commands (protecting the retained empty-list reply), and the pick note collapses whitespace in the fight name so the "no newline" guarantee holds for any name.

## Known Stubs

None.

## Threat Flags

None. No new endpoints, auth paths or trust boundaries. T-q261013-01/02/03 mitigations are implemented and tested (last-kill selection, `sanitizeForPublic` on the fight name, fixed-value `fight_pick` log field).

## Reminder

Nothing was deployed. The bot fix is not live until the Railway service is redeployed, which needs the user's confirmation.

## Self-Check: PASSED

- FOUND: bot/src/commands/pick-fight.ts
- FOUND commits: 0503421, 5062883
