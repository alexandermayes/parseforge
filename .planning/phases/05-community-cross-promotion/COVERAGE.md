# Phase 05 — API Coverage Matrix

**API:** Discord HTTP API, **incoming-webhook surface only**
(`https://discord.com/api/webhooks/{id}/{token}`)
**Detector:** `api-coverage.cjs --json` returned `detected: true` for this phase's scope
(2026-09-23). This matrix is the subtraction record required before the phase can seal.
**Default:** every capability starts as `INTEGRATE`. Every `OPT-OUT` carries a one-line reason.

## Why this surface and not the bot surface

The sister product LootList+ talks to Discord with a **bot token** against
`channels/{id}/messages` (`lib/discord.ts`), because it also needs to send DMs. This phase
deliberately does not port that pattern (05-RESEARCH.md, "Anti-Patterns to Avoid"): an incoming
webhook needs no bot user, no `Authorization` header, and no gateway connection, and it cannot read
anything. The lower-privilege surface is the point, so every bot-only capability below is an
explicit, reasoned opt-out rather than an omission.

## Execute Webhook (`POST /webhooks/{id}/{token}`)

| capability | decision | reason |
|---|---|---|
| `POST` the webhook (execute) | INTEGRATE | The entire integration — `lib/discord-announce.ts`, plan 05-01 |
| `embeds[]` | INTEGRATE | D-06's awards card is delivered as an embed |
| `embeds[].image.url` | INTEGRATE | Points at the existing `/og?view=awards` route so the card is referenced, never recomputed |
| `embeds[].title` / `.url` / `.color` / `.timestamp` | INTEGRATE | Fight name, awards permalink, brand gold, post time |
| `embeds[].author.name` / `.footer.text` | INTEGRATE | The plain-text (non-markdown) fields the operator-typed report title and the zone/kill line go into — a security control, not decoration |
| `allowed_mentions` | INTEGRATE | Sent as `{ parse: [] }` so no report-derived text can trigger an `@everyone`, `@here` or role ping |
| 429 / `retry_after` handling | INTEGRATE | One retry, capped, then give up — expected volume is far under the per-webhook ceiling |
| `content` (plain message body) | OPT-OUT | not needed — the embed carries everything; a duplicate text line above it would only add noise |
| `embeds[].description` | OPT-OUT | explicitly out of scope — Discord renders markdown there, and the only variable text in this payload is an operator-typed report title, which goes into a plain-text field instead |
| `embeds[].fields[]` | OPT-OUT | not needed yet — per-player stats belong on the card image, not duplicated as embed fields |
| `username` / `avatar_url` override | OPT-OUT | not needed — the webhook's own name and avatar are configured once in the Discord UI as part of D-10's branding |
| file attachments (`multipart/form-data`, `attachments[]`) | OPT-OUT | not needed — the card is served as a URL from `/og`, so there is no file to upload and no bytes to push through a serverless function |
| `?wait=true` (return the created message object) | OPT-OUT | not needed — a 204 is sufficient proof of delivery and nothing in this phase stores or later references a message id |
| `thread_id` / `thread_name` | OPT-OUT | not applicable — `#announcements` is a plain text channel (D-03); no forum or thread surface exists to post into |
| `tts` | OPT-OUT | explicitly out of scope — text-to-speech in an announcements channel is noise |
| `flags` (`SUPPRESS_EMBEDS`, `SUPPRESS_NOTIFICATIONS`) | OPT-OUT | not needed — suppressing embeds would defeat the entire feature, and announcements are meant to notify |
| `components[]` / `with_components` (buttons, selects) | OPT-OUT | explicitly out of scope — interactive components require an application-owned webhook plus an interaction endpoint, i.e. the bot integration D-07 deliberately avoids |
| `poll` | OPT-OUT | not needed — no polling feature is in this phase's scope |
| Slack-compatible (`/slack`) and GitHub-compatible (`/github`) endpoints | OPT-OUT | not applicable — we control the payload shape, so a compatibility shim adds nothing |

## Webhook management endpoints

| capability | decision | reason |
|---|---|---|
| `GET /webhooks/{id}/{token}` (Get Webhook with Token) | OPT-OUT | not needed — the app never introspects the webhook; its existence is proven by a successful POST |
| `PATCH /webhooks/{id}/{token}` (Modify Webhook with Token) | OPT-OUT | not needed — name, avatar and channel are set by the developer in the Discord UI (D-10), not by the app |
| `DELETE /webhooks/{id}/{token}` | OPT-OUT | explicitly out of scope — the application must never hold the ability to delete the community's own webhook |
| `PATCH /webhooks/{id}/{token}/messages/{message_id}` (edit a posted message) | OPT-OUT | not needed yet — D-05 posts once per report and never revises; editing would require storing message ids, which `?wait=true` above is also opted out of |
| `DELETE /webhooks/{id}/{token}/messages/{message_id}` | OPT-OUT | not needed yet — same reason; a mis-posted card is removed by hand by the sole moderator (D-02) |
| `GET /webhooks/{id}/{token}/messages/{message_id}` | OPT-OUT | not needed — nothing in this phase reads back what it posted |
| Webhook listing (`GET /channels/{id}/webhooks`, `GET /guilds/{id}/webhooks`) | OPT-OUT | not applicable — these require a bot token and the `MANAGE_WEBHOOKS` permission, neither of which this integration has or wants |

## Bot-token capabilities (the surface deliberately not adopted)

