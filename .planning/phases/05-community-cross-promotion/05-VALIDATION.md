---
phase: "05"
slug: "community-cross-promotion"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-09-23"
---

# Phase 05 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Seeded from
> `05-RESEARCH.md`'s Validation Architecture section at plan time; Task IDs below are filled
> in once `PLAN.md` files exist (planner/validate-phase pass).

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest (already installed and used project-wide) |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npx vitest run lib/discord-announce.test.ts` (once the new test file exists) |
| **Full suite command** | `npm test` (aliases `vitest run`) |
| **Estimated runtime** | ~10 seconds (matches existing suite's observed runtime pattern for this project) |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run lib/discord-announce.test.ts` (and/or the new `app/components/Footer.test.tsx`, whichever the task touched)
- **After every plan wave:** Run `npm test` (full suite — 226+ passing tests per STATE.md's Phase 3 close-out; keep it green)
- **Before `/gsd-verify-work`:** Full suite must be green, plus the manual Discord-post checkpoint below (no automated test can confirm a real Discord message was received)
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

*Task-level rows are filled in once PLAN.md files exist (planner assigns Task IDs/waves).
Requirement-level coverage confirmed by research is recorded here as an interim seed:*

| Req ID | Behavior | Test Type | Automated Command | File Exists | Status |
|--------|----------|-----------|-------------------|-------------|--------|
| SHARE-04 | Dedup guard: second call for the same report code returns `false` without a second webhook POST | unit | `npx vitest run lib/discord-announce.test.ts -t "dedup"` | ❌ Wave 0 — new file | ⬜ pending |
| SHARE-04 | Fight selection: given a mix of kills/wipes, the last kill (by `startTime`) is chosen; given only wipes, the longest wipe is chosen | unit | `npx vitest run lib/discord-announce.test.ts -t "fight selection"` | ❌ Wave 0 — new file | ⬜ pending |
| SHARE-04 | Webhook POST failure (network error, non-2xx) never throws out of `maybeAnnounceReport` | unit | `npx vitest run lib/discord-announce.test.ts -t "never throws"` | ❌ Wave 0 — new file | ⬜ pending |
| COMM-02 | UTM query string on both footer links matches the agreed convention exactly | unit (string-shape assertion) | `npx vitest run app/components/Footer.test.tsx` | ❌ Wave 0 — new file | ⬜ pending |
| COMM-01 / COMM-02 | Footer renders both links unconditionally on every route (no data-dependent state, per UI-SPEC) | unit (render test) | `npx vitest run app/components/Footer.test.tsx` | ❌ Wave 0 — new file | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `lib/discord-announce.test.ts` — stubs/tests for the dedup guard, fight-selection rule, and never-throws webhook contract (SHARE-04) — no existing file covers any of this
- [ ] `app/components/Footer.test.tsx` — covers the two links' hrefs/UTM params and unconditional rendering (COMM-01, COMM-02)
- [ ] No test-framework install needed — Vitest is already fully wired project-wide

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| A real Discord message posts and unfurls the `/og?view=awards` image when a report goes public | SHARE-04 | No automated test can confirm Discord's own unfurl renders the image server-side; STATE.md already records "real Discord unfurl NOT OBTAINED" as an open item from Phase 3 | Publish (or simulate publishing) a real report on a preview/prod deploy with the webhook configured, and visually confirm the Discord message + image unfurl in the target channel |
| Discord server (D-01..D-03) actually has real channels and seed content before site-wide promotion | COMM-01 | Server creation/seeding is a human Discord-admin action (D-10), not code | Developer confirms `#announcements` + `#feedback` exist, welcome message + backfilled seed posts are live, before flipping the site-wide footer/invite link live |
| Cross-promo UTM traffic actually shows up in PostHog on both ParseForge and LootList+ | COMM-02 | Requires real cross-site click-through traffic and a PostHog query against live data — not simulatable in a unit test | After both sides deploy, click through from each site and confirm the event with `consent_gate_path` / UTM properties lands in each project's PostHog instance (OPS-01 gate) |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending — finalized once PLAN.md task IDs are assigned and the plan checker verifies coverage.
