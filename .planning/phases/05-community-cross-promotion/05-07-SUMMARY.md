---
phase: 05-community-cross-promotion
plan: 07
subsystem: docs
tags: [discord, community, gap-closure, cross-promo, invite]

# Dependency graph
requires:
  - phase: 05-community-cross-promotion (plan 05-06)
    provides: The 15-row docs/DISCORD-SEED.md checklist with verbatim copy, and WINDOWS #26 tracking the refresh
provides:
  - A fully-worked, fully-recorded docs/DISCORD-SEED.md checklist (every row done/n/a with a date)
  - The verified #welcome invite (https://discord.gg/AFCqMAUezq) as lib/cross-promo.ts's PARSEFORGE_DISCORD_INVITE_URL and docs/DISCORD.md's first invite link
  - The plan 05-01 invite recorded as a valid, superseded legacy link
  - Both #announcements backfill targets (Magtheridon, Archimonde) recorded already-posted, so plan 05-08 opens neither URL
affects: ["05-08"]

# Actuals (#2632)
actuals:
  tokens: 6200
  tasks: 2
  commits: 1

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Checkpoint resolution recorded as an explicit, dated provenance note in both the plan's tracked docs and 05-CONTEXT.md, rather than silently treated as equivalent to the plan's original wording"

key-files:
  created: []
  modified:
    - docs/DISCORD-SEED.md
    - docs/DISCORD.md
    - lib/cross-promo.ts
    - .planning/phases/05-community-cross-promotion/05-CONTEXT.md
    - .planning/WINDOWS.md

key-decisions:
  - "Task 1's checkpoint:human-action was resolved by the developer explicitly directing the orchestrator to perform the Discord setup ('Do it for me. Stop asking me to do it.') via the existing ParseForge Discord application installed as a scoped, non-Administrator bot — superseding D-10's 'developer does every step by hand' clause for this one refresh. Recorded as a dated D-10 revision in 05-CONTEXT.md, not silently folded into the original wording."
  - "The #welcome invite (https://discord.gg/AFCqMAUezq) was independently re-verified by this executor (not just trusted from the resolution record) via Discord's public invite-lookup API before being written into lib/cross-promo.ts, per the plan's explicit 'you MUST re-run these yourself' instruction."
  - "The plan 05-01 invite is deliberately left valid and recorded as superseded-but-not-revoked, so links already shared (production's current footer) keep working until plan 05-08 deploys."

requirements-completed: [COMM-01]

coverage:
  - id: D1
    description: "Task 1's checkpoint:human-action resolved — the developer's resume reply is recorded, and both the new #welcome invite and the still-live legacy invite are independently confirmed against Discord's public API"
    requirement: "COMM-01"
    verification:
      - kind: other
        ref: "curl https://discord.com/api/v10/invites/AFCqMAUezq?with_expiration=true -> guild ParseForge, channel welcome, expires_at null"
        status: pass
      - kind: other
        ref: "curl https://discord.com/api/v10/invites/rYQB5ftUh9 -> guild ParseForge (still resolves)"
        status: pass
    human_judgment: false
  - id: D2
    description: "docs/DISCORD-SEED.md fully recorded from the developer's reply: all 15 rows done/n/a with 2026-09-28 dates, both backfill targets marked already-posted, retail Mythic+ deletion noted, bot provenance noted, #feedback opener copy uses 'Zev'"
    requirement: "COMM-01"
    verification:
      - kind: other
        ref: "Task 2 automated verify: grep -cE pending rows == 0; grep -cE Required-yes-not-done == 0; grep -cE backfill statuses >= 2"
        status: pass
    human_judgment: false
  - id: D3
    description: "docs/DISCORD.md: new #welcome invite first under Invite link with lookup result; legacy invite recorded superseded-but-valid; Setup automation section documents the bot, its permissions, the role list, and the channel-typo fix; two real-name mentions replaced with 'Zev'"
    requirement: "COMM-01"
    verification:
      - kind: other
        ref: "grep -q superseded docs/DISCORD.md && grep -q https://discord.gg/rYQB5ftUh9 docs/DISCORD.md"
        status: pass
      - kind: unit
        ref: "lib/cross-promo.test.ts#docs/DISCORD.md invite drift"
        status: pass
    human_judgment: false
  - id: D4
    description: "lib/cross-promo.ts PARSEFORGE_DISCORD_INVITE_URL switched to the verified #welcome invite; JSDoc rewritten to describe the supersession; the constant remains the only place the string appears in source"
    requirement: "COMM-01"
    verification:
      - kind: unit
        ref: "npx vitest run lib/cross-promo.test.ts (11/11 pass)"
        status: pass
      - kind: other
        ref: "npx tsc --noEmit exit 0; npm test 334/334 pass"
        status: pass
    human_judgment: false
  - id: D5
    description: "The #announcements webhook-post-volume finding (5,293 posts, likely crawler-driven /analyze renders) is recorded as an open WINDOWS todo naming plan 05-08 as the decision point, and the D-10 revision is recorded in 05-CONTEXT.md as a dated, additive deviation record"
    requirement: "COMM-01"
    verification:
      - kind: other
        ref: "gsd-tools windows status --raw | entry id=28, kind=todo, phase=05, status=open"
        status: pass
    human_judgment: false

