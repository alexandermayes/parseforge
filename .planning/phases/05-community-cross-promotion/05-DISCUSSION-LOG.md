# Phase 5: Community & Cross-Promotion - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-09-23
**Phase:** 5-Community & Cross-Promotion
**Areas discussed:** Discord server structure, Auto-post bot behavior (SHARE-04), Feedback intake mechanism (COMM-01), Cross-promo placement & seeding (COMM-02)

---

## Discord server structure

| Option | Description | Selected |
|--------|-------------|----------|
| New dedicated ParseForge server | Full control, purpose-built, starts empty | ✓ |
| Section within LootList+'s Discord | Instant existing members, avoids empty-room risk | |
| You decide | | |

**User's choice:** New dedicated ParseForge server

| Option | Description | Selected |
|--------|-------------|----------|
| #feedback + #announcements only | Minimal, matches COMM-01 wording | |
| Add #general chat too | Less one-way, more to seed/moderate | |
| You decide | | ✓ |

**User's choice:** You decide → Claude selected the minimal `#announcements` + `#feedback` set (D-03), deliberately excluding `#general` at launch.

| Option | Description | Selected |
|--------|-------------|----------|
| Just you | Same as today's DM flow, moved into a channel | ✓ |
| Shared with LootList+'s mod team | Only fits the shared-server option | |
| You decide | | |

**User's choice:** Just you (Alexander)

| Option | Description | Selected |
|--------|-------------|----------|
| A Discord invite link in the nav/footer | Simple, matches "widget/link" wording | |
| An embedded live Discord widget | Shows real activity, new embed + CSP entry | |
| You decide | | ✓ |

**User's choice:** You decide → Claude selected a plain invite link (D-04) — a widget would honestly show a starting member count of ~0, undercutting the "not an empty room" goal until seeding has run.

**Notes:** The dedicated-server choice makes the empty-room risk real and load-bearing for the seeding decision later in this same discussion (D-10).

---

## Auto-post bot behavior (SHARE-04)

| Option | Description | Selected |
|--------|-------------|----------|
| Every new public report | Simple, matches ROADMAP wording literally | ✓ |
| Filtered (e.g. real raid size, has a kill) | Keeps the channel from filling with noise | |
| You decide | | |

**User's choice:** Every new public report

| Option | Description | Selected |
|--------|-------------|----------|
| The Phase 3 awards card (per-fight) | More engaging, reuses existing infra | ✓ |
| The plain report card (whole report) | Simpler one-post-per-report mapping | |
| You decide | | |

**User's choice:** The Phase 3 awards card (per-fight) — this means a fight-selection rule is needed since a report has multiple fights (recorded as Claude's Discretion, D-06).

| Option | Description | Selected |
|--------|-------------|----------|
| ParseForge fires a webhook to Discord directly | No LootList+ dependency, uses the existing recordRecentReport moment | ✓ |
| LootList+'s discord-bot polls ParseForge | Reuses the existing bot pattern more directly, more cross-repo moving parts | |
| You decide | | |

**User's choice:** ParseForge fires a webhook to Discord directly

**Notes:** LootList+'s `lib/discord-loot-announcements.ts` remains useful as a formatting/reliability reference even though ParseForge owns the trigger.

---

## Feedback intake mechanism (COMM-01)

| Option | Description | Selected |
|--------|-------------|----------|
| Just point people at the channel | Zero new code, invite link is the mechanism | |
| An in-app "Send feedback" button → webhook | Lower friction, no Discord account needed to send | |
| You decide | | ✓ |

**User's choice:** You decide → Claude recommended starting with "just point people at the channel" (D-08) for MVP simplicity, deferring the in-app button as a v2 idea.

| Option | Description | Selected |
|--------|-------------|----------|
| Not applicable / N/A | If no in-app button chosen | |
| Nav/footer, site-wide | Always available, low visual weight | |
| You decide | | ✓ |

**User's choice:** You decide → moot given the D-08 recommendation (no in-app button at launch).

---

## Cross-promo placement & seeding (COMM-02)

| Option | Description | Selected |
|--------|-------------|----------|
| Nav on both sites | Always visible, primary-tier placement | |
| Footer on both sites | Lower weight, doesn't compete with core flow | |
| You decide | | ✓ |

**User's choice:** You decide → Claude selected footer on both sites (D-09), consistent with this project's established "never crowd the core flow" principle (echoes Phase 4's ad-placement discipline).

| Option | Description | Selected |
|--------|-------------|----------|
| You, manually | Developer seeds activity themselves; Claude's plan stops at server creation | |
| Claude helps generate seed content | Claude drafts welcome message + starter posts; developer still runs the server | |
| You decide | | ✓ |

**User's choice:** You decide → Claude selected a hybrid (D-10): developer seeds manually, but Claude prepares the welcome message and starter `#announcements` content (backfilled real-report award posts) so day one isn't empty.

---

## Claude's Discretion

- Minimal channel set beyond `#announcements` + `#feedback` (D-03)
- Discovery mechanism: plain invite link over an embedded widget (D-04)
- Which fight a multi-fight report's auto-post features (D-06)
- Webhook reliability/failure handling so an outage never blocks a report going public
- Feedback intake: start link-only, no in-app button yet (D-08)
- Cross-promo link placement: footer over nav (D-09)
- Seeding split: developer posts, Claude drafts the material (D-10)
- UTM parameter naming, PostHog event naming for cross-promo clicks and webhook posts
- Server branding/icon, invite-link settings, exact seed-post copy (developer reviews before posting)

## Deferred Ideas

- In-app "Send feedback" button posting via webhook — v2 of feedback intake if Discord-gated volume proves too low
- Embedded live Discord widget — once the server has real activity worth showing
- `#general`/broader chat channels — once there's organic reason beyond announcements/feedback
- Shared moderation with LootList+'s team — not applicable given the dedicated-server choice
