---
phase: 05-community-cross-promotion
plan: 05
subsystem: api
tags: [nextjs, discord, seo, vitest, report-meta]

requires:
  - phase: 05-community-cross-promotion (plan 05-01)
    provides: lib/discord-announce.ts (maybeAnnounceReport, once-ever dedup, webhook POST)
provides:
  - "getReportMeta with no Discord side effect (safe for ISR/build/revalidation callers)"
  - "announceAnalyzeRender — the one and only Discord auto-post trigger, gated on connection()"
  - "Regression tests pinning the trigger's single call site and the invite drift guard"
affects: [05-06, 05-07, 05-08]

actuals:
  tokens: 4163
  tasks: 2
  commits: 3

tech-stack:
  added: []
  patterns:
    - "connection() from next/server as a request-only gate before after() scheduling"
    - "Repo-wide grep-style invariant tests (readdirSync recursive) to pin a single call site"

key-files:
  created:
    - lib/report-meta.test.ts
  modified:
    - lib/report-meta.ts
    - app/analyze/[reportCode]/page.tsx
    - lib/cross-promo.test.ts

key-decisions:
  - "Discord announce scheduling moved out of getReportMeta entirely and into a new announceAnalyzeRender, called only from the /analyze page component after the notFound() branch"
  - "Task 2's tests lock already-correct behavior from Task 1 (call-site count, homepage exclusion, segment config) rather than drive new implementation — by design, since the plan's purpose was regression-proofing, not new behavior"

patterns-established:
  - "Any exported function whose call site must never expand to a second file gets a repo-wide invariant test, not just a unit test of its own behavior"

requirements-completed: [SHARE-04]

coverage:
  - id: D1
    description: "getReportMeta no longer has a Discord side effect — ISR homepage callers cannot post"
    requirement: SHARE-04
    verification:
      - kind: unit
        ref: "lib/report-meta.test.ts#getReportMeta"
        status: pass
    human_judgment: false
  - id: D2
    description: "announceAnalyzeRender is the single Discord auto-post trigger, gated on connection(), called only from AnalyzePage"
    requirement: SHARE-04
    verification:
      - kind: unit
        ref: "lib/report-meta.test.ts#announceAnalyzeRender"
        status: pass
      - kind: unit
        ref: "lib/report-meta.test.ts#announce trigger call-site invariants (G-05-16)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Sitemap pipeline (recordRecentReport/kv-cache/sitemap/FeaturedReports/homepage) is byte-identical to commit e8d13b5"
    verification:
      - kind: other
        ref: "git diff --quiet e8d13b5 -- lib/kv-cache.ts app/sitemap.ts app/components/FeaturedReports.tsx app/page.tsx"
        status: pass
    human_judgment: false
  - id: D4
    description: "docs/DISCORD.md invite and PARSEFORGE_DISCORD_INVITE_URL cannot drift apart without a failing test"
    verification:
      - kind: unit
        ref: "lib/cross-promo.test.ts#docs/DISCORD.md invite drift"
        status: pass
    human_judgment: false
  - id: D5
    description: "A real production /analyze render actually posts to Discord and the homepage actually does not, observed live"
    human_judgment: true
    rationale: "This plan ships no deploy (plan 05-08 does); live behavior can only be confirmed against a real request-time render in production/preview, which is out of this plan's scope by design."

duration: 15min
completed: 2026-09-27
status: complete
---

# Phase 05 Plan 05: Analyze-only Discord announce trigger Summary

**`getReportMeta` no longer schedules Discord posts; a new `announceAnalyzeRender`, gated on `next/server`'s `connection()`, is the only call in the app that can post — invoked once, from `/analyze/[reportCode]`'s page component alone.**

## Performance

- **Duration:** ~15 min
- **Started:** 2026-09-27 (approx, per first commit 18:21:45-07:00)
- **Completed:** 2026-09-27T18:24:45-07:00
- **Tasks:** 2
- **Files modified:** 4 (1 created, 3 modified)

## Accomplishments

