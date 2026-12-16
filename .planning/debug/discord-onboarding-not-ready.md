---
status: diagnosed
trigger: "G-05-16 — ParseForge Discord seed-kit welcome message is not pinned; developer wants a general refresh so the server is set up nicely for new members"
created: 2026-09-27T00:00:00Z
updated: 2026-09-27T22:30:00Z
mode: find_root_cause_only
bug_class: process/ops gap (deterministic — Bohrbug-analog; no runtime code path involved)
---

## Current Focus

hypothesis: CONFIRMED (set of two contributing causes; AND-gate fired) — see Resolution.root_cause
test: done — document/plan/commit/code evidence + Discord platform docs
expecting: n/a
next_action: Return ROOT CAUSE FOUND to orchestrator (diagnose-only mode)

reasoning_checkpoint:
  hypothesis: "The room is not ready because (A) D-10's pin/topic/backfill steps had no owning task, checkpoint, or tracked todo — 05-VALIDATION's 'seed before flipping the footer' gate was dropped at planning, 05-04 explicitly moved seeding to after the promotion deploy (forced by the backfill-via-prod-auto-post design), and the open item then lived only as prose in the sign-off until UAT; AND (B) the seed kit's design is too narrow to produce a good new-member experience even if executed: it targets the welcome at #announcements while the 05-01 invite lands members in #feedback (which gets only a topic, no opener despite 05-03's must-have), it relies on a pin (hidden behind the pin icon, in a channel that fills with auto-posts), and nothing in the phase defines rules, onboarding, permissions, branding, or landing-channel settings — with D-03's two-channel limit blocking Discord's native Onboarding (needs >=7 default channels)."
  confirming_evidence:
    - "DISCORD-SEED.md:28 instructs pinning; OPS-01 Part 7 sign-off + 05-04-SUMMARY:141 + 05-VERIFICATION say hand-posting 'not yet confirmed done'; UAT 16: 'It's not pinned.'"
    - "Only 2 human-action checkpoints exist in the phase (05-01 T1 server creation, 05-04 T2 deploy auth); none owns seeding; no WINDOWS/todo row tracks it"
    - "05-VALIDATION.md:71 required seed content live 'before flipping the site-wide footer/invite link live'; 05-04-PLAN:58 moved seeding to 'after this deploy and outside any executable plan'; commits show promotion ~27h after server creation"
    - "05-01-PLAN:32-33,222 invite created from #feedback; DISCORD-SEED.md posts welcome in #announcements and has no #feedback opener; 05-03-PLAN:24,34 promised one"
    - "Discord docs: Onboarding needs >=7 default channels (>=5 @everyone-sendable); Welcome Screen/Server Guide need Community mode which needs rules + updates channels"
  falsification_test: "If the developer reports a seeding checkpoint was executed and pinned-then-unpinned, or the invite actually targets #announcements with the welcome visible on landing, cause B's landing-channel mismatch is falsified; if any tracked task/todo for seeding existed, cause A is falsified. Neither was found in any phase artifact."
  fix_rationale: "Diagnose-only. A fix must (1) give the Discord refresh an owned, checkpointed human-action task with a verifiable checklist (so it cannot silently lapse again), and (2) redefine what 'set up for new folks' means — decide landing channel, rules, Community mode/Server Guide vs D-03, permissions, branding — and rewrite the seed kit into that checklist + copy. Doing only (1) re-runs a design that still lands people in a near-empty #feedback."
  blind_spots: "Cannot observe the live server: whether the welcome was posted at all (vs posted-but-unpinned), whether topics are set, which channel the invite actually targets, whether Discord's default #general/General voice channels were deleted, whether @everyone can post in #announcements, and whether Magtheridon/Archimonde (or excluded reports) already auto-posted via homepage renders. Server Guide may be enableable without full Onboarding — confirm in the Discord UI."
  candidate_causes:
    - "process: no owning task/checkpoint/todo for D-10 execution; validation gate dropped; seeding reordered after promotion"
    - "spec/docs: seed kit scope too narrow; welcome targeted at wrong channel vs invite landing; no #feedback opener; DISCORD.md 'no human posts here' contradicts pinning a human welcome in #announcements"
    - "environment/platform: Discord pins are low-visibility; Onboarding/Welcome Screen/Server Guide gated on Community mode and >=7 channels, incompatible with D-03"
    - "data: #announcements content is uncurated (every public report, possibly homepage-triggered), burying the welcome"
  and_gate: "yes — the reported symptom (not pinned) needs only cause A, but the developer's widened scope ('set up nicely for new folks') fails unless BOTH A (never executed/verified) and B (design insufficient/undefined) are addressed; closing A alone reproduces a room whose landing channel is #feedback with no message."

