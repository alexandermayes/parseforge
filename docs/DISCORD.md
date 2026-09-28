# The ParseForge Discord

ParseForge feedback used to land in the owner's personal Discord DMs — an uncomfortable, easy-to-lose
channel for something that should be durable and low-friction (COMM-01). This Discord server is the
fix: a real, dedicated **ParseForge** community — not a channel or section inside the existing
LootList+ / Big Yikes server (D-01). It exists so raiders have somewhere real to land when a new
report auto-posts, and somewhere durable to leave feedback that isn't a DM.

## Channels

| Channel | Purpose | `@everyone` can |
|---|---|---|
| `#welcome` | Where the permanent invite lands. Holds one pinned message: what ParseForge is, how the server works, and the ground rules (copy in `docs/DISCORD-SEED.md`). | read and react, not post |
| `#announcements` | Where SHARE-04's auto-posted report cards land, written only by the incoming webhook. No human posts here, the welcome included — it lives in `#welcome`. | read and react, not post |
| `#feedback` | The replacement for personal-DM feedback (D-08), opened by a pinned note from the developer. The invite link below is the feedback mechanism; there is no in-app form. | read and post |

Three channels since 2026-09-27 (D-03 revision in `05-CONTEXT.md`, G-05-16): `#welcome` was added as a
read-only landing channel so a newcomer's first screen is the welcome and the ground rules rather than
an empty `#feedback`. No Community mode (no Rules Screening, Welcome Screen, Server Guide or
Onboarding). `#general` is still deliberately absent (D-03) — an extra empty chat channel makes a
small server look emptier, not busier.

**Status:** this is the target layout. The developer applies it by hand at plan 05-07's checkpoint
using `docs/DISCORD-SEED.md`; until that checkpoint is recorded, the live server may still show the
original two-channel layout.

## Moderation

Moderated solely by Alexander (D-02) — no shared moderation with LootList+'s team; this is a
consequence of D-01's dedicated-server choice, which keeps the two communities' moderation surfaces
fully separate.

## Invite link

https://discord.gg/rYQB5ftUh9

The current invite, created in plan 05-01: never expires, unlimited uses, and lands in `#feedback`.
Re-checked 2026-09-28 through Discord's public invite lookup
(`GET https://discord.com/api/v10/invites/rYQB5ftUh9?with_expiration=true`): guild `ParseForge`,
channel `feedback`, `expires_at` `null`.

The first `https://discord.gg/` URL in this section is the invite `PARSEFORGE_DISCORD_INVITE_URL` in
`lib/cross-promo.ts` must equal — `lib/cross-promo.test.ts` fails if the two drift apart.

**Target:** a new never-expiring, unlimited-use invite created from `#welcome` at plan 05-07's
checkpoint. Plan 05-07 puts that URL first in this section, switches `lib/cross-promo.ts` to it, and
records the invite above as a superseded legacy invite that is deliberately left valid (links
already shared keep working; they land in `#feedback`).

## What triggers an auto-post

- Only a real, request-time render of `/analyze/{code}` for a public report — `announceAnalyzeRender`
  in `lib/report-meta.ts`, called only by `app/analyze/[reportCode]/page.tsx` (plan 05-05, G-05-16).
  The homepage's "Recently Analyzed Reports" list, the sitemap, and any build or ISR revalidation
  render never post. Before that fix the hourly homepage revalidation could post featured reports;
  the fix reaches production with plan 05-08's deploy.
- Each report posts at most once, ever (`markAnnouncedOnce`, Redis key `pf:discord_posted:{code}`).
  Deleting a card in Discord does not re-arm it.
- `#announcements` being read-only for `@everyone` does not stop the webhook — a webhook is not a
  member. Plan 05-08's post-deploy backfill is the live confirmation.

## The webhook

Variable name: `DISCORD_ANNOUNCEMENTS_WEBHOOK_URL`

Added to Vercel Preview and Production (project `loot-list-plus/parseforge`), confirmed present in
both environments via `vercel --global-config ~/.vercel-personal env ls preview --scope loot-list-plus`
and the `production` equivalent (variable name listed; value never read or printed).

The value of this variable is never recorded in this file, in git, in a SUMMARY, or in a log line —
the webhook URL is itself the credential, and printing it anywhere would leak write access to
`#announcements` to anyone who can read that copy.

Developer confirmation date: 2026-09-24.

## Tracer evidence

Dated 2026-09-24. Plan 05-01 Task 3's proof against the real Discord and a real Vercel deployment.

- **Preview URL:** `https://parseforge-79e0xqlfu-loot-list-plus.vercel.app`
- **Report code exercised:** `ZjKgNYxVcAqR8pGJ` — the homepage/sitemap demo report, deliberately chosen
  per 05-RESEARCH.md Pitfall 3 as the highest-amplification case for a missing dedup guard.
- **Method note:** this Vercel project has SSO deployment protection ("Vercel Authentication") on
  for all preview deployments, so bare `curl` receives a 302 to `vercel.com/sso-api` instead of the
  app. The render was driven from an authenticated browser session (same effect server-side — the
  `after()` hook fires identically regardless of which client made the GET) rather than `curl`.
  `vercel logs <preview-url>` is the source of truth below.
- **First render:** `GET /analyze/ZjKgNYxVcAqR8pGJ` served successfully — the full report page
  rendered (raid overview, awards, player table; far more than 1000 bytes of content) — and the
  runtime log recorded exactly one announce attempt:
  `{"metric":"discord_report_announced","report_code":"ZjKgNYxVcAqR8pGJ","fight_id":23,"kill":true,"ok":true,"status":204}`
  (204 is Discord's success response for an incoming webhook post).
- **Featured fight id:** `23` (a kill — `pickFeaturedFight` selected the report's last recorded kill
  by `startTime`, not a wipe fallback).
- **Second and third renders:** two further `GET /analyze/ZjKgNYxVcAqR8pGJ` requests followed
  immediately after (a deliberate repeat, plus one incidental reload while inspecting the page) — both
  served successfully, and **neither produced a second `discord_report_announced` log line**. The
  `markAnnouncedOnce` dedup claim held across all three renders.
- **Did a second message appear in `#announcements`:** No — only one `discord_report_announced`
  event was logged across three renders of the same report code.
- **Human verification:** open the ParseForge Discord's `#announcements` channel and confirm exactly
  one embed is present, titled with the boss name, showing the demo report's title as the header line,
  a footer reading the zone and "· Kill", and the Phase 3 awards card as the embed image — not a
  broken-image placeholder. This step could not be completed from this session (the Chrome profile
  available here is signed into a Discord account that isn't a member of the new ParseForge server);
  it needs a direct look from Alexander.
- No webhook URL appears anywhere in this evidence or in the runtime log excerpt above.
