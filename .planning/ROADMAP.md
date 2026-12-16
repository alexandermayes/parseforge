# Roadmap: ParseForge — Growth, Design & Monetization

## Overview

ParseForge is a live product with real organic traffic, so this milestone ships in production-safe slices rather than one big rebuild. We start by consolidating the design tokens and standing up the consent layer — which immediately buys a working light/dark toggle and closes the PostHog EU-consent gap. Next we defend the core value: verified game data, tested engines, and the per-fight depth (cast timeline, healer metrics) that raiders already expect. With analysis trustworthy, we sharpen the viral loop (roast cards, per-player permalinks), then turn on ads inside slots that can never crowd the flow those shares land on. A real Discord and LootList+ cross-promotion give the audience somewhere to go, programmatic and guide content widens what search can find, and only then — with tokens stable, ads placed, and content in place — does the site-wide redesign roll out route-by-route behind an SEO-preservation gate, closing with CSP promoted to enforcing.

**Project mode:** MVP (vertical slices) — every phase ships an end-to-end, user-visible win to production, not a technical layer.

**Standing gate (OPS-01):** No phase is complete until its user-facing changes ship WITH PostHog instrumentation and a GSC verification pass (sitemap, indexing, metadata). This appears as the final success criterion of every phase.

**Deploy note:** This is a brownfield live site. Deploys are manual (`vercel deploy --prod --scope loot-list-plus`) and require explicit user confirmation — never self-authorized.

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Foundation — Themes & Consent** - Token audit unlocks a dark/light toggle; consent layer gates ads and PostHog replay (completed 2026-09-06)
- [x] **Phase 2: Accuracy & Analysis Depth** - Verified game data, tested engines, cast timeline, healer metrics (completed 2026-09-08)
- [x] **Phase 2.1: PostHog Consent Gate Hotfix** (INSERTED) - Server-side geo opt-in for non-EEA; live-traffic OPS-01 re-verification (completed 2026-09-15)
- [x] **Phase 3: Share Loop** - Roast/award cards, per-player permalinks, share CTA that survives later phases (completed 2026-09-19)
- [ ] **Phase 4: Ads Live** - AdSense in reserved, consent-gated slots that never crowd the core flow
- [ ] **Phase 5: Community & Cross-Promotion** - Dedicated Discord, LootList+ two-way links, auto-posted reports
- [ ] **Phase 05.1: ParseForge Discord bot — LootList+ parity** (INSERTED) - One always-on Railway bot: feedback → GitHub issues with fix follow-ups, ops digest, /help, /analyze + /raid (reverses 05 D-12)
- [ ] **Phase 6: Discoverability & Content** - Programmatic pages, fixed guides, CTR metadata, structured data
- [ ] **Phase 7: Redesign, De-bloat & Hardening** - Route-by-route visual overhaul behind an SEO gate; CSP enforcing
- [ ] **Phase 8: WoW Forever Readiness (F0)** - Data-free prep so Forever support becomes "add rows + record fixtures" once WCL/wago expose it (queued 2026-09-19; unblocked, may be pulled forward)

## Phase Details

### Phase 1: Foundation — Themes & Consent

**Goal**: Visitors control their own privacy and can read ParseForge in the theme they prefer, on a token system every later phase builds on
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: DSGN-01, DSGN-03, MONY-01, OPS-01
**Success Criteria** (what must be TRUE):

  1. An EEA/UK visitor sees a consent prompt on first visit and can accept or reject; PostHog session replay runs only after consent is granted, and ad scripts have a consent signal to read before any ad code exists.
  2. Any visitor can toggle dark/light theme from site chrome, the choice persists across page loads and routes, and no route renders unreadable or unstyled content in either theme.
  3. A token audit report shows shipped UI resolving color, spacing, motion, and elevation from Tailwind v4 `@theme` tokens — hardcoded values consolidated, missing token categories added.
  4. Consent choice and theme toggle emit PostHog events, and a GSC pass confirms no indexing/metadata regression — establishing the OPS-01 ship gate that every later phase repeats.

**Plans**: 9/9 plans executed
**UI hint**: yes

Plans:
**Wave 1**

- [x] 01-01-PLAN.md — Theme tracer: OS-preference default + 3-state navbar Light/Dark/System toggle, end to end
- [x] 01-02-PLAN.md — AdSense account + Google Privacy & Messaging EEA/UK consent message

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 01-03-PLAN.md — Consent tracer: TCF `__tcfapi` signal wired to PostHog gating, CMP script, CSP
- [x] 01-04-PLAN.md — Designed ParseForge light palette + spacing/motion/elevation `@theme` categories

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 01-05-PLAN.md — Per-theme WoW class and role colour tokens; Satori raw-hex exception preserved

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 01-06-PLAN.md — Token-audit gate, performance-tier tokens, and the shared colour helpers

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 01-07-PLAN.md — Hardcoded palette-class sweep + generated token audit report

