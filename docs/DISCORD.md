# The ParseForge Discord

ParseForge feedback used to land in the owner's personal Discord DMs — an uncomfortable, easy-to-lose
channel for something that should be durable and low-friction (COMM-01). This Discord server is the
fix: a real, dedicated **ParseForge** community — not a channel or section inside the existing
LootList+ / Big Yikes server (D-01). It exists so raiders have somewhere real to land when a new
report auto-posts, and somewhere durable to leave feedback that isn't a DM.

## Channels

| Channel | Purpose | `@everyone` can |
|---|---|---|
| `#welcome` | Where the permanent invite lands. Holds one pinned message: what ParseForge is, the channels, and the rules (copy in `docs/DISCORD-SEED.md`). | read and react, not post |
| `#log-review` | Post a report link and ask why a parse came in low; other raiders and Zev answer. Pinned guide on how to ask. 30-second slowmode. | read and post |
| `#feedback` | The replacement for personal-DM feedback (D-08), opened by a pinned note signed by Zev. The invite link below is the feedback mechanism; there is no in-app form. | read and post |
| `#announcements` | Where SHARE-04's auto-posted report cards land, written only by the incoming webhook. | read and react, not post |
| `#changelog` | Zev posts what shipped on ParseForge and which reports it fixed. | read and react, not post |

Three channels since 2026-09-27 (D-03 revision in `05-CONTEXT.md`, G-05-16): `#welcome` was added as a
read-only landing channel so a newcomer's first screen is the welcome and the ground rules rather than
an empty `#feedback`. No Community mode (no Rules Screening, Welcome Screen, Server Guide or
Onboarding). `#general` is still deliberately absent (D-03) — an extra empty chat channel makes a
small server look emptier, not busier.

**2026-09-28 addition (developer decision, after 05-07):** `#log-review` and `#changelog` added, so the
server now has five channels in the order above. `#log-review` gives newcomers the one conversation only
this server can host (why a parse came in low), and `#changelog` closes the loop on feedback. `#general`
stays deliberately absent until the server is big enough that a chat room will not read as empty
(revisit around 50 members).

**Status:** applied 2026-09-28 at plan 05-07's checkpoint; the full checklist is recorded in
`docs/DISCORD-SEED.md`. See `## Setup automation` below for who actually performed the steps.

## Moderation

Moderated solely by Zev (D-02) — no shared moderation with LootList+'s team; this is a
consequence of D-01's dedicated-server choice, which keeps the two communities' moderation surfaces
fully separate.

## Setup automation

The 2026-09-28 new-member refresh (G-05-16, `docs/DISCORD-SEED.md`) was performed by the existing
ParseForge Discord application (id `1481197331482153031`, name "ParseForge") installed as a bot into
this server at the developer's explicit direction ("Do it for me. Stop asking me to do it."), not
worked by hand as D-10's original clause specified — a documented deviation; see
`.planning/phases/05-community-cross-promotion/05-CONTEXT.md` D-10's dated revision.

The bot's permissions are scoped, not Administrator: View Channels, Send Messages, Embed Links, Read
Message History, Manage Messages, Pin Messages, Manage Channels, Manage Roles, Manage Server, Create
Invite, Send Messages in Threads, Create Public/Private Threads (OAuth2 scope `bot` +
`applications.commands`). Its token lives only in `bot/.env` (gitignored, mode 600) — never printed
or committed.

The `#welcome` and `#feedback` pinned messages were posted by this bot account (shows Discord's "APP"
tag next to its name), not the developer's own account.

Roles added at the developer's request, after the checklist: `Developer` (gold, hoisted, assigned to
the developer), `Bug Hunter` (WoW epic-item purple `#A335EE`, given by Zev to anyone whose report led
to a fix; added 2026-09-28), `Raid Leader`, the nine TBC classes in the site's own class colours (Warrior,
Paladin, Hunter, Rogue, Priest, Shaman, Mage, Warlock, Druid), `Tank`, `Healer`, `DPS`, `TBC`,
`Classic` — none carry permissions and none are mentionable. Members can now self-assign the fifteen
picker roles through the buttons in `#welcome` (D-12, plan 05-10) — see `## Role picker` below;
`Developer` and `Bug Hunter` are still given by Zev by hand. Roles are ordered by creation time at
the same position, because the bot cannot move roles above its own; recreating them top-down is how the
order was set, so reorder in the Discord UI or recreate in order if it ever needs to change.

The live `#announcements` channel was found named `#annoucements` (typo) and was renamed to
`announcements`; the auto-post webhook is bound by channel id, so the rename did not affect posting.

