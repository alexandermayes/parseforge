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
| `#feedback` | **A public forum since plan 05.1-08 (D-11).** Each post is its own titled thread that becomes a public, name-free GitHub issue (`docs/DISCORD-SEED.md`'s "### Copy: #feedback forum guidelines" shows this before anyone posts); the bot replies with the issue link and later the fix, retitling the thread `(FIXED) …`/`(SHIPPED) …` on close and back on reopen, and tags Bug 🐛/Feature 💡. | read and post |
| `#feedback-archive` | The old `#feedback` **text** channel (D-11), kept — never deleted — as a read-only archive once the forum opens: history and Zev's pinned note stay readable, nothing new can be posted. Topic points members to the forum. | read, not post |
| `#announcements` | Where SHARE-04's auto-posted report cards land, written only by the incoming webhook. | read and react, not post |
| `#changelog` | Zev posts what shipped on ParseForge and which reports it fixed. | read and react, not post |
| `#ops` | Private (D-04) — `Developer` role and the bot only, not `@everyone`. Carries the daily feedback digest, `/help` draft reviews, and fix nudges (see `## The ParseForge bot` below). | cannot view |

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

**Plan 05.1-08 addition (D-04/D-11):** the public server still shows the same five channels above
(`#welcome`, `#log-review`, `#feedback` now a forum, `#announcements`, `#changelog`) plus the new
read-only `#feedback-archive` — the old `#feedback` text channel, kept rather than deleted.
`#ops` stays private to the `Developer` role and the bot, exactly as D-04 specified when it was
created in plan 05.1-03.

**Doc-drift note (plan 05.1-08 Task 3):** the role this doc calls `Developer` (id
`1553974788224192533`) is named "Parse God" in the Discord server today — a display-name-only
drift, not tracked anywhere code reads. The bot's role check reads the id, never the display name,
so behavior is unaffected; this doc still calls it "Developer" above for consistency with D-04.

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
or committed. **Added for Phase 5.1:** Manage Threads (retitle members' forum threads on closure)
and Add Reactions (the ✅ acknowledgement) — see `## The ParseForge bot` below.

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
`lib/cross-promo.ts` must equal — `lib/cross-promo.test.ts` fails if the two drift apart, or if the
invite is written into any other file under `app/`, `components/` or `lib/`.

The site links it from five places, all drawn by `app/components/DiscordCta.tsx`: the nav (and the
phone menu), the home page, the foot of a report, a failed load, and the footer. Each link adds
`utm_source=parseforge`, `utm_campaign=cross_promo` and its placement as `utm_medium` (`nav`, `home`,
`report`, `error`, `footer`); Discord ignores them and opens the same invite. A click sends
`cross_promo_click` to PostHog with `destination`, `placement`, `route` and `consent_gate_path`.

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

**Since 2026-10-02 the ParseForge bot answers the buttons over the gateway** (D-05, plan 05.1-09).
The application's Interactions Endpoint URL was cleared on 2026-10-02
(`set-interactions-endpoint --clear --execute`; the dry run reads `current: none`), so Discord
delivers every interaction — picker taps and slash commands alike — to the bot on Railway (see
`## The ParseForge bot` below), which adds or removes the tapped role (`bot/src/roles.ts`). A
real member's tap test passed on 2026-10-03: each button added the role and a second tap removed
it. The grantable roles are still exactly the fifteen listed in `lib/discord-roles.json`, the file
`scripts/discord-bot.mjs role-picker` posts from. `Developer` and `Bug Hunter` are deliberately
absent from that file and are still given by Zev by hand.

**Route and Vercel secrets removed (2026-10-13, D-08, plan 05.1-10):** parseforge.gg's old HTTP
route, `/api/discord/interactions`, its library and its tests were deleted from the repo and the
site was redeployed without them; `POST /api/discord/interactions` now returns 404 on production.
Both Vercel secrets that route read, `DISCORD_BOT_TOKEN` and `DISCORD_PUBLIC_KEY` (names only),
were then removed from Production (neither was set in Preview). The bot on Railway is the only
thing answering interactions. `DISCORD_ANNOUNCEMENTS_WEBHOOK_URL` stays in Vercel (the auto-post is
not the bot's job) and so does `BOT_INTERNAL_API_KEY` (the bot's lane into `/api/analyze` and
`/api/raid-overview`). Restoring the HTTP path would mean restoring the route from git,
redeploying, re-adding both secrets to Vercel and re-pointing the Interactions Endpoint URL with
`set-interactions-endpoint --url ... --execute`; the one-command rollback no longer exists.

**Slash commands:** `/analyze`, `/raid` and `/help` are registered in the guild (not globally)
since 2026-10-03, when Railway's `COMMANDS_ENABLED` became `true` (`commands list`: `guild: 3`).
`/help` is answered by `claude-opus-5` — `CLAUDE_MODEL` is left unset, the developer's
`cutover-opus` choice at plan 05.1-09's Task 2 — within the 100-per-day cap in `### Limits (D-16)`
below. The bot sends `BOT_INTERNAL_API_KEY` on its `/analyze` and `/raid` calls so parseforge.gg
rate-limits them per member.

Live picker message ids in `#welcome`: `1554222135575052399`, `1554222137286332577`,
`1554222138611998793`. `docs/OPS-01-SHIP-GATE.md`'s "Addendum — Role picker (D-12)" carries the
deploy record and post-deploy evidence; `docs/DISCORD-SEED.md`'s `### Copy: role picker` carries
the exact posted copy.

## The ParseForge bot

Added in Phase 5.1 (D-01..D-16 in `.planning/phases/05.1-parseforge-discord-bot-lootlist-parity/05.1-CONTEXT.md`).
This reverses Phase 5's D-12: one always-on gateway bot now handles feedback → GitHub issues,
closure follow-ups, and (in later 05.1 plans) the daily digest, `/help` and the role picker. It is
the same **ParseForge** Discord application (id `1481197331482153031`) that already holds the
webhook and the interactions route (no longer receiving since 2026-10-02's cutover; kept as the
rollback until plan 05.1-10 removes it).

### Where it runs

Railway service `parseforge-bot` (project `wholesome-stillness`), built from the unchanged
`bot/Dockerfile` (the hardened non-root image) using `bot/railway.json`'s config-as-code:
`DOCKERFILE` builder, `ON_FAILURE` restart policy with 10 max retries (D-06). **Every merge
to `main` deploys the bot**, whether or not it changed anything under `bot/`: Railway builds from the
GitHub repo (seen in its deployment history on 2026-12-30). Plan 05.1-03 had made deploys manual, with
`railway up --detach` run from `bot/`, and that is no longer how it works. Merging a bot change is a
production deploy, so it needs the developer's go-ahead. Never run the bot locally with the production `DISCORD_TOKEN` while the
Railway service is up — two gateway connections on the same token double-handle every event
(duplicate replies, duplicate feedback filings).

### Variables

Names only — see `bot/.env.example` for the full list and never a value in this file:
`DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID`, `PARSEFORGE_API_URL`, `KV_REST_API_URL`,
`KV_REST_API_TOKEN`, `GITHUB_TOKEN`, `GITHUB_REPO`, `FEEDBACK_CHANNEL_ID`, `OPS_CHANNEL_ID`,
`COMMANDS_ENABLED`, and, used starting with later 05.1 plans, `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`,
`HELP_DAILY_CAP`, `ANALYSIS_DAILY_CAP`, and `SUPPORTER_ROLE_ID` (see `## Supporters`). `BOT_INTERNAL_API_KEY` (from plan 05.1-09) is the one
secret this bot shares with Vercel — it authenticates the bot's own calls to parseforge.gg's API
so they get their own rate-limit lane instead of sharing the bot's one Railway IP with every other
caller (`lib/rate-limit.ts`).

### Channels

- `#ops` — id `1554569516355297321`, new, private to the `Developer` role and the bot only
  (D-04). Carries the digest, `/help` drafts and fix nudges once those plans ship. Created by
  plan 05.1-03 Task 2 (`bot-channels --execute`); confirmed by `preflight` as not viewable by
  `@everyone`.
- `feedback` — id `1554569518049923153`, a new **forum** channel (D-11), private to the
  `Developer` role and the bot until plan 05.1-08 opens it to everyone. Each post is its own
  thread; the bot replies with the issue link and later the fix, retitling `(FIXED) …` /
  `(SHIPPED) …` on close and back on reopen. The old text channel named `#feedback` (id
  `1552413587094376620`, see `## Channels` above) is untouched by this plan. Created by plan
  05.1-03 Task 2 (`bot-channels --execute`); confirmed by `preflight` as not viewable by
  `@everyone`. **Opened to `@everyone` 2026-10-02** by plan 05.1-08 Task 3
  (`feedback-forum --open --execute`); the old text channel (id `1552413587094376620`) was
  archived the same day — renamed `#feedback-archive`, read-only — rather than deleted.

### Filing from any channel

React to any member's message in the ParseForge server and the bot files it as a GitHub issue:

| Reaction | Files as | Labels |
|---|---|---|
| 🐛 | Bug | `bug`, `user-feedback`, `discord-source` |
| 💡 | Feature request | `enhancement`, `user-feedback`, `discord-source` |

- Only the `Developer` role ("Parse God" in Discord) can do this. Anyone else's reaction is ignored.
- The bot replies to the flagged message with the issue link and adds ✅. When the issue closes, it
  posts the outcome in the same channel.
- A message with no text the bot can read (a screenshot, a sticker, a forward) is filed as
  "Discord report in #channel" with the Discord link.
- Each message is filed once. Adding the other emoji later changes the labels instead of filing again.
- If filing fails, the bot replies to say so. Remove the reaction and add it again to retry.
- The issue is public and never names the member. Messages from bots are never filed.

### Closing the loop

The bot tells a member's thread what happened when its GitHub issue closes, and only then. It never
reads pull requests. An issue left open after its fix merged means the thread was never told, which
is what happened to #40 and #41 in December 2026.

- **A pull request that answers a `discord-source` issue says `Fixes #N` in its body**, one line for
  each issue. GitHub closes the issue when the pull request merges. Within ten minutes the bot posts
  in the thread and retitles it `(FIXED) …` for a bug or `(SHIPPED) …` for a feature.
- **Use `Refs #N` when the merge doesn't finish it**: the pull request is one part of several, or
  what it adds stays off until something else is set up. Close the issue by hand on the day it goes
  live.
- **Closing by hand:** comment first, then close. The bot quotes the newest comment from the owner,
  up to 600 characters, under its own line, so say where the change is and which pull request it
  was. Closing as "not planned" retitles the thread `(CLOSED) …` or `(NOT PLANNED) …`.
- **Reopening** an issue posts that in the thread and takes the prefix off again.
- **A feature request filed as a bug** reads "Fixed" in the thread. Swap the `bug` label for
  `enhancement` before closing it.

The sweep reads issues changed in the last 24 hours, and Redis is where it remembers what it has
announced. **When Redis is down, a close still reaches a thread.** The bot reads the thread from the
Discord link in the issue and looks through the thread's last 100 messages for its own "Zev closed
#N" line from after the close. If it isn't there, it posts and retitles. Three things wait for
Redis:

- A report Zev flagged in a plain channel such as `#log-review`. A busy channel can't be searched
  for an old announcement, so the bot logs `closure_deferred` and posts nothing.
- The `#ops` fix nudge. The reporter is only in Redis, so the nudge is sent when Redis is back.
- A reopen. Nothing is posted and the prefix stays on the title.

If Redis stays down for more than 24 hours after a close, whatever waited is not sent. Comment on
the closed issue once Redis is back and the next sweep picks it up.

### Permissions

The bot's role keeps the existing scoped list in `## Setup automation` above, plus two added for
Phase 5.1: **Manage Threads** (to rename members' forum threads on closure) and **Add Reactions**
(the ✅ acknowledgement on a filed post). The application also needs the privileged **Message
Content** intent turned on in the Developer Portal (Bot → Privileged Gateway Intents) so the
gateway can read `#feedback` post text — `node scripts/discord-bot.mjs preflight` reports its
current state.

### Data the bot keeps

Every key the bot writes lives in the existing Upstash Redis under the `pf:bot:` prefix (D-07);
`bot/src/util/store.ts` is the only file that constructs the Redis client, and a source-gate test
(plan 05.1-01) fails the build if any other bot file touches a raw key or the site's own
`pf:recent_reports` / cache / announce / rate-limit keys. Held under `pf:bot:`:

- the message↔issue↔thread feedback record (D-09)
- a 7-day claim-once lock per message, so a retried or duplicated event never files twice
- the reverse GitHub-issue-number → thread lookup the closure sweep reads
- the private reporter Discord user id per filed issue (D-10) — kept **90 days at most**, and
  deleted once the fix nudge for that issue is sent (plan 05.1-04); this is the only personal data
  the bot stores anywhere
- the `/help` knowledge base (D-07/D-15, plan 05.1-07), under `pf:bot:help:*`
  (`bot/src/help-kb.ts`): each article's title/content/status (`published`/`pending_review`/
  `archived`) and, for a drafted article, the sanitised origin question — never the asker's
  Discord id. Only published articles are searchable from `/help`.
- the D-16 spend guard's counters (`bot/src/util/limits.ts`): a per-member cooldown key
  (`pf:bot:cooldown:command:{userId}`, 10-second TTL) and a daily cap counter per bucket
  (`pf:bot:cap:{bucket}:{YYYY-MM-DD}`, one each for `analysis` — shared by `/analyze`/`/raid` —
  and `help`, 26-hour TTL). Both key off the member's own Discord id in Redis, but no log line
  anywhere records which member asked a question or ran a command — `limit_hit` logs only
  `bucket`/`scope`, `command_run` logs only `command`/`outcome` (`/analyze` and `/raid` also log
  `fight_pick` — `explicit`, `last_kill` or `last_pull` — recording whether the member named the
  fight or the bot chose it, never who asked).

**When Redis is down** (Upstash refuses every request once its monthly quota is spent, which stopped
all filing from about 15 to 30 December 2026), feedback still files. The bot looks for the message's
Discord link in the `discord-source` issues on GitHub to see whether it was filed already, and the
closure sweep rebuilds the missing record from that link later. If GitHub doesn't answer either, it
files nothing. Two things are lost: who reported it, so the fix nudge can't name them, and that day's
counts. The `#ops` digest says when Redis is down and when a `#feedback` post couldn't be filed.
Closes still reach forum threads; `### Closing the loop` above says what waits.

**Posts the bot missed** are picked up later. Once a day, and each time it starts, the bot goes back
over the last 35 days of `#feedback` posts and files any that have no issue. The window was 48 hours
until January 2027, which is how two posts from 28 December 2026 ended up with no issue: filing came
back on the 30th, a few hours too late for them.

The bot never reads or writes `pf:recent_reports` or any key the sitemap pipeline or
`usingSharedCache` gate depends on.

### Limits (D-16)

A metered action never runs unmetered. When Redis is missing or errors, the slash-command
cooldown and daily caps are counted in the bot's own memory instead, and each fall back logs
`limit_store_fallback`. The bot runs as one process, so memory meters it as well as Redis does,
except that a restart forgets the counts. Daily caps reset at 00:00 UTC (`utcDayKey`,
`bot/src/util/limits.ts`).

- **Every slash command:** a cooldown of 10 seconds per member, checked before any daily cap so
  a spam burst never spends it (`COMMAND_COOLDOWN_MS`).
- **`/analyze` + `/raid`** (one shared bucket): 200 per UTC day by default. Override:
  `ANALYSIS_DAILY_CAP`.
- **`/help`:** 100 per UTC day by default. Override: `HELP_DAILY_CAP`.
- **Passive fight-link replies:** a 30-second per-channel cooldown, in-memory
  (`CHANNEL_COOLDOWN_MS`, `bot/src/commands/dispatch.ts`).
- **Role-picker button taps:** 10 toggles per member per minute; fails OPEN on a Redis error (the
  same contract as the site's own picker rate limit, `bot/src/roles.ts`).
- **parseforge.gg's authenticated bot lane** (`lib/rate-limit.ts`, keyed by
  `BOT_INTERNAL_API_KEY` + the calling member's Discord id): 12 requests per member and 120
  overall per minute — so the bot's own traffic never shares the unauthenticated per-IP buckets
  with the rest of the site.

### Measurement (OPS-01)

A Discord bot has no browser and no search-indexed pages, so PostHog and GSC don't apply here —
adding PostHog would mean a new dependency and a new consent surface for zero benefit, and GSC
measures crawled pages, which a bot has none of. Instead: one flat, low-cardinality JSON log line
per event on Railway's own log stream, filtered by `"metric":` (the same convention as
`lib/observability.ts`). Metric names shipped through plan 05.1-07: `feedback_filed`,
`feedback_skipped`, `feedback_error`, `feedback_relabeled`, `feedback_store_error`,
`feedback_recovered`, `closure_announced`, `closure_deferred`,
`closure_reopened`, `closure_sweep_error`, `thread_rename_failed`, `fix_nudge_sent`, `digest_run`,
`backfill_run`, `config_missing`, `bot_ready`, `commands_registered`, `command_run`, `limit_hit`,
`limit_store_fallback`, `link_reply`, `role_toggle`, `claude_call`, `help_answered`, `help_deferred`,
`help_draft_queued`, `help_review`, `help_seeded`. `help_answered` carries
`via=rule|model` on a redirect (`rule` means the gameplay-advice filter answered without calling
Claude), and `help_deferred` gives a `reason`: `no_claude`, `no_answer`, `unknown_coverage` or
`disallowed_link`. parseforge.gg-side changes in this phase (a
deletion of the interactions route only, no UI change) keep the normal PostHog/GSC checks
unchanged. Railway's retained log window is short (about a week at the 2026-10-13 read), so counts
older than that are `no-data`; `docs/OPS-01-SHIP-GATE.md` Part 8's sign-off says how to re-check.

### Tracer evidence (Phase 5.1)

Deployment `22b571cc-52fd-434b-8bb0-fba3e64dc281` (2026-09-30T06:35Z) proved the loop in
production: a developer's forum post became name-free issue
[#18](https://github.com/alexandermayes/parseforge/issues/18)
(`metric="feedback_filed"` at 2026-10-01T19:49:15Z), and closing it retitled the thread
`(FIXED) …` and posted the closure reply (`metric="closure_announced"` at 2026-10-01T19:55:57Z).
Full record: `docs/OPS-01-SHIP-GATE.md` Part 8.

## Supporters

People pay on Patreon, Patreon gives them a role in this server, and ParseForge goes by the role. The site keeps no list
of who pays.

| Where | What a supporter gets |
|---|---|
| Site | The last tenth of the hour's Warcraft Logs points (`lib/quota.ts`), no ads, and three times the request limits (`SUPPORTER_RATE_MULTIPLIER`) |
| Bot | No daily cap on `/analyze` and `/raid`, and the same last tenth of the points. The cooldown and the `/help` cap still apply. |

### Turning it on

1. Make a role called `Supporter` in the server, with no permissions, below the Patreon bot's own role. It must never go
   in `lib/discord-roles.json`: anything listed there can be picked in `#welcome` for free.
2. On Patreon, connect the server and tie the membership to that role. Patreon then adds and removes it.
3. In the Discord Developer Portal, make a new application for signing in. Don't reuse the bot's: its token can manage
   roles and threads, and it doesn't need to be on Vercel. Under OAuth2, add the redirect
   `https://parseforge.gg/api/auth/discord/callback`. Invite its bot user to the server with no permissions. It only
   looks up a member's roles, and it can do that once it is in the server.
4. On Vercel, set `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` and `DISCORD_BOT_TOKEN` from that application,
   `SUPPORTER_ROLE_ID`, and `NEXT_PUBLIC_PATREON_URL`. On Railway, set `SUPPORTER_ROLE_ID`. Deploy both.
5. Privacy and terms change by themselves when the tier is on. Set `updated` in both pages to that day.

Until all five are set on Vercel, nobody can sign in and no points are held back.

### How long it lasts

Someone signed in is checked again when they open the site, at most once an hour. If Discord can't be reached, its last
answer counts for a week. Changing `DISCORD_CLIENT_SECRET` signs everyone out.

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