**Wave 6** *(blocked on Wave 5 completion)*

- [x] 01-08-PLAN.md — OPS-01 ship gate: both-theme route sweep, SEO-invariant diff, gate document

**Wave 7** *(blocked on Wave 6 completion)*

- [x] 01-09-PLAN.md — Production deploy (approval-gated) + Search Console and PostHog close-out

**Notes**: Consent is deliberately built before any ad script (MONY-01 → MONY-02 sequencing) and simultaneously closes the pre-existing PostHog EU-consent debt in CONCERNS.md. Theme toggle is re-validated per route during Phase 7.

### Phase 2: Accuracy & Analysis Depth

**Goal**: Raiders get verifiably correct analysis plus the per-fight depth competitors already offer
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: ACC-01, ACC-02, ACC-03, ACC-04
**Success Criteria** (what must be TRUE):

  1. User can open a per-fight cast timeline for a player in an analyzed report and read what that player actually cast, in order.
  2. Healers are judged on healer-relevant metrics rather than raw HPS alone — a healer viewing their own row sees analysis that reflects healing decisions, not a DPS-shaped ranking.
  3. Every enchant/gem/consumable ID the analysis surfaces traces to a wago.tools-regenerated data file (no hand-typed maps), with the regeneration re-run and the diff reviewed this phase.
  4. `cla-engine`, `raid-overview-engine`, and `wcl-client` have automated tests that fail when analysis output changes — a regression safety net in place before the redesign touches anything.
  5. New timeline and healer surfaces ship with PostHog events and pass the GSC verification pass (OPS-01 gate).

**Plans**: 9/9 plans executed
**UI hint**: yes

Plans:
**Wave 1**

- [x] 02-01-PLAN.md — Wave 0: record real WCL fixtures, then the query, type and rate-limit contracts the phase builds on

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 02-02-PLAN.md — Cast timeline tracer: open the Timeline tab and read your casts in order, end to end
- [x] 02-03-PLAN.md — wago.tools regeneration pipeline: script, overrides layer, three generated era modules

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 02-04-PLAN.md — Healer metrics: effective HPS, overheal and uptime from one shared helper on both surfaces
- [x] 02-05-PLAN.md — Timeline depth: idle gaps, death marker, filter chips, virtualisation, truncation notice
- [x] 02-06-PLAN.md — Cut cla-constants over to generated data and emit docs/GAME-DATA-AUDIT.md

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 02-07-PLAN.md — Healer-specific suggestions relative to top-healer values; DPS-shaped rules gated off
- [x] 02-08-PLAN.md — Engine regression tests for cla-engine, raid-overview-engine and wcl-client

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 02-09-PLAN.md — OPS-01 gate close-out and approval-gated production deploy

**Notes**: Accuracy is the project's stated core value ("a wrong recommendation is worse than no recommendation"), so it precedes monetization and redesign. The engine tests here are what make Phase 7's redesign safe to attempt.

### Phase 2.1: PostHog Consent Gate Hotfix (INSERTED)

**Goal**: Every visitor is measured again — non-EEA/UK visitors are captured without depending on the Google CMP, EEA/UK visitors keep the exact TCF gate, and the OPS-01 gate can never again pass on pre-deploy data
**Mode:** mvp
**Depends on**: Phase 2
**Requirements**: OPS-01 (re-verification), MONY-01 (consent semantics preserved)
**Success Criteria** (what must be TRUE):

  1. A fresh non-EEA/UK visitor's first `$pageview` reaches PostHog within seconds of load, with no `__tcfapi` involvement — decided server-side from Vercel's `x-vercel-ip-country` header.
  2. An EEA/UK visitor's behaviour is unchanged: no capture before the TCF dialog resolves, cookieless on reject, replay only on full opt-in.
  3. `consent_resolved` / `consent_unavailable` / `theme_changed` / `timeline_*` events appear in project 337485 within one hour of the prod deploy, with a `consent_gate_path` property distinguishing geo / TCF / timeout.
  4. `docs/OPS-01-SHIP-GATE.md` requires a post-deploy live-traffic check (≥ N `$pageview` from ≥ 2 non-EEA countries within 60 min) and this phase passes it for real; Phase 1 and 2 VERIFICATION docs carry an addendum noting their PostHog criterion was only met here.

**Plans**: 8/8 plans complete (incl. 4 gap-closure plans) — phase completed 2026-09-15 after human UAT (2/2), Nyquist validation and security verification
**UI hint**: no

Plans:
**Wave 1**

