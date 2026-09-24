---
phase: 05-community-cross-promotion
plan: 01
subsystem: integrations
tags: [discord, webhook, redis-dedup, after-hook, sharing, posthog]

# Dependency graph
requires: []
provides:
  - A real, dedicated ParseForge Discord server (#announcements, #feedback) recorded in docs/DISCORD.md with its permanent invite link
  - lib/discord-announce.ts — discordAnnounceEnabled, pickFeaturedFight, sanitizeEmbedText, buildAnnouncementEmbed, maybeAnnounceReport
  - markAnnouncedOnce (lib/kv-cache.ts) — the permanent, fail-closed SET NX dedup claim (pf:discord_posted:{code})
  - The "discord" ShareRefKind + buildDiscordAnnounceUrl (lib/share-links.ts) for ref=discord attribution
  - after(() => maybeAnnounceReport(...)) wired into the public-report branch of lib/report-meta.ts
  - Real-deployment proof: one awards-card embed fired into #announcements by a genuine Vercel preview render of the demo report, with a verified repeat-render no-op
affects: [05-02, 05-03, 05-04]

# Actuals (#2632)
actuals:
  tokens: 24000
  tasks: 3
  commits: 4

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Outbound side effect scheduled via Next.js after() on the SSR report path — runs post-response, wrapped so it can never throw back into the render, bounded by AbortSignal.timeout(5000)"
    - "Permanent fail-closed dedup via Redis SET NX (markAnnouncedOnce) — claim-before-send so a failed POST after the claim means 'never announced' rather than 'retry forever'"
    - "Vercel preview deployments on this project require SSO (Vercel Authentication) for unauthenticated clients — curl gets a 302 to vercel.com/sso-api instead of the app; verifying a preview render needs either an authenticated browser session or a Protection Bypass for Automation secret (neither previously documented in this repo)"

key-files:
  created:
    - lib/discord-announce.ts
    - lib/discord-announce.test.ts
    - docs/DISCORD.md
  modified:
    - lib/kv-cache.ts
    - lib/share-links.ts
    - lib/share-links.test.ts
    - lib/report-meta.ts
    - .env.example

key-decisions:
  - "Task 1 (Discord server + webhook creation) completed by the developer on 2026-09-24 — dedicated ParseForge server, #announcements + #feedback only, sole moderation, permanent invite https://discord.gg/rYQB5ftUh9, DISCORD_ANNOUNCEMENTS_WEBHOOK_URL added to Vercel Preview + Production"
  - "Task 3's real-world proof was driven through an authenticated Chrome session rather than curl, because this Vercel project's preview deployments sit behind SSO deployment protection that the plan's curl-based procedure didn't anticipate; the server-side after() hook behaves identically regardless of client, and Vercel runtime logs (not the HTTP client) were used as the source of truth for both renders' outcomes"
  - "Human visual confirmation of the embed in #announcements (title, header, footer, awards-card image) is explicitly deferred to Alexander — the Chrome profile available in this session is signed into a Discord account that is not a member of the new ParseForge server, so it could not be checked from here"
  - "Fail-closed dedup accepted as a deliberate tradeoff (05-RESEARCH.md, plan frontmatter): a webhook POST that fails after markAnnouncedOnce claims the key means that report is never announced, by design — never double-post beats never miss one"

requirements-completed: [SHARE-04, COMM-01]

coverage:
  - id: D1
    description: "A dedicated ParseForge Discord server exists with exactly #announcements and #feedback, moderated by Alexander alone, and docs/DISCORD.md records its permanent invite URL"
    verification:
      - kind: manual_procedural
        ref: "docs/DISCORD.md — Channels/Moderation/Invite link sections, developer-confirmed 2026-09-24"
        status: pass
    human_judgment: false
  - id: D2
    description: "A first-ever public render of a report posts exactly one awards-card embed to #announcements; a repeat render of the same report posts none"
    verification:
      - kind: e2e
        ref: "Vercel preview https://parseforge-79e0xqlfu-loot-list-plus.vercel.app — vercel logs discord_report_announced event (fight_id 23, kill:true, ok:true, status:204) on the first of three renders of report ZjKgNYxVcAqR8pGJ, none on the second or third"
        status: pass
      - kind: unit
        ref: "lib/discord-announce.test.ts — dedup, fight-selection, sanitization, never-throws, disabled-gate coverage (44 tests total across discord-announce.test.ts + share-links.test.ts)"
        status: pass
    human_judgment: true
    rationale: "Vercel logs prove the server-side dedup and webhook-accept behavior, but only a human looking at the #announcements channel can confirm the embed actually rendered correctly (boss title, report-title header, zone/kill footer, awards-card image vs. a broken-image placeholder) — this repo has no read access to Discord by design (COVERAGE.md opts out of every read capability)."
  - id: D3
    description: "The webhook URL and the DISCORD_ANNOUNCEMENTS_WEBHOOK_URL name never leak into source, app/, docs, or logs"
    verification:
      - kind: other
        ref: "git grep -I 'discord.com/api/webhooks/' (only planning docs + test fixture match); grep -r DISCORD_ANNOUNCEMENTS_WEBHOOK_URL app/ (no match); docs/DISCORD.md Tracer evidence gate script (tracer-evidence-ok)"
        status: pass
    human_judgment: false

duration: 2h55m
completed: 2026-09-24
status: complete
---

# Phase 5 Plan 1: Discord auto-post tracer Summary

**A public Warcraft Logs report now auto-posts its awards card to a real, dedicated ParseForge Discord exactly once — proven end-to-end against a live preview deployment and a real webhook, with the repeat-render dedup guard verified and no secret leaked anywhere.**

## Performance

- **Duration:** ~2h55m (12:13 → ~15:08, including the blocking human Discord-setup checkpoint)
- **Started:** 2026-09-24T12:13:13-07:00
- **Completed:** 2026-09-24
- **Tasks:** 3 of 3 complete
- **Files modified:** 8 (+ this SUMMARY)

## Accomplishments

- A dedicated **ParseForge** Discord server exists (not a channel in the existing LootList+/Big Yikes server), with exactly `#announcements` and `#feedback`, moderated solely by Alexander, permanent invite `https://discord.gg/rYQB5ftUh9`, recorded in `docs/DISCORD.md`.
- `DISCORD_ANNOUNCEMENTS_WEBHOOK_URL` added to Vercel Preview and Production as a server-only secret; never committed, never printed, never given a `NEXT_PUBLIC_` prefix.
- `lib/discord-announce.ts` ships the full pipeline: `discordAnnounceEnabled` (env + Redis gate), `pickFeaturedFight` (last kill by `startTime`, longest-wipe fallback, nothing-posts-on-zero-fights), `sanitizeEmbedText` (strips control chars, Discord markdown, and mention syntax so a hostile report title can't ping anyone), `buildAnnouncementEmbed`, and `maybeAnnounceReport` (never throws, one 429 retry, 5s abort bound).
- `markAnnouncedOnce` in `lib/kv-cache.ts` is a permanent, fail-closed `SET NX` claim (`pf:discord_posted:{code}`) — claimed before the webhook POST, so a failed send after the claim means "never announced," never a duplicate.
- `lib/report-meta.ts` schedules the announce via `after()` on the public-report branch only, strictly after `recordRecentReport` — a private or missing report structurally can never reach the announce path.
- `ref=discord` added to `ShareRefKind`/`SHARE_REF_KINDS` with `buildDiscordAnnounceUrl`, so a Discord-sourced click lands on `/analyze` and fires `share_landing` with that attribution value.
- **Proven against the real world, not just unit tests:** deployed a real Vercel preview and rendered the homepage demo report (`ZjKgNYxVcAqR8pGJ`) three times. The runtime log shows exactly one `discord_report_announced` event (`fight_id: 23`, `kill: true`, `ok: true`, `status: 204`) on the first render and none on the second or third — the dedup guard held. Evidence recorded in `docs/DISCORD.md` under `## Tracer evidence`.
- Discovered and documented a gap the plan didn't anticipate: this Vercel project's preview deployments require SSO (Vercel Authentication), so bare `curl` cannot exercise them — worked around via an authenticated browser session instead, with Vercel's own runtime logs as the source of truth for outcomes.

## Task Commits

1. **Task 1: Create the dedicated ParseForge Discord and its #announcements webhook** — `4c010d9` (docs)
2. **Task 2: End-to-end "a newly public report announces itself"** — `fc99f62` (test) + `7655a8c` (feat)
3. **Task 3: Fire the real thing — preview deploy, one real embed in #announcements** — recorded in this commit (docs: tracer evidence)

## Verification

- `npx tsc --noEmit` — clean.
- `npm run lint` — clean (one pre-existing, unrelated warning in `CastTimeline.tsx`).
- `npm test` — 313/313 passing, including 44 in `discord-announce.test.ts` + `share-links.test.ts`.
- `git grep -I 'discord.com/api/webhooks/'` — only planning docs and a fake test fixture URL match; no real credential.
- `grep -r DISCORD_ANNOUNCEMENTS_WEBHOOK_URL app/` — no match (server-only, read in `lib/discord-announce.ts` alone).
- `docs/DISCORD.md`'s `## Tracer evidence` gate script — `tracer-evidence-ok`.
- Real preview deploy (`https://parseforge-79e0xqlfu-loot-list-plus.vercel.app`) rendered the demo report three times; exactly one `discord_report_announced` (`ok:true, status:204`) logged.

## Deferred / Open

- **Human visual confirmation of the embed** in `#announcements` (boss title, report-title header, zone/kill footer, awards-card image) is still needed from Alexander — this session's Chrome profile is signed into a Discord account not in the new server, so it couldn't be checked here. This is the plan's designed human-check step (COVERAGE.md opts the repo out of any Discord read capability), not a gap in the automated proof.
- Preview-deployment SSO protection is now a known gotcha for any future plan that needs to `curl` a preview (05-02/05-03/05-04 should expect it too, or a `VERCEL_AUTOMATION_BYPASS_SECRET` should be provisioned if this comes up again).

## Next

Plan 05-02 (site-wide footer + cross-promo links) can proceed — it consumes `docs/DISCORD.md`'s invite URL as the `PARSEFORGE_DISCORD_INVITE_URL` constant, which is now real and permanent.
