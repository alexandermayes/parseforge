# The ParseForge Discord

ParseForge feedback used to land in the owner's personal Discord DMs — an uncomfortable, easy-to-lose
channel for something that should be durable and low-friction (COMM-01). This Discord server is the
fix: a real, dedicated **ParseForge** community — not a channel or section inside the existing
LootList+ / Big Yikes server (D-01). It exists so raiders have somewhere real to land when a new
report auto-posts, and somewhere durable to leave feedback that isn't a DM.

## Channels

| Channel | Purpose |
|---|---|
| `#announcements` | Where SHARE-04's auto-posted reports land, written by an incoming webhook — no human posts here directly. |
| `#feedback` | The replacement for personal-DM feedback (D-08) — the invite link below *is* the feedback mechanism this phase; there is no in-app feedback form. |

`#general` is deliberately absent at launch (D-03) — an extra empty channel makes a brand-new server
look emptier, not less. It is tracked as a deferred idea in `05-CONTEXT.md` and can be added once
there's organic reason for people to chat beyond announcements/feedback.

## Moderation

Moderated solely by Alexander (D-02) — no shared moderation with LootList+'s team; this is a
consequence of D-01's dedicated-server choice, which keeps the two communities' moderation surfaces
fully separate.

## Invite link

https://discord.gg/rYQB5ftUh9

Set to never expire, with unlimited uses. Plan 05-02 turns this exact string into the
`PARSEFORGE_DISCORD_INVITE_URL` constant in `lib/cross-promo.ts`.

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