- [x] 02.1-01-PLAN.md — Tracer: server-side geo classification through `/api/geo` to an immediate PostHog opt-in, with the first `$pageview` gated on the consent path resolving
- [x] 02.1-02-PLAN.md — OPS-01 hardening: mandatory post-deploy live-traffic check, plus dated addenda correcting the Phase 1 and Phase 2 records

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 02.1-03-PLAN.md — Preview deploy and the bounded headless-Chrome netlog proof that the first `$pageview` leaves the browser

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 02.1-04-PLAN.md — Approval-gated production deploy, the live-traffic gate run for real, and the dated Phase 2.1 sign-off

**Gap closure** *(added 2026-09-14 from `02.1-VERIFICATION.md` — run with `/gsd-execute-phase 02.1 --gaps-only`; each depends on the previous)*

- [x] 02.1-05-PLAN.md — Gap B: read the pending Vercel Web Analytics figure for the 22:16:59Z–23:16:59Z window, score item-7 threshold 3, then sign Part 4 with a date or record FAIL honestly (never lower the bar)
- [x] 02.1-06-PLAN.md — Gap A (automatable half): drive the theme toggle and Timeline tab on production from a non-consent-region session, re-run the item-7 HogQL, record `theme_changed` / `timeline_*` with their `consent_gate_path`
- [x] 02.1-07-PLAN.md — Developer-approved redeploy of the five code-review fixes (CR-01, WR-01..04) so WR-03 is testable, plus a fresh 60-minute item-7 window measured for real
- [x] 02.1-08-PLAN.md — Truth 4 / MONY-01: EEA/UK TCF observation (reject, full opt-in, CMP re-confirm) as a human checkpoint with an honest not-performed branch

**Notes**: Diagnosis in `02.1-DIAGNOSIS.md`. Root cause: `cookieless_mode: "on_reject"` makes PENDING consent *drop* events in posthog-js 1.360, and opt-in depended on `__tcfapi` calling back — which it never does for fresh visitors. Capture fell from ~4–10k events/day to 3–7/day on 2026-09-06. Not a traffic collapse.

### Phase 3: Share Loop

**Goal**: A raider who just analyzed a log wants to post it, and the artifact they post pulls new players back to ParseForge
**Mode:** mvp
**Depends on**: Phase 2
**Requirements**: SHARE-01, SHARE-02, SHARE-03
**Success Criteria** (what must be TRUE):

  1. User can generate a roast/award-style card for a fight and paste it into Discord, where it unfurls as an image with the awards visible.
  2. User can copy a per-player permalink whose OG image shows that specific player's parse ("look at MY parse"), not a generic report card.
  3. Share actions are reachable without hunting on the analyze page on both desktop and mobile, and a protected-elements checklist naming the share CTA and OG pipeline exists for Phases 4 and 7 to honor.
  4. PostHog reports share rate per analysis against the ~2.8% baseline, and GSC verification confirms the new share routes/OG changes did not disturb indexing or canonicals (OPS-01 gate).

**Plans**: 10 plans — 7 executed; 03-08 through 03-10 are gap closure for the OPS-01 / GSC half of success criterion 4 (pending)
**UI hint**: yes

Plans:
**Wave 1**

- [x] 03-01-PLAN.md — Awards tracer: fight → awards engine → OG image → forwarded metadata, plus the one normalized share-link module

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 03-02-PLAN.md — Fill the award pool to fifteen conditional, stat-backed rules and lock the pool-wide invariants
- [x] 03-03-PLAN.md — Per-player permalink: OG receipts (Kill/Wipe, length, vs-top-N, proof line) and the Share my parse button
- [x] 03-04-PLAN.md — Analyze-page share surfaces: Raid-tab awards panel with its real preview, normalized header Share, bottom bar removed, landing rules and `ref` attribution

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 03-05-PLAN.md — `docs/PROTECTED-ELEMENTS.md`, the `protected-elements` gate script, and the OPS-01 item plus share-rate HogQL

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 03-06-PLAN.md — Full local gate, preview deploy, and the developer's award-pool / Discord-unfurl / mobile review (OPS-01 Part 5, unsigned)

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 03-07-PLAN.md — Approval-gated production deploy, the item-7 live-traffic and share-rate measurement, GSC pass, and an honest Part 5 sign-off

**Wave 6** *(gap closure — blocked on Wave 5 completion)*

- [x] 03-08-PLAN.md — The Search Console pass that was never run, plus the three developer-only backstops (Part 5 rows 4-9)

**Wave 7** *(gap closure — blocked on Wave 6 completion)*

- [x] 03-09-PLAN.md — Item-7 re-measure on a fully elapsed busier UTC window, the Web Analytics read for threshold 3, and the RESEARCH A3 consent-path disposition (Part 5 rows 1 and 3)