## Invite link

https://discord.gg/AFCqMAUezq

The current invite: created at plan 05-07's checkpoint (G-05-16, the D-03 revision) from `#welcome`,
never expires, unlimited uses. Re-checked 2026-09-28 through Discord's public invite lookup
(`GET https://discord.com/api/v10/invites/AFCqMAUezq?with_expiration=true`): guild `ParseForge`,
channel `welcome`, `expires_at` `null`.

The first `https://discord.gg/` URL in this section is the invite `PARSEFORGE_DISCORD_INVITE_URL` in
`lib/cross-promo.ts` must equal — `lib/cross-promo.test.ts` fails if the two drift apart.

**Legacy (superseded):** the plan 05-01 invite `https://discord.gg/rYQB5ftUh9` is superseded by the
invite above. It lands in `#feedback`, never expires, unlimited uses, and is deliberately left valid
so links already shared keep working — the site stops linking it once plan 05-08 deploys. Re-checked
2026-09-28 through the same public invite lookup: guild `ParseForge`, channel `feedback`,
`expires_at` `null`.

## What triggers an auto-post

- Only a real, request-time render of `/analyze/{code}` for a public report — `announceAnalyzeRender`
  in `lib/report-meta.ts`, called only by `app/analyze/[reportCode]/page.tsx` (plan 05-05, G-05-16).
  The homepage's "Recently Analyzed Reports" list, the sitemap, and any build or ISR revalidation
  render never post. Before that fix the hourly homepage revalidation could post featured reports;
  the fix reaches production with plan 05-08's deploy.
- Only a person's browser can start a post (D-11, plan 05-09): a request from a search, AI or SEO
  crawler, a link unfurler (Discordbot included — an unfurl is not a person viewing the report), a
  headless browser, a command-line client, or with no user agent never posts. Every decision logs one
  `discord_announce_gate` line carrying `ua_class` (`bot` or `human`) and, for bots, a vendor label
  from a fixed list — never the raw user agent. This filter reaches production with plan 05-08's
  deploy.
- Each report posts at most once, ever (`markAnnouncedOnce`, Redis key `pf:discord_posted:{code}`).
  Deleting a card in Discord does not re-arm it.
- `#announcements` being read-only for `@everyone` does not stop the webhook — a webhook is not a
  member. Plan 05-08's post-deploy trigger proof, checked against the `discord_announce_gate` logs
  and the backlog purge, is the live confirmation — both backfill cards were already posted before
  that deploy.

## Role picker

Added 2026-09-28 (developer decision D-12, plan 05-10): three button groups posted as separate
messages in `#welcome` — class (the nine TBC classes), raid role (Tank, Healer, DPS, Raid Leader),
and game version (TBC, Classic). Every role in every group toggles independently — tapping adds
the role, tapping again removes it; a member can hold as many as apply (players raid on alts and
hybrids fill more than one role).

parseforge.gg itself answers the buttons — no always-on bot. The application's Interactions
Endpoint URL points at `/api/discord/interactions` (POST only; a `GET` gets 405), which verifies
each request's Ed25519 signature against `DISCORD_PUBLIC_KEY` before parsing anything, then adds
or removes the tapped role through the Discord REST API using `DISCORD_BOT_TOKEN` (both variable
names only — see `CLAUDE.md` "Environment / secrets"; values are never printed, logged or
committed). The grantable roles are exactly the fifteen listed in `lib/discord-roles.json` — the
same file the route and `scripts/discord-bot.mjs role-picker` both read from. `Developer` and
`Bug Hunter` are deliberately absent from that file and are still given by Zev by hand.

Setting the Interactions Endpoint URL routes **every** interaction for this application to
parseforge.gg, including the ones the old gateway bot in `bot/` used to receive. That bot has been
offline since its token was reset on 2026-09-28, so its `/raid` and `/analyze` slash commands were
retired rather than ported (Claude's discretion under D-12) — both were unregistered globally and
in the guild on 2026-09-28. To restore either, re-register from `bot/src/index.ts`.

Live picker message ids in `#welcome`: `1554222135575052399`, `1554222137286332577`,
`1554222138611998793`. `docs/OPS-01-SHIP-GATE.md`'s "Addendum — Role picker (D-12)" carries the
deploy record and post-deploy evidence; `docs/DISCORD-SEED.md`'s `### Copy: role picker` carries
the exact posted copy.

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
  it needs a direct look from Zev.
- No webhook URL appears anywhere in this evidence or in the runtime log excerpt above.