- Removed the Discord `after(() => maybeAnnounceReport(...))` scheduling from `getReportMeta` (`lib/report-meta.ts`) — the ISR homepage (`FeaturedReports`) and any other caller of `getReportMeta` can no longer trigger a Discord post, by construction rather than convention.
- Added `announceAnalyzeRender(code, report)`, exported from `lib/report-meta.ts`: awaits `connection()` (no try/catch, by design — its throw/hang during a prerender is Next's own dynamic-route signal) before scheduling `after(() => maybeAnnounceReport(code, report))`.
- `ReportMetaResult`'s `ok` variant now carries the raw `report: WCLReportData` alongside `meta`, since `mapReportMeta` drops each fight's `startTime` that `pickFeaturedFight` needs.
- `app/analyze/[reportCode]/page.tsx`'s `AnalyzePage` (never `generateMetadata`) is the sole call site, invoked once after the `notFound()` branch, only when `result.status === "ok"`.
- `lib/report-meta.test.ts` (new, 10 tests): six behavior tests for `getReportMeta`/`announceAnalyzeRender`, plus four repo-wide invariant tests pinning the trigger's single call site, the homepage's inability to post, and the page's request-only rendering (no `revalidate`/`dynamic`/`generateStaticParams`).
- `lib/cross-promo.test.ts` gained an invite-drift test: the first `discord.gg` URL in `docs/DISCORD.md`'s `## Invite link` section must equal `PARSEFORGE_DISCORD_INVITE_URL`, making plan 05-07's invite switch machine-checked.
- Full local gate green: `npx tsc --noEmit` clean, `npm run lint` 0 errors (1 pre-existing unrelated warning in `CastTimeline.tsx`), `npm test` 24 files / 334 tests (baseline was 23 files / 323 tests — 11 new tests, matching the 6 behavior + 4 invariant + 1 drift test added), and `git diff --quiet e8d13b5 -- lib/kv-cache.ts app/sitemap.ts app/components/FeaturedReports.tsx app/page.tsx` confirms those four files are byte-identical to the pre-plan commit.

## Task Commits

Each task was committed atomically (Task 1 followed the RED → GREEN cycle; Task 2 added regression tests locking already-correct behavior):

1. **Task 1 (RED): failing test for the trigger** — `29d62d3` (test)
2. **Task 1 (GREEN): move the trigger onto `/analyze` render** — `6979f2f` (feat)
3. **Task 2: lock call sites, segment config, and invite drift** — `38e63fd` (test)

**Plan metadata:** commit to follow (docs: complete plan)

## Files Created/Modified

- `lib/report-meta.test.ts` — new: 10 tests covering `getReportMeta`'s ok/not_found/private/rate_limited/malformed-code paths (no announce side effect), `announceAnalyzeRender`'s `connection()` gating, and the repo-wide call-site/segment-config invariants
- `lib/report-meta.ts` — removed the Discord scheduling from `getReportMeta`; added `announceAnalyzeRender`; `ReportMetaResult`'s ok variant now carries `report`
- `app/analyze/[reportCode]/page.tsx` — imports and calls `announceAnalyzeRender` in `AnalyzePage`, after the `notFound()` branch, only on `status === "ok"`
- `lib/cross-promo.test.ts` — added the `docs/DISCORD.md` invite-drift test

## Decisions Made

- Removed the Discord side effect from `getReportMeta` entirely rather than adding an opt-out flag or caller parameter — the developer's G-05-16 decision was explicit that only a real `/analyze` render may announce, so a single, unconditional trigger location is simpler to verify than a parameterized one.
- Task 2's tests assert invariants that Task 1's implementation already satisfies (single call site, homepage exclusion, no static-rendering config) rather than driving new production code — this is intentional: Task 2's purpose per the plan is regression-proofing the Task 1 change, not adding new behavior. The tests were run and confirmed passing against the Task 1 implementation with no further code changes needed.
- Kept `maybeAnnounceReport`, `pickFeaturedFight`, the dedup claim, and `recordRecentReport`'s position/comment completely untouched per the plan's explicit prohibitions.

## Deviations from Plan

None — plan executed exactly as written. No Rule 1–4 auto-fixes were needed; the implementation matched the plan's `<action>` specification directly and all acceptance criteria passed on the first implementation pass.

## Issues Encountered

None.

## User Setup Required

None — no external service configuration required. This plan ships no deploy; plan 05-08 deploys the accumulated Phase 5 work.

## Next Phase Readiness

- `lib/report-meta.ts` and `app/analyze/[reportCode]/page.tsx` are ready for plans 05-06/05-07 (which read but do not need to change this trigger) and 05-08 (which deploys it).
- Live confirmation that a real production `/analyze` render posts to Discord and the homepage does not is explicitly deferred to plan 05-08's deploy — this plan proves the invariant statically (tests + source-diff checks), not against a live deployment, matching the plan's own scope ("no deploy — plan 05-08 ships this").
- Plan 05-07's invite-code switch is now machine-checked by `lib/cross-promo.test.ts`'s drift test — if 05-07 changes the invite in `docs/DISCORD.md` without updating `PARSEFORGE_DISCORD_INVITE_URL` (or vice versa), the test suite fails.

## Self-Check: PASSED

- `[ -f lib/report-meta.test.ts ]` → FOUND
- `[ -f lib/report-meta.ts ]` → FOUND (modified)
- `[ -f "app/analyze/[reportCode]/page.tsx" ]` → FOUND (modified)
- `[ -f lib/cross-promo.test.ts ]` → FOUND (modified)
- `git log --oneline --all --grep="05-05"` → 3 commits found (29d62d3, 6979f2f, 38e63fd)
- All acceptance criteria and plan-level `<verification>` commands re-run and passed (see Accomplishments)

---
*Phase: 05-community-cross-promotion*
*Completed: 2026-09-27*