**Wave 8** *(gap closure — blocked on Wave 7 completion)*

- [x] 03-10-PLAN.md — The date-gated share-rate row (on/after 2026-09-23T09:15Z), the Part 5 close-out and its single sign-off, REQUIREMENTS Addendum 4, and the WINDOWS ledger dispositions (Part 5 row 2)

**Notes**: Built on the existing `/og/route.tsx` infrastructure. The protected-elements checklist produced here is a hard input to the Phase 4 ad placement whitelist.

### Phase 4: Ads Live

**Goal**: ParseForge earns ad revenue without the paste-and-analyze flow getting measurably worse
**Mode:** mvp
**Depends on**: Phase 1 (consent), `docs/PROTECTED-ELEMENTS.md` (Phase 3)
**Requirements**: MONY-02, MONY-03 (+ R0 contract scope from `.planning/research/PARSEFORGE-RANKINGS-SPEC.md` §7, folded in 2026-09-19 — no new v1 requirement ID)
**Success Criteria** (what must be TRUE):

  1. A visitor sees ads only in whitelisted slots; the paste box, analysis tables, and share CTA are never covered, pushed down, or delayed by ad loading.
  2. Ad slots reserve their exact space, so no visible layout shift happens when an ad fills — CLS measured, not eyeballed.
  3. Ads load only after consent is granted for EEA/UK visitors, and do not load at all when consent is rejected.
  4. LCP/INP/CLS on `/`, `/analyze/*`, and `/tbc-audit` are captured before ad code ships and re-measured after, with a written rollback trigger that has been agreed before launch.
  5. AdSense reports revenue on live traffic, PostHog tracks ad-slot impact on analyze completion, and GSC shows no ranking movement attributable to the change (OPS-01 gate).

**Plans**: 6/7 plans executed

Plans:
**Wave 1**

- [x] 04-01-PLAN.md — R0-1 approval request + the pre-ad CWV baseline and rollback trigger (OPS-01 Part 6)
- [x] 04-02-PLAN.md — R0-2: rankings + rate-limit fixtures via the extended WCL recorder

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 04-03-PLAN.md — **Tracer**: one reserved, consent-gated ad slot end-to-end, plus CSP hosts, /ads.txt and the protected-elements slot gate
- [x] 04-04-PLAN.md — R0-3: rankings blob types, pure parse-lens engine, Redis rate-budget gate (no UI)

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 04-05-PLAN.md — the remaining three D-02 placements, the /privacy disclosure, and AdSense account configuration

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 04-06-PLAN.md — preview deploy: netlog proof of the consent gate, measured boxes, CSP harvest, human passes

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 04-07-PLAN.md — approval-gated production ads deploy + post-deploy OPS-01 evidence and sign-off

**UI hint**: yes

**Notes**: Ads ship while CSP is still report-only so all new script sources surface as violation reports (feeds OPS-02 in Phase 7).

**R0 — WCL contract & approval (folded into this phase, decided 2026-09-19):** the RPGLogs API Terms make advertising "commercial" use that needs prior written approval, so Phase 4's first plan must (R0-1) save dated copies of the ToS + API-docs pages to `.planning/research/`, send the approval request (AdSense on the analyzer + the planned rankings lens + expected volume + Redis caching) and record the thread; the ads deploy plan is **gated on that reply**. Also in scope: (R0-2) extend `scripts/record-wcl-fixtures.mjs` to record `rateLimitData`, `report.rankings`, `zoneRankings`/`encounterRankings`, `characterRankings`/`fightRankings` page 1 and guild `members`/`attendance` for the public demo entities as `lib/__fixtures__/rankings-*.json`; (R0-3) `lib/wcl-types.ts` rankings types, a pure `lib/rankings/parse-lens.ts` (blob → per-player parse rows, honouring `hidden`) and a `rateLimitData`→Redis budget reader with a 90% gate — tests only, **no UI** (R1+ stay un-executed until the approval reply). `/privacy` must mention WCL-sourced data and ad sharing before ads ship. Research flag: verify current ad-network eligibility thresholds directly at signup before finalizing; model expected revenue (est. $50–300/mo) against the CWV/UX cost and treat as a reversible experiment if marginal. The ad-placement whitelist must be checked against `docs/PROTECTED-ELEMENTS.md` — no ad slot may cover, push down, or delay an element that file names — and `npm run protected-elements` must stay green.

### Phase 5: Community & Cross-Promotion