| capability | decision | reason |
|---|---|---|
| Bot user + `Authorization: Bot <token>` | OPT-OUT | explicitly out of scope — 05-RESEARCH.md's anti-pattern: a webhook needs no bot user, and adding one raises privilege for zero benefit here |
| `POST /channels/{id}/messages` (the LootList+ pattern) | OPT-OUT | explicitly out of scope — the sister repo uses it because it also sends DMs; this phase sends none |
| Direct messages (`sendDirectMessage`) | OPT-OUT | explicitly out of scope — moving feedback *out* of DMs is the entire point of COMM-01 |
| Reading channel history / message content intent | OPT-OUT | explicitly out of scope — one-directional posting only; no read capability is wanted |
| Slash commands / interactions endpoint | OPT-OUT | not needed yet — no in-Discord command surface is in scope; the deferred in-app feedback button (D-08) would not use one either |
| Gateway / realtime events | OPT-OUT | explicitly out of scope — a serverless deployment has nowhere to hold a persistent gateway connection |
| OAuth2 account linking | OPT-OUT | not applicable — ParseForge has no user accounts to link |
| Guild/role/member management | OPT-OUT | explicitly out of scope — D-02 puts moderation entirely in the developer's hands, by design |

## Summary

- **INTEGRATE:** 8 capabilities — the full realistic surface of an incoming webhook for this use case.
- **OPT-OUT:** 24 capabilities, each with a stated reason.
- **Un-decided:** none.

## Addendum — D-12 role picker (2026-09-28)

Plan 05-10. The developer's D-12 decision ("Buttons via parseforge.gg") — and, for the one-off
`#announcements` purge below, D-11 — moves part of the "Bot-token capabilities" surface this
matrix originally declined (see that table above, still unchanged) from OPT-OUT to INTEGRATE.
This addendum records the subtraction for the new surface only; it does not revise the original
tables above, which stay accurate for the webhook-only integration they describe.

### Discord HTTP Interactions (new surface — bot-token, application-owned)

| capability | decision | reason |
|---|---|---|
| Bot user + `Authorization: Bot <token>` | INTEGRATE (was OPT-OUT above) | D-12: role changes need a bot identity; the token lives only in `DISCORD_BOT_TOKEN` (Vercel Production), never printed or logged |
| Receive interaction (`PING`, type 1) | INTEGRATE | Discord's own endpoint-validation handshake; `verifyDiscordSignature` must pass before any reply |
| Receive interaction (`MESSAGE_COMPONENT`, type 3) | INTEGRATE | Every role-picker button tap |
| Receive interaction (`APPLICATION_COMMAND`, type 2) | INTEGRATE (retirement reply only) | Only to answer a stale `/raid` or `/analyze` invocation with an ephemeral pointer to parseforge.gg — no new command logic |
| Signature verification (Ed25519 over timestamp + raw body) | INTEGRATE | `lib/discord-interactions.ts` `verifyDiscordSignature`; the trust boundary for the entire route (T-05-G28) |
| Ephemeral response (type 4, `flags: 64`) | INTEGRATE | Every reply — role confirmation, refusal, error and retirement message is visible only to the tapping member |
| `PUT`/`DELETE /guilds/{guild}/members/{user}/roles/{role}` | INTEGRATE | The role toggle itself, allowlist-checked against `lib/discord-roles.json` (T-05-G30) |

### One-off bot operations (plans 05-08 and 05-10, not a standing capability)

| capability | decision | reason |
|---|---|---|
| `PATCH /applications/@me` (`interactions_endpoint_url`) | INTEGRATE, one-off | Plan 05-10 Task 4: switches every interaction for this application to parseforge.gg. Not repeated unless the endpoint moves |
| `PUT /applications/{app}/commands` and `.../guilds/{guild}/commands` (bulk-overwrite, empty list) | INTEGRATE, one-off | Plan 05-10 Task 4: retires `/raid` and `/analyze`. Restore path: re-register from `bot/src/index.ts` |
| `POST /channels/{id}/messages` (creating a message) | INTEGRATE, one-off | The three role-picker messages in `#welcome` (plan 05-10); plan 05-08's `#changelog` post (drafted, not yet posted — see `docs/DISCORD-SEED.md`) |
| Bulk delete (`POST /channels/{id}/messages/bulk-delete`) | INTEGRATE, one-off, deferred | Plan 05-08's D-11 (b) `#announcements` backlog purge — dry-run only this session, deferred to the developer with an exact command and deadline (`docs/DISCORD-SEED.md`) |

### Still opted out (unchanged from D-12/D-11's own scope)

| capability | decision | reason |
|---|---|---|
| Direct messages | OPT-OUT | Unchanged — moving feedback *out* of DMs is still COMM-01's point; nothing in D-12 sends a DM |
| Gateway / realtime connection | OPT-OUT | Unchanged — HTTP interactions need no persistent connection; the old gateway bot in `bot/` is offline and its commands are retired, not replaced with a new gateway consumer |
| New slash commands | OPT-OUT | D-12 retires `/raid` and `/analyze` rather than porting or adding any; the interactions endpoint answers only `PING`, component taps, and stale command invocations |
| Modals and select menus | OPT-OUT | Not needed — buttons alone cover class/raid-role/version toggles within Discord's 5-per-row, 5-row limit |
| Webhook management (create/patch/delete) | OPT-OUT | Unchanged — the announcements webhook (05-01) stays a separate, lower-privilege surface; D-12 does not touch it |
| OAuth2 account linking | OPT-OUT | Unchanged — still not applicable; ParseForge has no user accounts to link |

### Summary (this addendum)

- **INTEGRATE (standing):** 7 capabilities — the interactions-endpoint surface plan 05-10 ships as a
  running feature.
- **INTEGRATE (one-off):** 4 capabilities — application/command/message operations run once (or
  deferred once) per plans 05-08/05-10, not standing capabilities.
- **OPT-OUT (reaffirmed):** 6 capabilities from the original bot-token table stay declined under
  D-12's own narrower scope.
