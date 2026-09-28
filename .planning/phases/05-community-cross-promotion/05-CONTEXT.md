# Phase 5: Community & Cross-Promotion - Context

**Gathered:** 2026-09-23
**Status:** Ready for planning
**Revised:** 2026-09-27 — G-05-16 gap closure (D-03 revision, D-07 refinement, D-10 ownership). Original decision text is kept verbatim; each revision sits directly beneath the decision it changes.
**Revised:** 2026-09-28 — D-10 revision (plan 05-07 checkpoint), then three developer decisions taken mid-execution of the gap closure: D-11 (D-A, crawler filter + `#announcements` purge, plans 05-09 and 05-08), D-12 (D-B, role picker answered by parseforge.gg, plan 05-10), D-13 (D-C, `#log-review` / `#changelog` / role additions, already applied). Same convention: nothing above is reworded.

<domain>
## Phase Boundary

Feedback and new-report activity currently land in the owner's personal Discord DMs. This phase
stands up a real, owned ParseForge community (a dedicated Discord server) and wires two-way
cross-promotion between ParseForge and its sister product LootList+ — so a visitor on either site
can reach the other, and new public ParseForge reports auto-post to Discord using the Phase 3
awards card. Sequencing (per ROADMAP): stand up the server (COMM-01) → seed activity for 1–2
weeks → promote site-wide → ship the auto-post bot (SHARE-04, sequenced after COMM-01 exists).

Out of scope: comments/forums or any new interactive community feature beyond Discord + links
(new capability, own phase); moderation tooling beyond "the owner moderates it personally";
changing LootList+'s own product surfaces beyond its footer/nav link and reusing its existing
Discord-announcement pattern as prior art.

</domain>

<decisions>
## Implementation Decisions

### Discord server structure (COMM-01)
- **D-01:** **A new, dedicated ParseForge Discord server** — not a channel/section inside
  LootList+'s existing server. — **Reversibility:** costly — migrating an established community
  into a different server later means re-inviting every member; the empty-room risk this creates
  is deliberately accepted and must be covered by seeding (D-08) before site-wide promotion.
- **D-02:** **Moderated solely by the developer (Alexander)** — same as today's personal-DM
  feedback flow, just moved into a channel. No shared moderation with LootList+'s team (a
  consequence of D-01: separate server, separate mod surface).