**Goal**: Feedback and new reports flow into a real ParseForge community instead of the owner's personal DMs
**Mode:** mvp
**Depends on**: Phase 3 (share cards for auto-post)
**Requirements**: COMM-01, COMM-02, SHARE-04
**Success Criteria** (what must be TRUE):

  1. A visitor can join a dedicated ParseForge Discord from the site and lands in a server with real channels and visible activity, not an empty room.
  2. New feedback arrives in a Discord feedback channel rather than the owner's personal Discord.
  3. A visitor on LootList+ can reach ParseForge and vice versa via nav/footer links, with UTM attribution showing the traffic in PostHog on both sides.
  4. New public reports auto-post to Discord, and the post unfurls with the Phase 3 roast card.
  5. Cross-promo links and Discord entry points are instrumented in PostHog and GSC-verified as crawlable real `<a>` links that do not leak PageRank badly or break the sitemap (OPS-01 gate).

**Plans**: 10/10 plans executed — 4 executed; 05-05 through 05-10 are gap closure for UAT G-05-16, WINDOWS #28 (the `#announcements` crawler flood) and the 2026-09-28 role-picker follow-up (D-12) (pending)

Plans:
**Wave 1**

- [x] 05-01-PLAN.md — **Tracer**: the dedicated Discord (human-action gate) + a newly public report auto-posting its awards card to `#announcements`, dedup-guarded, proven on a preview deploy

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 05-02-PLAN.md — site-wide `Footer` with the Discord + LootList+ links, the `lib/cross-promo.ts` UTM contract, and the deliberate resolution of the homepage's pre-existing second Discord link
- [x] 05-03-PLAN.md — the LootList+ half of the cross-promo (sister repo, its own branch and history) + the Discord seed kit the developer posts

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 05-04-PLAN.md — approval-gated production deploys (Vercel + Railway) and OPS-01 Part 7 evidence + sign-off

**Gap closure** *(added 2026-09-27 from `05-UAT.md` G-05-16 and the developer's decisions recorded there — run with `/gsd-execute-phase 05 --gaps-only`)*

**Wave 4** *(gap closure)*

- [x] 05-05-PLAN.md — only a real request-time `/analyze/{code}` render can trigger a Discord auto-post; the ISR homepage and build/revalidation renders never can, locked by call-site tests; sitemap pipeline untouched
- [x] 05-06-PLAN.md — dated D-03 revision (`#welcome` read-only landing channel, three channels, no Community mode), the WINDOWS ownership row, reconciled `docs/DISCORD.md`, and `docs/DISCORD-SEED.md` rewritten into a 15-row new-member checklist with exact copy

**Wave 5** *(gap closure — blocked on Wave 4 completion)*

- [x] 05-07-PLAN.md — the developer works the Discord checklist at a blocking human-action checkpoint; the new `#welcome` invite is verified through Discord's public invite lookup and switched in `lib/cross-promo.ts` + `docs/DISCORD.md`

**Wave 6** *(gap closure — blocked on Wave 5 completion; added 2026-09-28 for D-11)*

- [x] 05-09-PLAN.md — crawler filter: an `/analyze` render only schedules the Discord announcement for a person's browser (crawlers, unfurlers incl. Discordbot, headless browsers, scripts and UA-less requests never do), every decision logged as `discord_announce_gate` with `ua_class`; 05-05 invariants and the sitemap pipeline untouched; no deploy

**Wave 7** *(gap closure — blocked on Wave 6 completion; amended 2026-09-28 for D-11)*

- [x] 05-08-PLAN.md — pre-deploy gate (incl. the crawler filter), the developer's explicit deploy go-ahead (blocking decision checkpoint), production proof of the trigger (a person's open posts once, a Googlebot request posts nothing; no backfill URL opened), the D-11 `#announcements` backlog purge before the 14-day window closes (~2026-10-09), first `#changelog` post, OPS-01 Part 7 and COMM-01 addenda, WINDOWS #26 and #28 closed on evidence

**Wave 8** *(gap closure follow-up — blocked on Wave 7 completion; added 2026-09-28 for D-12)*

- [x] 05-10-PLAN.md — role picker answered by parseforge.gg: Ed25519-verified Discord interactions route, allowlisted self-assignable roles, per-member rate limit, `/raid` and `/analyze` retired, its own blocking deploy go-ahead, picker posted in `#welcome`

**UI hint**: yes

**Notes**: **Multi-repo phase.** The LootList+ side of COMM-02 is implemented in a separate repo at `/Users/alexander.mayes/Code/loot-list-plus` (Next.js + Supabase, deployed on **Railway**, separate GitHub repo `alexandermayes/loot-list-plus`) — its deploy path differs from ParseForge's Vercel CLI flow and needs its own confirmation. In-phase sequencing is COMM-01 → seed activity 1–2 weeks → site-wide promotion → SHARE-04 bot. LootList+'s existing `discord-bot/` is reusable prior art. Open question for planning: dedicated server vs. channel in the existing LootList+ server (empty-room risk).