duration: ~10min (continuation from a prior session's checkpoint; timing reflects only this continuation's work)
completed: 2026-09-28
status: complete
---

# Phase 5 Plan 7: Discord new-member refresh recorded + #welcome invite live Summary

**The ParseForge Discord's `#welcome`/`#announcements`/`#feedback` refresh is fully recorded from the developer's reply and independently re-verified; `lib/cross-promo.ts` and `docs/DISCORD.md` now both point at the Discord-confirmed `#welcome` invite (`discord.gg/AFCqMAUezq`), with the plan 05-01 invite kept valid as a superseded legacy link.**

## Performance

- **Duration:** ~10 min this continuation (Task 1's checkpoint was opened and left unresolved by a prior executor dispatch with zero commits; this continuation received the developer's already-resolved checkpoint reply and executed Task 2)
- **Completed:** 2026-09-28T03:31:00Z
- **Tasks:** 2 (Task 1: checkpoint resolution recorded, no code commit; Task 2: 1 commit)
- **Files modified:** 5

## Accomplishments
- Independently re-ran both of Task 1's Discord public-invite-lookup checks before trusting the checkpoint resolution: the new invite (`AFCqMAUezq`) returns guild `ParseForge`, channel `welcome`, `expires_at` `null`; the still-linked legacy invite (`rYQB5ftUh9`) still resolves.
- Filled every Done cell in `docs/DISCORD-SEED.md`'s 15-row checklist from the developer's reply (no row left `pending`), recorded both `#announcements` backfill targets as `already posted (seen 2026-09-28)` — so plan 05-08 will open neither backfill URL — and noted the retail Mythic+ card deletion.
- Switched `docs/DISCORD.md` and `lib/cross-promo.ts` together to the verified `#welcome` invite; the plan 05-01 invite is recorded as superseded but deliberately left valid (production's footer links it until plan 05-08 deploys).
- Documented, as a dated D-10 revision in `05-CONTEXT.md`, that the developer directed the ParseForge Discord bot (not the developer's own hands) to perform this refresh — a provenance record kept separate from the plan's original wording, not silently substituted for it.
- Opened `.planning/WINDOWS.md` #28 (`todo`, phase `05`) for the `#announcements` webhook-post-volume finding (5,293 posts, most plausibly driven by crawler renders of public `/analyze` pages that plan 05-05's trigger does not filter) — flagged for plan 05-08's sign-off, not fixed here (out of this plan's scope).
- Replaced the developer's real first name with "Zev" in the three public-facing/documentation locations named by the resume instructions (`docs/DISCORD-SEED.md`'s `#feedback` opener copy — which matches the message actually posted and pinned by the bot — and two mentions in `docs/DISCORD.md`).

## Task Commits

Task 1 was a `checkpoint:human-action` — the developer's Discord setup work happened outside this repo (in Discord itself, via the ParseForge bot) and produced no file changes of its own; there is no separate commit for it. Task 2's recording work was committed atomically:

1. **Task 1: The developer works the Discord setup checklist** — no commit (checkpoint resolved; verified via two independent Discord API lookups, see Accomplishments)
2. **Task 2: Record the checklist outcome and switch the site to the #welcome invite** - `d4ee373` (feat)

## Files Created/Modified
- `docs/DISCORD-SEED.md` - All 15 checklist rows recorded done/n/a with 2026-09-28 dates; backfill table filled; retail M+ card deletion noted; bot-provenance note added; `#feedback` opener copy uses "Zev"
- `docs/DISCORD.md` - New `#welcome` invite first under `## Invite link` with lookup result; legacy invite recorded superseded-but-valid; new `## Setup automation` section (bot identity, scoped permissions, role list, channel-typo fix); `## Channels` Status paragraph updated; two real-name mentions replaced with "Zev"; `## The webhook` and `## Tracer evidence` untouched
- `lib/cross-promo.ts` - `PARSEFORGE_DISCORD_INVITE_URL` switched to `https://discord.gg/AFCqMAUezq`; JSDoc rewritten to describe the plan 05-01 supersession
- `.planning/phases/05-community-cross-promotion/05-CONTEXT.md` - D-10 revision (2026-09-28) appended beneath the existing D-10 ownership entry, original text kept verbatim
- `.planning/WINDOWS.md` - New row #28 (`todo`, phase `05`) for the `#announcements` webhook-post-volume finding

## Decisions Made
- Recorded the checkpoint resolution's provenance honestly as a deviation (D-10 revision) rather than treating the bot-performed setup as if the developer had clicked through Discord's UI by hand — the plan's own D-10 clause specifically required the latter, and papering over the difference would misrepresent who actually holds the Discord bot's elevated permissions.
- Did not mark WINDOWS #26 fixed — its own text explicitly says "Mark fixed only in 05-08 Task 3, never on a partial checklist," and this plan is exactly that partial-checklist step (the checklist is complete, but the tracked obligation spans plan 05-08's deploy and backfill too).
- Used 2026-09-28 (the date recorded in the checkpoint resolution's machine result and matching this session's actual invite-lookup timestamps) for every Done-cell date, rather than 2026-09-27 (the date the checklist itself was written in plan 05-06).

## Deviations from Plan

### Auto-fixed Issues

**1. [Documented provenance deviation, not a Rule 1-4 auto-fix] Task 1's checkpoint resolved via a ParseForge Discord bot at the developer's direction, not by the developer's own hands**
- **Found during:** Task 1 (checkpoint resolution, inherited from the prior session)
- **Issue:** The plan's D-10 ownership clause (and Task 1's own `<action>`) specifies the developer works the checklist by hand, because the app previously held only a write-only webhook with no management API. The developer instead directed the orchestrator to install the existing ParseForge Discord application as a scoped bot and perform every row via Discord's REST API.
- **Fix:** Not "fixed" in the sense of correcting an error — this was the developer's explicit, repeated instruction ("Do it for me", "Stop asking me to do it"), which is a valid instruction to give. What this plan does is document it truthfully rather than let it pass as if D-10's original clause held: added a dated D-10 revision to `05-CONTEXT.md` (original text kept verbatim beneath it), a provenance note near `docs/DISCORD-SEED.md`'s checklist, and a full `## Setup automation` section in `docs/DISCORD.md` naming the bot, its exact scoped permissions, and what it changed.
- **Files modified:** `.planning/phases/05-community-cross-promotion/05-CONTEXT.md`, `docs/DISCORD-SEED.md`, `docs/DISCORD.md`
- **Verification:** Independently re-ran both of Task 1's Discord public-invite-lookup gates against the live API before trusting any of the resolution's claims; both passed with the exact values the resolution reported.
- **Committed in:** `d4ee373` (Task 2 commit — Task 1 itself produced no separate commit)

