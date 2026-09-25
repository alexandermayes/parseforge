---
phase: 05-community-cross-promotion
plan: 02
subsystem: ui
tags: [footer, cross-promo, posthog, discord, utm, vitest]

# Dependency graph
requires:
  - phase: 05-community-cross-promotion
    provides: "05-01's docs/DISCORD.md with the real, permanent ParseForge Discord invite URL (https://discord.gg/rYQB5ftUh9)"
provides:
  - "lib/cross-promo.ts — the single source of truth for both cross-promo link specs (CROSS_PROMO_LINKS), the UTM convention, and PARSEFORGE_INBOUND_URL_FOR_LOOTLISTPLUS, the exact mirrored URL plan 05-03 must paste into the sister repo's footer"
  - "A site-wide Footer component (app/components/Footer.tsx), mounted in app/layout.tsx inside PostHogProvider, rendering both links on every route with a single instrumented cross_promo_click event"
  - "A deliberate, documented resolution of the homepage's pre-existing 'Big Yikes' Discord credit vs. the new site-wide ParseForge Discord link"
affects: [05-03, 05-04]

# Actuals (#2632)
actuals:
  tokens: 3100
  tasks: 3
  commits: 5

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Cross-promo link contract as a pure lib/ module (lib/cross-promo.ts) with no browser globals — mirrors lib/share-links.ts exactly, so the Footer component holds zero hrefs/UTM strings/rel literals of its own and every gate can grep instead of inspect"
    - "buildCrossPromoUrl(base, utmSource) uses URL + searchParams.set() in a fixed order (source, medium, campaign) so an existing query string is preserved rather than clobbered — same pattern class as lib/share-links.ts's URLSearchParams builders"

key-files:
  created:
    - lib/cross-promo.ts
    - lib/cross-promo.test.ts
    - app/components/Footer.tsx
    - .planning/phases/05-community-cross-promotion/deferred-items.md
  modified:
    - app/layout.tsx
    - app/components/LandingHero.tsx

key-decisions:
  - "The homepage's pre-existing 'Built with ♥ by Big Yikes' Discord credit keeps its exact destination (https://discord.gg/bigyikes), target, rel and class list — it is a proper-noun attribution sentence, not a join-the-server CTA, and LootList+'s own footer credits the same server identically. Only the surrounding copy changed: the sentence now names it as 'the developer's own WoW community' via an appositive instead of ending in a bare 'for the WoW community,' and a 2-3 line comment directly above the paragraph points a future reader at the other, different Discord invite in app/components/Footer.tsx. Label, icon and page position already distinguish the two — this is not a removal call, it's a documented decision (05-RESEARCH.md Pitfall 1 / Open Questions 1-2)."
  - "No new docs/PROTECTED-ELEMENTS.md row was added for the two footer links. 05-UI-SPEC.md's Registry Safety section found no crowding risk for a two-static-link footer, and Phase 7's npm run seo-invariants gate already enforces the property that matters here (internal links stay real <a> tags) — recorded as a deliberate discretionary call, not an oversight."
  - "PARSEFORGE_INBOUND_URL_FOR_LOOTLISTPLUS = 'https://parseforge.gg/?utm_source=lootlistplus&utm_medium=footer&utm_campaign=cross_promo' — the exact, tested string plan 05-03 must paste into the sister repo's LandingFooter.tsx 'Parses by parseforge.gg' link. LOOTLISTPLUS_CROSS_PROMO_URL (ParseForge's own outbound link, already live in this plan's Footer) is 'https://www.lootlistplus.com/?utm_source=parseforge&utm_medium=footer&utm_campaign=cross_promo'."
  - "A pre-existing, out-of-scope npm run token-audit finding in lib/discord-announce.ts:26 (a doc-comment hex literal from plan 05-01, not touched by this plan's files) was logged to .planning/phases/05-community-cross-promotion/deferred-items.md rather than fixed, per the executor's scope-boundary rule. Confirmed via git stash that the finding is identical with this plan's changes removed."

patterns-established:
  - "cross_promo_click PostHog event: exactly three properties — destination ('discord' | 'lootlistplus'), route (via lib/ads.ts's normalizeRoute, so an /analyze/<code> path is never captured raw), and consent_gate_path (via lib/consent.ts's getConsentGatePath) — the same three-property shape AdSlot.tsx already uses for ad_slot_requested/ad_slot_blocked."

requirements-completed: []
# COMM-01 and COMM-02 both queried as `blocked` via `requirements ready-ids` for this
# plan (shared with sibling plans 05-03/05-04, which have not yet run) — neither is
# marked complete here. See "Next Phase Readiness" below.