**Resolved at planning (2026-09-23):** the open question above is answered by 05-CONTEXT.md **D-01** — a dedicated ParseForge server, with the empty-room risk deliberately accepted and mitigated by D-10's seeding before site-wide promotion. Two path corrections for downstream agents: the sister repo is at `/Users/alexander.mayes/Code/personal/loot-list-plus` (not `Code/loot-list-plus`), and LootList+'s `discord-bot/` is **not** reused — 05-RESEARCH.md records the bot-token pattern as an anti-pattern here, since a plain incoming webhook needs no bot user (see `05-.../COVERAGE.md`).

### Phase 05.1: ParseForge Discord bot — LootList+ parity (INSERTED)

**Goal:** ParseForge's Discord members get everything LootList+'s bot gives its members: feedback that becomes tracked GitHub issues and reports back when fixed, a daily ops digest, a /help for product questions, and in-Discord /analyze + /raid. One always-on bot on Railway runs all of it.
**Requirements**: TBD
**Depends on:** Phase 5
**Success Criteria** (what must be TRUE):

  1. A new #feedback forum post, or Zev's 🐛/💡 reaction on any message, files exactly one issue on alexandermayes/parseforge. The issue has the message text and a Discord link but no member name. Closing it posts the fix in the thread and retitles it (FIXED)/(SHIPPED), and a fixed bug nudges Zev in the private #ops channel.
  2. A daily digest lands in #ops and files any #feedback post missed while the bot was down, without duplicating ones already filed.
  3. /help answers product questions from a knowledge base seeded from ParseForge's own guides/FAQ/docs. It declines parse or gameplay advice, hands off when unsure, and posts drafts for uncovered questions to #ops for ✅/🗑️ review.
  4. /analyze, /raid and fight-link replies work again as public replies. Per-member cooldowns and a server-wide daily cap keep Anthropic spend and the site's WCL quota bounded.
  5. One bot on Railway answers every interaction, including the existing #welcome role-picker buttons. parseforge.gg's interactions route and its Vercel Discord secrets are removed, the bot's Redis keys never touch the sitemap pipeline, and bot activity is measured per OPS-01.

**Plans:** 10/10 plans executed

Plans:
**Wave 1**

- [x] 05.1-01-PLAN.md — **Tracer (code)**: package legitimacy gate + one vetted bot install; a `#feedback` forum post becomes one name-free issue and its closure comes back to the thread `(FIXED)`; bot-only `pf:bot:` store with a source gate; commands gated off
- [x] 05.1-02-PLAN.md — parseforge.gg's authenticated bot lane: `/api/analyze`, `/api/raid-overview`, `/api/report` limited per Discord member under a bot-wide ceiling, failing closed (no deploy)

**Wave 2** *(blocked on 05.1-01)*

- [x] 05.1-03-PLAN.md — **Tracer (production)**: Railway config + preflight tooling, go-ahead, labels and two private channels (`#ops`, the new forum), Railway deploy, first real public issue filed and closed back into its thread; OPS-01 Part 8 opened

**Wave 3** *(blocked on 05.1-03 — D-03)*

- [x] 05.1-04-PLAN.md — Zev's 🐛/💡 from any channel (Developer only, relabel), Feature tag, Claude titles and duplicate hints, reopen, the private `#ops` Bug Hunter nudge with reporter retention, daily digest and start-up backfill

**Wave 4** *(blocked on 05.1-04)*

- [x] 05.1-05-PLAN.md — role picker in the bot on the same `custom_id`s, roles generated into `bot/src` by `scripts/build-bot-data.mjs` and drift-checked in the root `npm test`

**Wave 5** *(blocked on 05.1-05 and 05.1-02)*

- [x] 05.1-06-PLAN.md — `/analyze`, `/raid` and fight-link replies restored behind a Redis cooldown and a fail-closed daily cap, in the bot lane

**Wave 6** *(blocked on 05.1-06)*

- [x] 05.1-07-PLAN.md — `/help`: product-only answers from a KB seeded from the site's guides, FAQ and public Discord copy; gameplay redirect; handoff to Zev; drafts reviewed ✅/🗑️ in `#ops`

**Wave 7** *(blocked on 05.1-07)*

- [x] 05.1-08-PLAN.md — go-ahead + Railway deploy (commands still off); `#feedback` opened as the forum, old channel archived read-only unless the developer chooses otherwise; D-16 numbers documented

**Wave 8** *(blocked on 05.1-08)*

- [x] 05.1-09-PLAN.md — the D-05 cutover relay: bot-lane site deploy + `BOT_INTERNAL_API_KEY`, clear the Interactions Endpoint URL, real picker tap, then commands on; `/help` model chosen with its cost shown