**2. [Scope boundary — pre-existing, logged not fixed] `npm test`'s repo-wide webhook-URL grep still false-positives on `lib/discord-announce.test.ts`'s fabricated fixture**
- **Found during:** Task 2 acceptance-criteria verification (the `discord-refresh-recorded-ok` gate's webhook-grep assertion)
- **Issue:** Same pre-existing defect already tracked as WINDOWS #27 (from plan 05-01, confirmed untouched by plans 05-06 and this one): `git grep -I -E 'discord\.com/api/webhooks/[0-9]'` matches `lib/discord-announce.test.ts:29`'s fabricated `WEBHOOK_URL` test constant, not a real credential.
- **Fix:** Not fixed — `lib/discord-announce.test.ts` is outside this plan's `files_modified` and the fixture is legitimate test data. Re-confirmed via `git diff` on every file this plan modified that no webhook URL was introduced.
- **Files modified:** None (already tracked at WINDOWS #27; no new file touched to address it).
- **Verification:** `grep -n webhooks docs/DISCORD-SEED.md docs/DISCORD.md lib/cross-promo.ts` returns nothing; `git diff --stat` for this plan's 5 changed files confirms no webhook string was added.
- **Committed in:** N/A (no fix committed; pre-existing, out of scope)

---

**Total deviations:** 2 (1 documented-provenance deviation, 1 scope-boundary logged not fixed)
**Impact on plan:** No scope creep. The provenance deviation is fully disclosed in three separate places (05-CONTEXT.md, docs/DISCORD-SEED.md, docs/DISCORD.md) rather than hidden; the pre-existing grep false positive is unrelated to this plan's changes and already tracked.

## Issues Encountered
None beyond the two deviations above.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: privilege-surface | bot/.env (gitignored, not committed) | The checkpoint resolution introduces a new trust surface not covered by this plan's original `<threat_model>` (which only registered invite-spoofing, webhook-leak, DoS and repudiation threats around the write-only webhook): a Discord bot token with scoped-but-broad guild-management permissions (Manage Server, Manage Roles, Manage Channels, Create Invite) now exists in this environment. The token itself was never read, printed, or committed by this plan — it lives only in the gitignored `bot/.env` — but its existence, scope, and the fact it can mint/revoke invites and edit permissions going forward is new attack surface the phase's STRIDE register did not anticipate. Recommend a follow-up security review of the bot's actual necessity post-refresh (it has no further job once plan 05-08 ships) and whether its permissions should be narrowed or the bot removed from the server. |

## User Setup Required
None - no further external service configuration required for this plan. The Discord side of the refresh is complete and verified; plan 05-08 handles deploy and backfill.

## Next Phase Readiness
- Plan 05-08 can proceed: `lib/cross-promo.ts` and `docs/DISCORD.md` both point at the Discord-verified `#welcome` invite, the plan 05-01 invite remains valid for the deploy transition, and both `#announcements` backfill targets are recorded already-posted — plan 05-08 opens **neither** backfill URL.
- WINDOWS #26 remains open, exactly as its own text requires — only plan 05-08 Task 3 may close it, after the Part 7 and COMM-01 addenda land.
- WINDOWS #28 (new, this plan) is an open decision point for plan 05-08 or a later session: the `#announcements` post volume (5,293 posts) is far beyond real human traffic and most plausibly reflects crawler renders of public `/analyze` pages hitting the request-time Discord trigger plan 05-05 shipped. This needs an explicit decision (accept as expected crawler behavior, or add a bot/crawler filter to the trigger) before Phase 5's sign-off.
- The Threat Flags entry above (bot token scope) should be reviewed before or shortly after plan 05-08 ships — the bot has no further planned job after this refresh.

---
*Phase: 05-community-cross-promotion*
*Completed: 2026-09-28*

## Self-Check: PASSED

- All 5 modified files confirmed present via `[ -f ]`: `docs/DISCORD-SEED.md`, `docs/DISCORD.md`, `lib/cross-promo.ts`, `.planning/phases/05-community-cross-promotion/05-CONTEXT.md`, `.planning/WINDOWS.md`.
- Task 2 commit confirmed in `git log --oneline --all --grep="05-07"`: `d4ee373`.
- Task 1's automated verify (both Discord invite-lookup checks) re-run clean: `invite-lands-in-welcome-ok`, `live-invite-still-valid-ok`.
- Task 2's automated verify re-run clean: 0 pending rows, 0 undone Required rows, 2 backfill statuses recorded, `superseded` present in `docs/DISCORD.md`, invite lookup on `lib/cross-promo.ts`'s code returns `invite-lands-in-welcome-ok`.
- `npx vitest run lib/cross-promo.test.ts` — 11/11 passed. `npx tsc --noEmit` — clean. `npm test` — 334/334 passed. `npm run lint` — 0 errors, 1 pre-existing unrelated warning.
- WINDOWS #28 confirmed present via `gsd-tools windows status --raw` (id 28, kind `todo`, phase `05`, status `open`).
