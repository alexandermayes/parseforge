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