- **D-03 (Claude's discretion, exercised):** **Minimal channel set: `#announcements` +
  `#feedback`.** Matches COMM-01's own "minimal channels" wording exactly — `#announcements` is
  where SHARE-04's auto-posted reports land, `#feedback` replaces the personal-DM flow. A
  `#general` channel is deliberately NOT included at launch — an extra empty channel makes a
  brand-new server look emptier, not less; add it later once there's organic reason to chat.
- **D-03 revision (2026-09-27, developer decision at G-05-16 gap closure):** **Three channels: `#welcome` + `#announcements` + `#feedback`.** `#welcome` is read-only for `@everyone`; the permanent invite lands there, and it holds the welcome message and short ground rules. `#announcements` stays auto-posts only and read-only for `@everyone`. `#feedback` stays open. **No Community mode** (no Rules Screening, Welcome Screen, Server Guide or Onboarding). Reason: UAT test 16 found the welcome unpinned, and the G-05-16 diagnosis (`.planning/debug/discord-onboarding-not-ready.md`) showed the two-channel design could not give a newcomer a good first screen even if fully executed — the invite landed in an empty `#feedback`, the welcome was a pin buried under auto-posts in `#announcements`, and `docs/DISCORD.md` said no human posts there. A read-only landing channel fixes all three without Onboarding's seven-default-channel requirement. D-03's original reasoning against an empty `#general` still holds: `#welcome` is not a chat channel. — **Reversibility:** reversible (a channel and an invite can be removed).
- **D-13 (D-C, 2026-09-28, developer decision after plan 05-07; already applied, recorded here only):** **Five channels and a role set.** `#log-review` (open to `@everyone`, 30-second slowmode, pinned how-to-ask guide) and `#changelog` (read-only for `@everyone`) join `#welcome`, `#feedback` and `#announcements`. Roles: `Developer` (Zev), `Bug Hunter` (given by Zev to anyone whose report led to a fix), `Raid Leader`, the nine TBC classes, `Tank`, `Healer`, `DPS`, `TBC`, `Classic` — none carry permissions, none are mentionable, none self-assignable until D-12 ships. The ParseForge bot applied all of it on 2026-09-28 (`docs/DISCORD.md` `## Channels` and `## Setup automation`); no plan work follows from this entry. Reason: `#log-review` hosts the one conversation only this server can (why a parse came in low), and `#changelog` closes the loop on feedback. The D-03 revision's "three channels" above is superseded by five; `#general` stays absent for D-03's original reason (revisit around 50 members). — **Reversibility:** reversible (channels and roles can be removed).
- **D-12 (D-B, 2026-09-28, developer decision, "Buttons via parseforge.gg"):** **Members self-assign the existing roles through role-picker buttons in `#welcome`, answered by parseforge.gg itself: a Discord HTTP interactions endpoint on Vercel that verifies each request's Ed25519 signature against the application's public key. No always-on gateway bot.** Setting the application's Interactions Endpoint URL routes every interaction to that endpoint, including the gateway bot's registered `/raid` and `/analyze` slash commands; the developer's option text was "/raid and /analyze would move there too or be retired", leaving the choice to planning. Only the D-13 roles meant for members are grantable (never `Developer`, `Bug Hunter`, `@everyone` or a managed role). Built, deployed and switched on by plan 05-10 behind its own production-deploy go-ahead. — **Claude's discretion, exercised in plan 05-10: retire `/raid` and `/analyze`** (unregister them after recording their definitions; the endpoint answers any stale invocation with a pointer to parseforge.gg). Reason: the gateway bot has been offline since its token was reset on 2026-09-28, so the commands already fail for anyone who tries; porting is not small (both commands call analyses that routinely exceed Discord's 3-second first-response window, so an HTTP port needs deferred responses and follow-up edits, plus roughly 400 lines of command and embed code from `bot/src/`, plus a new public path onto the WCL quota); the bot's passive link detection cannot run over HTTP at all. Retiring is the smaller, safer change and is undone by re-registering from `bot/src/index.ts`. — **Reversibility:** reversible (clearing the Interactions Endpoint URL returns interactions to the gateway; commands re-register from `bot/src/index.ts`).
- **D-04 (Claude's discretion, exercised):** **Discovery = a plain Discord invite link in
  nav/footer, not an embedded live widget.** A widget honestly shows the member count — on a
  server that starts at zero, that undercuts the exact "not an empty room" goal COMM-01 states
  until seeding (D-08) has run. A bare link carries no such signal; revisit a widget once the
  server has real, visible activity.

### Auto-post bot behavior (SHARE-04)
- **D-05:** **Every new public report triggers a post** — no engagement/size filter. Matches
  ROADMAP's literal wording ("new public reports auto-post"); simplest rule to implement and
  reason about.
- **D-06:** **The post uses the Phase 3 awards card (`view=awards`), not the plain report card.**
  Since a report has multiple fights and the awards card is per-fight (03-CONTEXT D-07: any single
  fight, kills and wipes, is eligible), this means picking **one fight per report to feature** —
  which fight is Claude's discretion during planning/research (a reasonable default: the report's
  last recorded kill, falling back to its longest/most notable wipe if there is no kill yet).
- **D-07:** **ParseForge fires the Discord webhook directly** when a report becomes public — no
  dependency on LootList+'s repo or its `discord-bot`/polling for this specific trigger. The
  existing `recordRecentReport`/sitemap "report just went public" moment is the natural hook
  point. LootList+'s `lib/discord-loot-announcements.ts` remains valuable prior art for HOW to
  format and send a Discord webhook post reliably, even though ParseForge owns the trigger.
- **D-07 refinement (2026-09-27, developer decision at G-05-16 gap closure):** the webhook fires only from a real, request-time `/analyze/{code}` render (`announceAnalyzeRender` in `lib/report-meta.ts`, plan 05-05). The ISR homepage (`FeaturedReports` → `getReportMeta`) and any build or revalidation render never post. `recordRecentReport` stays exactly where it was — only the Discord side effect moved. D-05 (every new public report) and D-06 (the featured-fight rule) are unchanged.
- **D-11 (D-A, 2026-09-28, developer decision, "Filter crawlers + purge"):** **(a) Announcements come only from real people's `/analyze` views: `announceAnalyzeRender` schedules nothing when the request's user agent belongs to a crawler, bot, headless browser or link unfurler (`Discordbot` included — an unfurl is not a person viewing the report) or is missing; this ships in plan 05-08's production deploy (plan 05-09 builds it). (b) After that deploy, the `#announcements` backlog is bulk-deleted, keeping only the four known cards (demo `ZjKgNYxVcAqR8pGJ`, C'Thun `CyhwP713Dqf8RWvZ`, Magtheridon `yGR3dVTwr71Hc68D`, Archimonde `n6zb8WYBcf1LGKNa`) and every card posted at or after the deploy.** The developer selected "Filter crawlers + purge (Recommended)". Reason: WINDOWS #28 — `#announcements` holds at least 5,293 webhook cards (about 4,292 on 2026-09-26, 794 on 2026-09-27, 14 by 03:10Z on 2026-09-28), far beyond human traffic (about 1k Google clicks a month in total). The most plausible driver is crawlers rendering the public `/analyze` pages the sitemap lists (up to 10,000), which the 05-05 trigger does not filter; that stays a hypothesis until plan 05-08's post-deploy logs (the new `ua_class` key) confirm it. **Deadline:** Discord's bulk delete only accepts messages younger than 14 days and the oldest backlog cards date from about 2026-09-25/26, so the purge must run before about 2026-10-09; after that the remainder can only be deleted one message at a time, which needs a new developer decision. D-05 now reads "every new public report a person opens"; D-06 and the once-ever claim are unchanged, so a deleted card's report never reposts. — **Reversibility:** (a) reversible (a code change); (b) one-way (deleted Discord messages cannot be restored) — this entry is the developer's decision on that door, and plan 05-08's in-session deploy go-ahead names the purge before it runs.

### Feedback intake mechanism (COMM-01)
- **D-08 (Claude's discretion, exercised):** **Start with "just point people at the channel"** —
  the Discord invite link IS the feedback mechanism; no in-app feedback form/button this phase.
  Zero new site code, fastest to ship, matches this phase's `mvp` roadmap tag. An in-app
  "Send feedback → webhook" button (lower friction than "join Discord first") is a natural v2 if
  Discord-gated feedback volume proves too low — not built now, noted as a deferred idea below.

### Cross-promo placement & seeding (COMM-02)
- **D-09 (Claude's discretion, exercised):** **Footer on both sites, not nav.** ParseForge's own
  core-value/protected-elements discipline (`docs/PROTECTED-ELEMENTS.md`, established Phase 3) and
  LootList+'s existing `LandingFooter.tsx` both favor a lower-visual-weight placement that doesn't
  compete with each site's own primary action (ParseForge's paste box; LootList+'s core flow) —
  same reasoning already applied to ad placement in Phase 4. UTM params per REQUIREMENTS COMM-02:
  attribution instrumented in PostHog on both sides.
- **D-10 (Claude's discretion, exercised):** **The developer seeds the server manually**, but
  Claude prepares the material: a welcome message, a short set of `#announcements` starter posts
  (e.g. backfilling a handful of recent real public reports as awards-card posts so day one isn't
  empty), and the exact invite-link copy — the developer posts/invites, doesn't draft from
  scratch. Running the server day to day stays a human task outside the GSD-tracked plan; Claude's
  plan produces the server/channels/bot and the seed content, then hands off.
- **D-10 ownership (2026-09-27, G-05-16 gap closure):** the Discord new-member setup is no longer ownerless prose. `docs/DISCORD-SEED.md` is a checklist with a Done column; the developer works it at plan 05-07's `checkpoint:human-action`, whose resume signal is checked through Discord's public invite lookup; plan 05-08 opens the remaining backfill URLs after its deploy and closes the tracking row WINDOWS #26. Running the server day to day stays a human task, as before.
- **D-10 revision (2026-09-28, plan 05-07 checkpoint resolution):** the developer explicitly directed the orchestrator to perform the checklist ("Do it for me", "Stop asking me to do it") rather than working it by hand, superseding the "developer does every Discord-UI step by hand" clause above for this one refresh. The developer installed the existing ParseForge Discord application (id `1481197331482153031`) as a bot into the ParseForge server with scoped, non-Administrator permissions (View Channels, Send Messages, Embed Links, Read Message History, Manage Messages, Pin Messages, Manage Channels, Manage Roles, Manage Server, Create Invite, Send Messages in Threads, Create Public/Private Threads) and its token in `bot/.env` (gitignored); the bot then performed every checklist row via Discord's REST API, verified against the API itself, recorded in `docs/DISCORD-SEED.md` and `docs/DISCORD.md` `## Setup automation`. The bot holds no capability beyond what the checklist required and is not used for anything else. Running the server day to day stays a human task, unchanged.

### Claude's Discretion
- Exact channel names/topics beyond the `#announcements` + `#feedback` minimum (D-03).
- Which fight a multi-fight report's auto-post features (D-06) — document the exact rule chosen.
- Discord webhook implementation details (retry/failure handling so a webhook outage never blocks
  a report from becoming public — mirrors the "never fail an unfurl" principle from Phase 3's
  `/og` route).
- Exact UTM parameter names/values for the cross-promo links (D-09) and where in ParseForge's
  `PostHog` event naming convention (`snake_case`, `consent_gate_path` super property) the
  cross-promo click event fits.
- Server icon/branding, invite-link expiry/vanity settings, and the exact welcome-message/seed-post
  copy Claude drafts for D-10 (developer reviews before posting, same pattern as Phase 3's award
  pool review).
- Whether the feedback-button v2 idea (deferred, D-08) gets its own future phase or folds into a
  later community iteration.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Phase requirements & sequencing
- `.planning/ROADMAP.md` `### Phase 5: Community & Cross-Promotion` — goal, 5 success criteria,
  multi-repo note, in-phase sequencing (COMM-01 → seed 1–2 weeks → promote → SHARE-04)
- `.planning/REQUIREMENTS.md` — COMM-01, COMM-02, SHARE-04 (this phase); OPS-01 standing gate
  (every user-facing change ships with PostHog + GSC verification)
- `.planning/PROJECT.md` — "Feedback source today: owner's personal Discord (uncomfortable)"
  (Context section), "Connect LootList+ ↔ ParseForge" / "Stand up a proper community/feedback
  channel" (Active requirements), Brand constraint, manual-confirmed-deploys constraint

### Prior-phase decisions that bind this phase
- `.planning/phases/03-share-loop/03-CONTEXT.md` — D-05/D-06/D-07/D-08 (the `view=awards` card,
  its Raid-tab panel, and its Satori/OG rendering — SHARE-04 unfurls this exact card, do not
  rebuild it); D-15 (protected-elements doc+machine-check pattern — a new cross-promo link is a
  candidate protected element if it risks being crowded); D-14/D-16 (PostHog event naming +
  `consent_gate_path` convention the cross-promo click event and the webhook post must follow)
- `.planning/phases/04-ads-live/04-CONTEXT.md` — D-02 (placement-vs-protected-elements discipline
  — the same "never crowd the core flow" principle applies to footer cross-promo links); the
  `AD_SLOTS`/env-flag pattern in `lib/ads.ts` as a possible analog for a feature-flagged webhook
  bot

### Multi-repo — the other side of this phase
- `/Users/alexander.mayes/Code/personal/loot-list-plus` — sister repo (Next.js + Supabase, deployed
  on Railway, separate GitHub repo `alexandermayes/loot-list-plus`). NOTE: this path uses the
  user's actual home directory (`Code/personal/loot-list-plus`), not the `Code/loot-list-plus`
  path some prior planning docs reference — verify the real path before any cross-repo work.
- `/Users/alexander.mayes/Code/personal/loot-list-plus/discord-bot` — existing Discord bot
  infrastructure; reusable prior art for hosting/running a bot process
- `/Users/alexander.mayes/Code/personal/loot-list-plus/lib/discord.ts` and
  `lib/discord-loot-announcements.ts` — existing "post an announcement to Discord" pattern already
  proven in production there; the closest existing reference for D-06/D-07's webhook post format,
  even though ParseForge owns the trigger (D-07)
- `/Users/alexander.mayes/Code/personal/loot-list-plus/app/components/landing/LandingFooter.tsx` —
  existing footer component; the natural home for the ParseForge cross-promo link (D-09)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `app/og/route.tsx` `view=awards` branch (Phase 3) — the exact card SHARE-04's Discord post
  unfurls; no new card rendering needed, only a webhook post whose URL points at this route.
- `lib/kv-cache.ts` / the `pf:recent_reports` Redis sorted set + `recordRecentReport` — already
  fires the moment a report becomes public (feeds the sitemap today); the natural hook point for
  D-07's webhook trigger rather than a new detection mechanism.
- `app/components/Navbar.tsx` — ParseForge's existing nav component; has no footer today (none
  found in `app/` — a footer component does not yet exist and would need to be created for D-09,
  or the cross-promo link could live in an existing bottom-of-page location — check during
  planning).
- LootList+'s `lib/discord-loot-announcements.ts` — read this file directly during planning for
  the exact webhook payload shape/formatting pattern already proven in production there.

### Established Patterns
- Docs-plus-machine-check pattern (`seo-invariants`, `token-audit`, `theme-parity`,
  `protected-elements`) — if the cross-promo link becomes a protected element, extend
  `scripts/protected-elements.mjs` rather than adding a new checker.
- PostHog: `posthog.capture("snake_case_event", { …, consent_gate_path })` — the cross-promo click
  and any webhook-post event should follow this exact convention.
- Manual Vercel CLI deploys, preview-first before prod, developer confirms every prod deploy
  (CLAUDE.md) — applies to ParseForge's side; LootList+ deploys via Railway, a different pipeline
  needing its own confirmation (per ROADMAP's own multi-repo note).
- OPS-01 standing gate: every user-facing change ships WITH PostHog instrumentation and is
  GSC-verified — applies to both the Discord discovery link and the cross-promo footer links.

### Integration Points
- ParseForge: wherever the "report just went public" moment lives today (near
  `recordRecentReport`) gets the new webhook-post side effect; a new footer component (or an
  existing bottom-of-page slot) gets the LootList+ link; `docs/PROTECTED-ELEMENTS.md` may need a
  new row.
- LootList+: `app/components/landing/LandingFooter.tsx` gets the ParseForge link;
  `lib/discord-loot-announcements.ts` is read (not necessarily called) as the webhook-formatting
  reference.

</code_context>

<specifics>
## Specific Ideas

- The new Discord server should not look empty the day it's promoted — D-10's seed content
  (welcome message + a handful of backfilled real-report award-card posts) exists specifically to
  avoid the empty-room outcome the ROADMAP itself names as a risk.
- The feedback flow should feel like a direct continuation of "DMing the developer today," just
  moved somewhere durable and less personally intrusive — not a formal support-ticket system.
- Cross-promo copy on both sides should read as "here's another tool you'll like from the same
  person/team," not a generic ad — matches this project's brand-preservation constraint.

</specifics>

<deferred>
## Deferred Ideas

- **In-app "Send feedback" button posting via webhook** (lower friction than requiring a Discord
  join first) — deferred v2 of COMM-01's feedback intake (D-08); revisit if Discord-gated feedback
  volume proves too low.
- **An embedded live Discord widget** on the site (vs. a plain invite link, D-04) — revisit once
  the server has real, visible member activity worth showing off.
- **`#general` / broader chat channels** — deliberately excluded from the minimal launch channel
  set (D-03); add once there's organic reason for people to hang out beyond announcements/feedback.
- **Shared moderation with LootList+'s team** — not applicable given D-01's dedicated-server
  choice; would only become relevant if the community structure decision were revisited later.
- **Discord Community mode** (Rules Screening, Welcome Screen, Server Guide, Onboarding) — declined by the developer on 2026-09-27 (D-03 revision). Onboarding needs at least seven default channels; revisit only if the server outgrows three.
- **Porting `/raid` and `/analyze` to the parseforge.gg interactions endpoint** (deferred 2026-09-28 at D-12; plan 05-10 retires them instead). Needs deferred responses plus follow-up edits for analyses slower than 3 seconds, and a rate-limited path onto the WCL quota; revisit only if members ask for in-Discord analysis. The gateway bot's passive "Analyze on ParseForge" link button cannot move to HTTP at all.
- **Deleting `#announcements` backlog cards one at a time** once they pass Discord's 14-day bulk-delete window (D-11 deadline, about 2026-10-09) — not approved; needs its own developer decision if the purge misses the window.

### Reviewed Todos (not folded)
- `wow-forever-support.md` (score 0.2, keyword-only match on "phase") — World of Warcraft Forever
  era support; unrelated to community/cross-promotion, not actionable until WCL exposes Forever
  logs. Already reviewed-and-deferred identically in Phase 3's and Phase 4's own CONTEXT.md files.

</deferred>

---

*Phase: 5-Community & Cross-Promotion*
*Context gathered: 2026-09-23*