**Wave 9** *(blocked on 05.1-09)*

- [x] 05.1-10-PLAN.md — D-08: delete parseforge.gg's interactions route/library/tests, separate site deploy, remove `DISCORD_BOT_TOKEN`/`DISCORD_PUBLIC_KEY` from Vercel, OPS-01 Part 8 sign-off

**Wave 10** *(gap closure — blocked on 05.1-10)*

- [ ] 05.1-11-PLAN.md — gap closure for 05.1-REVIEW WR-01…19 + 05.1-SECURITY T-05.1-41/-10/-26, R-01…R-04: log hygiene, /help deterministic guardrails + URL allow-list, per-member caps + guild pin, runtime hardening, feedback-loop throttles + channel allow-list, script guards, Railway redeploy checkpoint

### Phase 6: Discoverability & Content

**Goal**: More of the queries ParseForge can genuinely answer land on a ParseForge page
**Mode:** mvp
**Depends on**: Phase 2 (engine data grounds programmatic content)
**Requirements**: SEO-01, SEO-02, SEO-03, SEO-04
**Success Criteria** (what must be TRUE):

  1. A searcher can land on a per-class or per-raid page whose content is generated from real engine/game data, reachable from a hub page and from existing internal links — 10–15 pilot pages rolled out staged, not batch-published.
  2. The 3 previously thin guides show as indexed in GSC, and new guide content targeting tool-intent queries is live.
  3. Already-ranking pages carry rewritten titles/descriptions (titles under ~47 chars pre-template, verified by rendering the page rather than eyeballing the metadata object).
  4. `/tbc-audit` FAQPage structured data is detected in GSC Rich Results, and all JSON-LD is compile-time type-checked via schema-dts.
  5. A keyword-to-URL map with intent segmentation exists, no new page targets a navigational cluster, and GSC/PostHog monitoring is in place for the 4–6 week indexing signature (OPS-01 gate).

**Plans**: TBD
**UI hint**: yes

**Notes**: Hard constraint from prior work — segment every keyword cluster by intent before building a page ("logs"/"warcraft logs" = navigational/unwinnable; "analyzer"/"parse"/"audit" = tool intent). Research flag: define the explicit per-page uniqueness rubric before scaling beyond the pilot set, or the pages risk scaled-content-abuse classification.

### Phase 7: Redesign, De-bloat & Hardening

**Goal**: The whole site looks and reads like one intentional product — without losing a single ranking
**Mode:** mvp
**Depends on**: Phase 1 (tokens/themes), Phase 4 (ad slots to design around), Phase 6 (content to preserve)
**Requirements**: DSGN-02, DSGN-04, SEO-05, OPS-02
**Success Criteria** (what must be TRUE):

  1. Every route is visually redesigned against the chosen refero.design references, still reads as recognizably ParseForge (colors/identity preserved), and works in both dark and light themes.
  2. A visitor on any page can find that page's primary action without scrolling past accumulated SEO filler — bloat restructured, never deleted outright.
  3. Each route passes an SEO-preservation gate before promotion: URL frozen, heading hierarchy and canonical tag preserved, internal links still real `<a>` tags, HTML diffed against production.
  4. CSP runs in enforcing mode with all ad, CMP, analytics, and font sources allowlisted, and the core flows (paste → analyze → share) produce zero CSP console errors.
  5. GSC shows no ranking or indexing regression on redesigned routes in the 2–4 weeks after promotion, and PostHog shows analyze-completion rate holding or improving (OPS-01 gate).

**Plans**: TBD
**UI hint**: yes

**Notes**: Rollout order is low-traffic routes first, high-traffic (`/`, `/analyze/*`, `/tbc-audit`) last. Uses the project's `impeccable` skill for the design work. OPS-02 lands at the very end of the milestone, after every ad/CMP source has been discovered through report-only violation reports. The redesign may not remove any element listed in `docs/PROTECTED-ELEMENTS.md`, and `npm run protected-elements` is part of the per-route gate.

### Phase 8: WoW Forever Readiness (F0)