coverage:
  - id: D1
    description: "lib/cross-promo.ts is the single source of truth for both cross-promo link specs, the UTM convention, and the mirrored inbound URL the sister repo must use"
    requirement: "COMM-02"
    verification:
      - kind: unit
        ref: "lib/cross-promo.test.ts — 10 tests: CROSS_PROMO_LINKS shape/order, href/rel/label assertions for both directions, utm_source non-collision, buildCrossPromoUrl stable-order + existing-query-preservation"
        status: pass
    human_judgment: false
  - id: D2
    description: "A site-wide Footer renders both links on every route, each click fires exactly one three-property cross_promo_click PostHog event, and no href/UTM/rel literal lives in the component"
    requirement: "COMM-01"
    verification:
      - kind: unit
        ref: "grep-based source gates (see plan 05-02-PLAN.md Task 2 <verify>): exactly 1 posthog.capture call, cross_promo_click event name present, consent_gate_path present, normalizeRoute used, CROSS_PROMO_LINKS read, zero hardcoded https?:// literals, exactly 1 <Footer /> mount inside PostHogProvider — all passed (footer-source-gates-ok)"
        status: pass
      - kind: other
        ref: "npx tsc --noEmit, npx eslint app/components/Footer.tsx app/layout.tsx, npm run theme-parity, npm run protected-elements (25/25) — all pass; npm run token-audit's one non-allowlisted finding is pre-existing in lib/discord-announce.ts, unrelated to this task (see deferred-items.md)"
        status: pass
    human_judgment: true
    rationale: "Responsive wrapping at 384px/320px, focus-ring visibility, and both-theme legibility are visual facts this project's grep-only gates cannot assert (no jsdom, no React Testing Library, no visual-regression harness per vitest.config.ts) — the plan's own Task 2 <human-check> defers this to end-of-phase human verification per workflow.human_verify_mode=end-of-phase."
  - id: D3
    description: "The homepage's pre-existing community credit keeps its destination, gains an appositive naming it, and a comment points a future reader at the other Discord link"
    verification:
      - kind: unit
        ref: "grep-based source gates (plan 05-02-PLAN.md Task 3 <verify>): exactly 1 discord.gg anchor in LandingHero.tsx (unchanged href), a Footer.tsx-naming comment present, 'WoW community' appears exactly once, zero discord.gg literals in Footer.tsx — all passed (collision-resolved-ok); npx tsc --noEmit, npx eslint, npm run protected-elements (25/25) all pass"
        status: pass
    human_judgment: true
    rationale: "Whether two Discord links on one page now read as distinguishable (vs. still confusing) is a judgement call about copy that only a human can make — the plan's own Task 3 <human-check> explicitly defers the final word to the developer, and the alternative on the table (removing the credit link entirely) is the developer's call, not a code fact."

duration: ~20min
completed: 2026-09-25
status: complete
---

# Phase 5 Plan 2: Site-Wide Cross-Promo Footer Summary

**A new `Footer` component reads `lib/cross-promo.ts`'s `CROSS_PROMO_LINKS` to render an instrumented Discord + LootList+ link pair on every route, and the homepage's pre-existing "Big Yikes" Discord credit now names itself explicitly so it reads as a decision, not a duplicate.**

## Performance

- **Duration:** ~20 min
- **Completed:** 2026-09-25
- **Tasks:** 3 of 3 complete
- **Files modified:** 5 (+ this SUMMARY + deferred-items.md)

## Accomplishments