## Symptoms

expected: In the ParseForge Discord, the welcome message from docs/DISCORD-SEED.md is posted AND pinned, #announcements and #feedback have their channel topics set, and the two remaining backfill reports (Magtheridon yGR3dVTwr71Hc68D fight 18; Archimonde n6zb8WYBcf1LGKNa fight 103) have auto-posted their cards. A first-time visitor arriving from the site footer's "Join the Discord" link sees a real, active room — not two cards and two empty channel names. (Roadmap Phase 5 success criterion 1.)
actual: User reported "It's not pinned." Developer follow-up: "I think we should probably do a refresh of the Discord in general and make sure it's setup nicely for new folks."
errors: None reported
reproduction: Test 16 in .planning/phases/05-community-cross-promotion/05-UAT.md
started: Discovered during UAT (2026-09-26/27), after the 05-04 production ship gate; verifier had flagged D-10 seeding "infrastructure-met, seeding-pending"

## Eliminated

- hypothesis: The seed kit never told the developer to pin the welcome message (content gap)
  evidence: docs/DISCORD-SEED.md line 28 says "Post and pin this in `#announcements`"; 05-03-PLAN Task 2 line 213 required it.
  timestamp: 2026-09-27

- hypothesis: The site-side entry point is wrong (invite URL mismatch / wrong server / wrong rel) and causes the not-ready room
  evidence: lib/cross-promo.ts PARSEFORGE_DISCORD_INVITE_URL == docs/DISCORD.md invite; Footer.tsx renders it site-wide; UAT tests 1-2 passed. The site cannot set pins/topics/landing channel. (Invite's live validity and landing channel remain developer-observable only.)
  timestamp: 2026-09-27

- hypothesis: A Discord platform/permission limitation prevented pinning in the webhook channel
  evidence: The server owner (sole admin, D-02) holds every permission including pin; nothing in the phase records an attempted-and-failed pin — the sign-off says the hand-posting "has not been confirmed as done". Reasoned from D-02 + docs, not directly observed in Discord.
  timestamp: 2026-09-27

## Evidence

- timestamp: 2026-09-27
  checked: .planning/debug/knowledge-base.md (Phase 0)
  found: No knowledge base exists; no prior resolved sessions. MemPalace not available in this environment.
  implication: No known-pattern candidate; proceed with open investigation.

- timestamp: 2026-09-27
  checked: docs/DISCORD-SEED.md (full)
  found: Seed kit DOES instruct pinning ("## Welcome message — Post and pin this in `#announcements`", line 28) and gives exact channel topics (lines 21-24) and a 3-row backfill table. It is written entirely as a to-do list addressed to the developer ("Nothing here is automated: the developer runs every step by hand"). Its "Before you post" checklist (lines 14-17) makes the 05-04 PRODUCTION deploy a precondition for the backfill. It contains NO #feedback opener message (topic only), no rules/guidelines, no onboarding/Server Guide, no roles, no server icon/banner/description, no invite-landing-channel guidance, no channel-permission guidance.
  implication: Pinning is not missing from the instructions — the failure is that the instructions were never executed (and nothing verified them). The kit's scope is also much narrower than "set up nicely for new folks".

- timestamp: 2026-09-27
  checked: docs/DISCORD.md
  found: "#announcements — written by an incoming webhook — no human posts here directly" (line 13) CONTRADICTS DISCORD-SEED.md's "Post and pin this [welcome] in #announcements". DISCORD.md records the invite URL and "never expire, unlimited uses" but does NOT record which channel the invite lands on. No channel-permission record (whether @everyone can post in #announcements), no record of whether Discord's "Create My Own" default #general text / General voice channels were deleted.
  implication: Internal contradiction about where human-posted welcome content lives; landing channel and permissions are unrecorded — the repo has no source of truth for what a new member actually sees.

- timestamp: 2026-09-27
  checked: 05-01-PLAN.md user_setup + Task 1 instructions (lines 26-33, 213-224)
  found: The invite was specified as "Create a permanent, never-expiring, unlimited-use invite link for #feedback" (step 4: "In #feedback → Invite People → Edit invite link"). Server creation step is "Add a Server → Create My Own" + "Create exactly two text channels" — no instruction to delete Discord's auto-created default channels. UAT test 9 ("exactly #announcements and #feedback") was source: automated, i.e. verified against docs/DISCORD.md text, not the live server.
  implication: A new member following the footer invite lands in #feedback — which per the seed kit has only a topic and no message — while the welcome message was designed for #announcements (a different channel). Even if pinned as instructed, the welcome would not be in the landing channel, and pins are only visible via the pin icon. Whether default #general/voice channels still exist is unverified.

- timestamp: 2026-09-27
  checked: 05-CONTEXT.md D-10, ROADMAP Phase 5 notes, REQUIREMENTS COMM-01, 05-VALIDATION.md line 71
  found: D-10: "The developer seeds the server manually ... Running the server day to day stays a human task outside the GSD-tracked plan; Claude's plan produces the server/channels/bot and the seed content, then hands off." ROADMAP sequencing: "COMM-01 → seed activity 1–2 weeks → site-wide promotion → SHARE-04"; ROADMAP resolution note: empty-room risk "mitigated by D-10's seeding before site-wide promotion". COMM-01: "seeded activity for 1–2 weeks, then promoted site-wide". 05-VALIDATION.md manual row: "Developer confirms ... welcome message + backfilled seed posts are live, before flipping the site-wide footer/invite link live".
  implication: Every upstream artifact required seeding BEFORE promotion, with a developer confirmation gate.

- timestamp: 2026-09-27
  checked: task types across 05-01..05-04 PLANs; 05-04-PLAN flagged_assumptions line 58; 05-04 Task 2 checkpoint
  found: Only two checkpoint:human-action tasks exist in the phase (05-01 Task 1 server creation; 05-04 Task 2 deploy authorization). No task — checkpoint or auto — owns posting/pinning the welcome, setting topics, or opening backfill URLs. 05-04's flagged assumption explicitly moved seeding: "the 1–2 week seeding window the ROADMAP names runs after this deploy and outside any executable plan". The 05-04 Task 2 deploy checkpoint lists DISCORD-SEED.md "Before you post" only as "the checklist that becomes actionable the moment this deploy lands" — not as a precondition. 05-VALIDATION.md's "confirm seed content live before flipping the footer" row was never turned into a task.
  implication: The validation contract's seeding gate was dropped between VALIDATION and PLAN; the pin/topic/backfill steps had no owner inside the tracked workflow and no verification until UAT.

- timestamp: 2026-09-27
  checked: 05-03-PLAN.md lines 185, 206-208 vs DISCORD-SEED.md backfill design
  found: 05-03 says the kit exists "so the server has real content in it before plan 05-04 promotes it site-wide", but also requires "the production deploy from plan 05-04 has gone out" before the backfill because the backfill works by opening URLs so the SHIPPED prod auto-post fires. The 05-04 deploy is the same deploy that ships the site-wide footer.
  implication: Structural ordering contradiction — backfill-through-the-real-auto-post cannot precede promotion, because promotion and the auto-post go live in one deploy. Seeding-before-promotion was impossible as designed (unless the footer were feature-flagged or the welcome/topics done separately first).

- timestamp: 2026-09-27
  checked: git commit timestamps
  found: Server recorded 4c010d9 2026-09-24 12:15 PDT; seed kit bc35038 2026-09-25 00:38 PDT; ParseForge prod deploy recorded 52bad34 2026-09-25 15:49 PDT.
  implication: Site-wide promotion went live ~27 hours after the server was created — not after a 1–2 week seeding window.

- timestamp: 2026-09-27
  checked: 05-03-PLAN must_haves truth line 24 + artifact line 34 vs Task 2 structure and DISCORD-SEED.md; 05-VERIFICATION human item 1
  found: 05-03's must-have truth promises "a welcome message, a #feedback opener, and a concrete backfill list"; the Task 2 seven-heading structure omits a #feedback opener and the shipped kit has none. 05-VERIFICATION expects "a populated #feedback opener". 
  implication: Spec drift — the channel new members land in (#feedback, per the invite spec) was promised an opener and never got one drafted.

- timestamp: 2026-09-27
  checked: docs/OPS-01-SHIP-GATE.md Part 7 Sign-off; 05-04-SUMMARY; 05-VERIFICATION; REQUIREMENTS.md
  found: Sign-off 2026-09-25: COMM-01 "infrastructure-met, seeding-pending" — "the developer's own hand-posting of the welcome message and backfill (D-10) has not been confirmed as done". REQUIREMENTS.md nonetheless marks COMM-01 [x] Complete. 05-VERIFICATION truth 2 routed to human verification.
  implication: The gap was known and honestly flagged but tracked only as prose; no todo/checkpoint forced closure, so it surfaced only at UAT.

- timestamp: 2026-09-27
  checked: lib/cross-promo.ts, app/components/Footer.tsx, app/components/LandingHero.tsx
  found: PARSEFORGE_DISCORD_INVITE_URL = "https://discord.gg/rYQB5ftUh9" (single source of truth, matches docs/DISCORD.md). Footer renders it site-wide, target=_blank, rel "noopener noreferrer nofollow". LandingHero keeps discord.gg/bigyikes (different community). Nothing site-side is wrong; the site cannot express which channel the invite lands on — that is a property of the invite object in Discord.
  implication: Site entry point is correct and not the root cause; landing channel/expiry can only be confirmed in the Discord UI (Server Settings → Invites).

- timestamp: 2026-09-27
  checked: .planning/WINDOWS.md, .planning/todos/pending/, phase deferred-items.md
  found: No WINDOWS row, pending todo, or deferred item tracks executing D-10 seeding (pin/topics/backfill). The only Discord-seed WINDOWS row (#20) is about homepage-curl flakiness in the seed-kit gate.
  implication: After the 2026-09-25 sign-off, the open seeding obligation lived only as prose in Part 7 / 05-04-SUMMARY / 05-VERIFICATION — nothing machine-tracked it to closure.

- timestamp: 2026-09-27
  checked: Discord support docs (Community Onboarding FAQ, Server Guide FAQ, Enabling Your Community Server, Welcome Screen, Rules Screening, Invites 101) via web search
  found: (1) Welcome Screen, Server Guide, Onboarding require Community mode; enabling Community requires a rules channel and a community-updates channel plus verification-level/explicit-content-filter settings. (2) Onboarding requires >=7 Default Channels with >=5 allowing @everyone View+Send. (3) Rules Screening makes members agree to rules before they can talk. (4) Without Onboarding, a new member lands in the channel the invite was created from ("send an invite from that channel").
  implication: "Set up nicely for new folks" in Discord's own terms (rules, Welcome Screen/Server Guide, onboarding) is structurally incompatible with D-03's exactly-two-channel decision — full Onboarding cannot be enabled on a 2-channel server, and Community mode itself needs a rules channel + updates channel. D-03 must be revisited (or a reduced checklist chosen) before a refresh can be specified. With no Onboarding, the landing channel is the invite's channel (#feedback per 05-01 spec).

- timestamp: 2026-09-27
  checked: lib/report-meta.ts:56-86, app/components/FeaturedReports.tsx, app/page.tsx (revalidate=3600), Next.js after() docs
  found: getReportMeta schedules after(() => maybeAnnounceReport(code, report)) on every successful public load. FeaturedReports (homepage) calls getReportMeta for the demo + up to 6 recent codes. Next.js docs: after() in a static page runs at build time or whenever the page is revalidated. 05-RESEARCH/05-REVIEW never mention the homepage as an announce trigger. Counter-evidence: 05-04's post-deploy homepage curls did NOT claim CyhwP713Dqf8RWvZ (its first /analyze fetch still announced), so at least the first post-deploy homepage render did not announce it (likely served the build-time prerender whose getRecentReports fails with "Dynamic server usage").
  implication: UNVERIFIED secondary risk: homepage renders/revalidations may already have auto-posted the Magtheridon/Archimonde backfill cards (making "open each URL once" a no-op) and possibly other homepage-listed reports the seed kit excluded on brand-fit grounds (e.g. q9dwBX6Z2vg1QKD4 retail M+). #announcements content/order is not curated by the seed kit at all. Developer must look at the channel before running backfill. Not the root cause of the pin gap.

## Resolution

root_cause: "(A) Process: Phase 5 never gave D-10 seeding an owner — no plan task, human-action checkpoint, WINDOWS row, or todo covers posting/pinning the welcome, setting topics, or running the backfill; 05-VALIDATION's 'seed before flipping the footer' manual gate was dropped at planning, 05-04 explicitly deferred seeding to after the promotion deploy (the seed kit's backfill-through-the-prod-auto-post design made seed-before-promote impossible), and the gap was recorded only as prose ('infrastructure-met, seeding-pending') while COMM-01 was marked Complete — so nothing forced it closed before UAT; (B) Spec: even if executed, the seed kit's design doesn't produce a good first visit and 'set up nicely for new folks' is undefined anywhere — the 05-01 invite lands members in #feedback, which the kit gives only a topic (the #feedback opener promised in 05-03's must-haves was never drafted), while the welcome goes to #announcements as a pin (hidden behind the pin icon, buried by uncurated auto-posts, and contradicting DISCORD.md's 'no human posts here'); there is no rules/guidelines, Community mode/Welcome Screen/Server Guide, permissions, branding, or invite-landing-channel spec, and D-03's exactly-two-channel decision blocks Discord's native Onboarding (needs >=7 default channels) and Community mode (needs rules + updates channels)."
fix: (diagnose-only mode — not applied)
verification:
files_changed: []
fix_split:
  repo_work:
    - "Rewrite docs/DISCORD-SEED.md into a complete new-member setup checklist + copy: landing channel decision, channel list/order/topics, permissions per channel, pinned welcome placement, #feedback opener, short rules/guidelines text, Community/Server Guide/Welcome Screen settings (if D-03 is revised), server icon/banner/description, invite settings, backfill check-first step, and a per-item 'done' column the developer ticks"
    - "Reconcile docs/DISCORD.md (landing channel, channel list, permissions, 'no human posts here' contradiction, record which channel the invite targets and the verified never-expire setting)"
    - "Record a D-03 revision (or explicit reaffirmation) in 05-CONTEXT/phase decisions if more channels (#rules/#welcome/#start-here, private mod-updates) are added"
    - "Plan a checkpoint:human-action task owning the refresh with a verifiable resume signal, plus a WINDOWS/todo row so it cannot lapse; update OPS-01 Part 7 / REQUIREMENTS COMM-01 addendum when closed"
    - "Optional/separate: decide whether homepage (FeaturedReports -> getReportMeta -> after(maybeAnnounceReport)) should be an announce trigger — affects #announcements curation; out of G-05-16's direct scope"
  developer_only_discord_ui:
    - "Pin the welcome message (and post #feedback opener) where new members actually land"
    - "Set channel topics; set per-channel permissions (e.g. @everyone read-only in #announcements)"
    - "Check/re-target the invite (Server Settings -> Invites): landing channel, never-expire, unlimited — keep the same code rYQB5ftUh9 if possible, else update lib/cross-promo.ts"
    - "Delete any leftover default #general / General voice channel (or decide to keep per revised D-03)"
    - "Optionally enable Community mode, rules channel, Rules Screening, Welcome Screen/Server Guide; set server icon/banner/description; set System Messages channel"
    - "Look at #announcements before opening the Magtheridon/Archimonde URLs — they (and possibly excluded reports) may already have auto-posted"