**Goal**: Every *structural* blocker to supporting World of Warcraft Forever is removed now, so the gated F1/F2 phases become data-only work the day WCL exposes Forever logs (raids from 9 Dec 2026)
**Mode:** mvp
**Depends on**: Phase 2 (generated game data, fixtures recorder)
**Requirements**: none of the 24 v1 IDs — prep queued by the developer on 2026-09-19 from `.planning/research/WOW-FOREVER.md` §5 (F0-1…F0-4); F1/F2 stay outside this milestone until the upstream signal fires (re-check 4 Nov / 9 Dec 2026)
**Success Criteria** (what must be TRUE):

  1. `scripts/probe-wcl-game-versions.mjs` lists WCL `worldData` expansions/zones/partitions from env credentials without printing secrets, snapshots them into `docs/WCL-GAME-VERSIONS.md`, and exits 1 when a Forever zone appears (the unblock detector).
  2. `npm run regen-game-data -- --report` accepts a fourth, report-only `forever` era descriptor with `hasGems:false` tolerated, while Classic+TBC/WotLK/Cata output is byte-identical (audit diff = build line only).
  3. Domain-scoped lookups (`lookupEnchantName/lookupGem…/lookupConsumable(id, domain)`) exist with tests; `lib/cla-constants.ts` re-exports stay byte-compatible; pinned facts 2667/3003/32196 unchanged.
  4. A single WCL link helper maps domain → subdomain and replaces the hard-coded `classic.warcraftlogs.com` links; a low-cardinality `expansion_domain` PostHog property ships with the change (OPS-01).
  5. Full `npm test`, `npx tsc --noEmit`, `npm run lint` green with no new findings.

**Plans**: TBD
**UI hint**: no

**Superseded (2026-12-16)**: Forever launched before this phase ran, so `feat/wow-forever` delivered full support directly: detection, generated data, engines, pages and bot. Criteria 2–5 are met by that work (the PostHog property is named `game_version`). Criterion 1, the unblock detector, is moot: the zones exist. See `.planning/todos/completed/wow-forever-support.md` for what is still open.

**Notes**: Deliberately data-free — no `game-data.forever.ts` is written by default (`--enable-forever` flag only). R0-2's fixtures extension and F0-1's probe are **one script, two consumers** (see PARSEFORGE-RANKINGS-SPEC §7 R0-2); if Phase 4 lands R0-2 first, F0-1 extends it rather than duplicating it.

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 2.1 → 3 → 4 → 5 → 5.1 → 6 → 7 → 8 (Phase 8 is unblocked and may be pulled forward at the developer's call)

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation — Themes & Consent | 9/9 | Complete    | 2026-09-06 |
| 2. Accuracy & Analysis Depth | 9/9 | Complete    | 2026-09-08 |
| 2.1. PostHog Consent Gate Hotfix (INSERTED) | 8/8 | Complete    | 2026-09-15 |
| 3. Share Loop | 10/10 | Complete    | 2026-09-19 |
| 4. Ads Live | 6/7 | In Progress|  |
| 5. Community & Cross-Promotion | 10/10 | In Progress|  |
| 05.1. ParseForge Discord bot — LootList+ parity (INSERTED) | 10/11 | In Progress|  |
| 6. Discoverability & Content | 0/TBD | Not started | - |
| 7. Redesign, De-bloat & Hardening | 0/TBD | Not started | - |
| 8. WoW Forever Readiness (F0) | 0/TBD | Not started | - |

## Requirement Coverage

All 24 v1 requirements mapped to exactly one phase. No orphans, no duplicates.

| Phase | Requirements | Count |
|-------|--------------|-------|
| 1. Foundation — Themes & Consent | DSGN-01, DSGN-03, MONY-01, OPS-01 | 4 |
| 2. Accuracy & Analysis Depth | ACC-01, ACC-02, ACC-03, ACC-04 | 4 |
| 3. Share Loop | SHARE-01, SHARE-02, SHARE-03 | 3 |
| 4. Ads Live | MONY-02, MONY-03 | 2 |
| 5. Community & Cross-Promotion | COMM-01, COMM-02, SHARE-04 | 3 |
| 6. Discoverability & Content | SEO-01, SEO-02, SEO-03, SEO-04 | 4 |
| 7. Redesign, De-bloat & Hardening | DSGN-02, DSGN-04, SEO-05, OPS-02 | 4 |
| 8. WoW Forever Readiness (F0) | — (prep; no v1 requirement) | 0 |
| **Total** | | **24** |

## Sequencing Constraints Honored

| Constraint | Where enforced |
|------------|----------------|
| Consent (MONY-01) precedes any ad script (MONY-02) | Phase 1 → Phase 4 |
| CWV baseline (MONY-03) captured before ads ship | Phase 4, first plan before ad code |
| Design-token audit (DSGN-01) precedes redesign (DSGN-02/03) | Phase 1 → Phase 7 |
| SEO-preservation gate (SEO-05) applies to redesign/de-bloat | Phase 7, per route |
| Discord (COMM-01) precedes auto-post bot (SHARE-04) | Phase 5, in-phase sequencing |
| CSP promotion (OPS-02) last, after ad/CMP sources discovered | Phase 7, final |
| OPS-01 measurement gate on every user-facing change | Final success criterion of all 7 phases |

---
*Roadmap created: 2026-09-04*