- `lib/cross-promo.ts` ships as a pure, browser-global-free `lib/` module modelled on `lib/share-links.ts`: `CROSS_PROMO_LINKS` (Discord first, LootList+ second), `PARSEFORGE_DISCORD_INVITE_URL` (byte-identical to `docs/DISCORD.md`'s recorded invite), `buildCrossPromoUrl(base, utmSource)` (stable-order UTM appender that preserves an existing query string), `LOOTLISTPLUS_CROSS_PROMO_URL`, and `PARSEFORGE_INBOUND_URL_FOR_LOOTLISTPLUS` — the exact string plan 05-03 needs, so a drift between the two repos becomes a failing test here rather than a silent attribution gap. 10 unit tests in `lib/cross-promo.test.ts` pin both directions' hrefs, `rel` values (Discord carries `nofollow`, LootList+ does not — both carry `noopener noreferrer`), and the copy-contract labels verbatim (including the real em dash in "Also by us — LootList+").
- `app/components/Footer.tsx` — a new client component mounted in `app/layout.tsx` immediately after the main content container, inside `PostHogProvider` (mirroring `Navbar`'s placement). It maps over `CROSS_PROMO_LINKS` and holds no href, UTM string, or `rel` literal of its own. Each click fires exactly one `cross_promo_click` event with three properties: `destination`, `route` (via `normalizeRoute`, so `/analyze/<code>` never reaches PostHog raw), and `consent_gate_path`.
- The homepage's pre-existing "Built with ♥ by Big Yikes for the WoW community" credit is resolved as a deliberate, documented decision rather than left as an accidental second Discord link: its destination, `target`, `rel`, and class list are byte-identical to before, the sentence now reads "...by Big Yikes, the developer's own WoW community" (appositive, not a duplicate "for the WoW community"), and a comment directly above it points a future reader at `app/components/Footer.tsx`'s different, site-wide Discord invite.
- Both discretionary calls this plan makes are recorded in this SUMMARY's `key-decisions`: the credit-link resolution, and the choice not to add a new `docs/PROTECTED-ELEMENTS.md` row for the footer links.

## Task Commits

1. **Task 1: The cross-promo link contract** — `76ba460` (test, RED) + `b6fe7a0` (feat, GREEN)
2. **Task 2: The site-wide footer** — `6852713` (feat) + `45b66e1` (fix: unused test import)
3. **Task 3: Resolve the two-Discord-links problem** — `39b4bac` (docs)

## Files Created/Modified

- `lib/cross-promo.ts` — the single source of truth for both cross-promo link specs
- `lib/cross-promo.test.ts` — 10 unit tests pinning both directions
- `app/components/Footer.tsx` — the site-wide footer, both links, PostHog-instrumented
- `app/layout.tsx` — mounts `<Footer />` inside `PostHogProvider`
- `app/components/LandingHero.tsx` — credit-sentence rewrite + explanatory comment
- `.planning/phases/05-community-cross-promotion/deferred-items.md` — the one pre-existing, out-of-scope token-audit finding

## Decisions Made

See `key-decisions` in frontmatter above (credit-link resolution, no new protected-elements row, the exact `PARSEFORGE_INBOUND_URL_FOR_LOOTLISTPLUS` string, and the deferred token-audit finding).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Removed an unused test import flagged by eslint**
- **Found during:** Task 2 (running `npm run lint` after Task 1/2 changes)
- **Issue:** `lib/cross-promo.test.ts` imported `LOOTLISTPLUS_CROSS_PROMO_URL` directly but only exercised it indirectly via `CROSS_PROMO_LINKS[1].href`, tripping `@typescript-eslint/no-unused-vars`.
- **Fix:** Dropped the unused named import; the export remains fully covered via `CROSS_PROMO_LINKS`.
- **Files modified:** `lib/cross-promo.test.ts`
- **Verification:** `npm run lint` clean for this file; `npx vitest run lib/cross-promo.test.ts` still 10/10 passing.
- **Committed in:** `45b66e1`

---

**Total deviations:** 1 auto-fixed (1 bug — lint hygiene)
**Impact on plan:** No scope creep; purely a lint-cleanliness fix within a file this plan already created.

## Issues Encountered

- `npm run token-audit` reports one non-allowlisted raw-hex finding in `lib/discord-announce.ts:26` — confirmed via `git stash` to be present identically before this plan's changes (introduced by plan 05-01, not in this plan's `files_modified`). Logged to `deferred-items.md` per the executor's scope-boundary rule rather than fixed; not a regression.

## User Setup Required

None — no external service configuration required. This plan consumed 05-01's already-provisioned Discord invite verbatim.

## Next Phase Readiness

- `PARSEFORGE_INBOUND_URL_FOR_LOOTLISTPLUS` (`https://parseforge.gg/?utm_source=lootlistplus&utm_medium=footer&utm_campaign=cross_promo`) is ready for plan 05-03 to paste into the sister repo's `LandingFooter.tsx`.
- `requirements ready-ids` reports both COMM-01 and COMM-02 as `blocked` for this plan — both are shared with sibling plans 05-03 (LootList+ side) and 05-04 (ship gate); neither is marked complete in `REQUIREMENTS.md` by this plan. This is expected, not a gap.
- Deferred to end-of-phase human verification (per `workflow.human_verify_mode: end-of-phase`, plan Tasks 2 and 3 `<human-check>` blocks): responsive wrapping at 384px/320px, focus-ring visibility and both-theme legibility of the new footer; and a first-hand read of whether the homepage's two Discord links now read as distinguishable.
- The one pre-existing token-audit finding in `lib/discord-announce.ts` (plan 05-01) remains open in `deferred-items.md` for whoever picks it up next.

---
*Phase: 05-community-cross-promotion*
*Completed: 2026-09-25*

## Self-Check: PASSED

All created/modified files confirmed present on disk (`lib/cross-promo.ts`, `lib/cross-promo.test.ts`,
`app/components/Footer.tsx`, `app/layout.tsx`, `app/components/LandingHero.tsx`,
`deferred-items.md`, this SUMMARY). All 5 task commits confirmed in `git log`: `76ba460`, `b6fe7a0`,
`6852713`, `45b66e1`, `39b4bac`.
