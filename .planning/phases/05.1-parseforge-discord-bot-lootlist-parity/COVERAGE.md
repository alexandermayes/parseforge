# Phase 05.1 — API Coverage Matrix

**Detector:** `api-coverage.cjs --json` returned `detected: true` for this phase's scope (the ten
05.1 PLAN.md files plus the ROADMAP section), on 2026-09-28 — signals: "GitHub REST client" and "the
beta Messages API". This file is the subtraction record required before the phase can seal.
**Default:** every capability starts as `INTEGRATE`. Every `OPT-OUT` carries a one-line reason.
**APIs in scope:** GitHub REST (issues), the Anthropic Messages API, Discord (gateway and REST, through
discord.js in the bot and through `scripts/discord-bot.mjs` for one-off operations), Upstash Redis (the
existing database, new `pf:bot:*` prefix), and parseforge.gg's own `/api/*` (internal).

## GitHub REST API — repository issues (`alexandermayes/parseforge`, fine-grained PAT: Issues read/write)

| capability | decision | reason |
|---|---|---|
| create issue (`POST /repos/{r}/issues`) | INTEGRATE | Feedback intake, plan 05.1-01 |
| list issues by state/labels/since (`GET /repos/{r}/issues`) | INTEGRATE | Closure and reopen sweep, plans 05.1-01/04; duplicate candidates, plan 05.1-04 |
| replace issue labels (`PUT /issues/{n}/labels`) | INTEGRATE | Zev's 💡/🐛 relabel of an already-filed message, plan 05.1-04 |
| list issue comments | INTEGRATE | Resolution note quoted on close (owner/member/collaborator only), plan 05.1-04 |
| create issue comment | INTEGRATE | Duplicate-hint notice, plan 05.1-04 |
| search issues (`GET /search/issues`) | INTEGRATE | Digest open count (plan 05.1-04) and `/help` known-issue context (plan 05.1-07) |
| create label | INTEGRATE | One-off with the `gh` CLI before the tracer (plan 05.1-03), not from the bot |
| get a single issue | OPT-OUT | not needed — the list endpoint already returns state, reason and labels for the sweep |
| update issue (state, title, body) | OPT-OUT | explicitly out of scope — Zev closes and edits issues himself; the bot only reports |
| add / remove a single label | OPT-OUT | not needed — label replacement covers both directions of the relabel |
| update / delete comment | OPT-OUT | not needed — the bot posts one notice and never revises it |
| lock / unlock, assignees, milestones, issue types, sub-issues | OPT-OUT | not needed — one maintainer, no triage workflow in scope |
| issue reactions | OPT-OUT | not needed — acknowledgement happens in Discord |
| issue events / timeline | OPT-OUT | not needed — the newest eligible comment is the resolution note |
| repository webhooks (issue events) | OPT-OUT | not needed — a 10-minute poll matches LootList+ and avoids a public HTTPS listener and signing secret on the bot (RESEARCH) |
| attachment upload to issues | OPT-OUT | explicitly out of scope — D-10: attachments are referenced through the Discord link, never re-uploaded |
| pull requests, contents, releases | OPT-OUT | explicitly out of scope — the bot never touches code; the PAT has no such permission |
| rate-limit status endpoint, conditional requests (ETag) | OPT-OUT | not needed yet — call volume is tiny; failures are logged and the next sweep retries |

## Anthropic Messages API (`@anthropic-ai/sdk`)

| capability | decision | reason |
|---|---|---|
| `messages.create` (non-streaming) | INTEGRATE | Titles, duplicate check (plan 05.1-04), `/help` answers (plan 05.1-07) |
| `system` prompt | INTEGRATE | `/help` rules, D-14 (plan 05.1-07) |
| `output_config.effort` | INTEGRATE | low for titles/duplicates, medium for `/help` |
| adaptive thinking (on by default for `claude-opus-5`) | INTEGRATE | Left at the model default; not displayed |
| server-side refusal fallbacks (`fallbacks: "default"`) | INTEGRATE | The claude-api skill's default for `claude-opus-5`; a refusal still ends in a handoff |
| `stop_reason` / `stop_details` handling | INTEGRATE | refusal and max_tokens become null -> handoff or fallback title |
| typed errors, retries, client timeout | INTEGRATE | `askClaude` never throws; 30-second timeout |
| model override via `CLAUDE_MODEL` (`claude-haiku-4-5`) | INTEGRATE | Developer's cost choice at plan 05.1-09, no code change |
| streaming | OPT-OUT | not needed — answers are short and bounded; the deferred Discord reply allows minutes to edit |
| tool use / tool runner | OPT-OUT | not needed — retrieval runs in code and is passed as context |
| structured outputs (`output_config.format`) | OPT-OUT | not needed yet — the marker-delimited format is LootList+'s tested contract, kept for parity |
| prompt caching | OPT-OUT | not needed yet — context changes with every question and the fixed prefix is small |
| Message Batches | OPT-OUT | not applicable — every call is interactive |
| Files API, vision, PDF input, citations | OPT-OUT | not needed — the knowledge base is plain text |
| token counting, Models API | OPT-OUT | not needed — the daily cap bounds spend; the model id is configuration |
| server tools (web search / web fetch / code execution) | OPT-OUT | explicitly out of scope — D-14/D-15: answers come only from ParseForge's own knowledge base and issues |
| compaction, context editing, Managed Agents | OPT-OUT | not applicable — single-turn questions |

## Discord — gateway (discord.js v14) and REST

| capability | decision | reason |
|---|---|---|
| gateway connection, `ClientReady`, presence ("Playing parseforge.gg") | INTEGRATE | The always-on bot, D-05/D-06 |
| `MESSAGE_CREATE` with the Message Content intent | INTEGRATE | Forum intake and fight-link replies |
| `MESSAGE_REACTION_ADD` with message/reaction/user partials | INTEGRATE | 🐛/💡 intake and ✅/🗑️ review |
| `INTERACTION_CREATE` — slash commands | INTEGRATE | `/analyze`, `/raid`, `/help` |
| `INTERACTION_CREATE` — buttons | INTEGRATE | The `#welcome` role picker, D-05 |
| guild-scoped command registration | INTEGRATE | One guild; instant updates |
| send message / reply / edit message / add reaction | INTEGRATE | Thread replies, #ops nudges, digest, review embeds, ✅ acks |
| rename forum thread (Manage Threads) | INTEGRATE | `(FIXED)`/`(SHIPPED)` prefixes, D-11 |
| fetch member, member role add/remove | INTEGRATE | Developer-role check (D-09); picker toggles (D-05) |
| read forum threads (active/archived) and starter messages | INTEGRATE | Digest backfill |
| create channels, edit topic/tags/permission overwrites/name/position | INTEGRATE | One-off ops-script subcommands behind `--execute` (plans 05.1-03, 05.1-08) |
| edit application `interactions_endpoint_url` | INTEGRATE | Ops script, the D-05/D-08 cutover (plan 05.1-09) |
| `MESSAGE_REACTION_REMOVE` | OPT-OUT | not needed — removing a reaction never unfiles a public issue (D-10 publications are permanent) |
| `THREAD_CREATE` | OPT-OUT | not needed — the starter's `MESSAGE_CREATE` covers it and the backfill covers misses (RESEARCH Q3) |
| message update / delete events | OPT-OUT | not needed yet — the issue keeps the original text plus the link back |
| modals, select menus, autocomplete, context-menu commands | OPT-OUT | not needed — every command takes one text option |
| global command registration | OPT-OUT | not needed — the bot serves one guild |
| set a thread's applied tags | OPT-OUT | not needed — members pick Bug/Feature; the bot reads the tag |
| delete channel | OPT-OUT | explicitly out of scope — D-11 is one-way on delete; only the developer's own hand, by choice |
| direct messages to members | OPT-OUT | explicitly out of scope — replies stay in the member's thread; identity stays private |
| webhooks (create/execute) | OPT-OUT | explicitly out of scope — `#announcements` auto-post stays the site's incoming webhook (Phase 5) |
| moderation (timeouts, bans, message deletion, AutoMod) | OPT-OUT | explicitly out of scope — Zev moderates alone (Phase 5 D-02) |
| guild member join events, welcome DMs, onboarding | OPT-OUT | explicitly out of scope — no new community features beyond LootList+ parity |
| sharding, voice, stage, scheduled events, polls, stickers | OPT-OUT | not applicable — one small text community |

## Upstash Redis (existing database, `pf:bot:*` prefix, `@upstash/redis`)

| capability | decision | reason |
|---|---|---|
| strings with set-if-absent and expiry (claims, cooldowns, review map) | INTEGRATE | D-07, D-09, D-16 |
| INCR + EXPIRE counters | INTEGRATE | Daily caps, picker toggle window |
| hashes | INTEGRATE | Feedback records, help articles |
| sets | INTEGRATE | Published/pending article ids |
| sorted sets | INTEGRATE | Filing log for the digest |
| `@upstash/ratelimit` in the bot | OPT-OUT | not needed — set-if-absent and INCR counters give durable cooldowns and caps without a second dependency |
| Upstash Search / RediSearch | OPT-OUT | not needed — a few dozen articles are ranked in process (RESEARCH Q5) |
| pub/sub, streams, scripting (EVAL) | OPT-OUT | not needed — one process, no fan-out |
| any key outside the `pf:bot:` prefix | OPT-OUT | explicitly out of scope — D-07 and the SEO invariants (sitemap set, shared cache, announce and site rate-limit keys); enforced by `bot/src/store.test.ts` |

## parseforge.gg `/api/*` (internal, same owner)

| capability | decision | reason |
|---|---|---|
| `GET /api/report/{code}` | INTEGRATE | `/raid`/`/analyze` without a fight id |
| `POST /api/analyze` | INTEGRATE | `/analyze` |
| `POST /api/raid-overview` | INTEGRATE | `/raid` and `/analyze` without a source |
| authenticated bot lane (`x-parseforge-bot-key`, `x-discord-user-id`) | INTEGRATE | D-16, plan 05.1-02 |
| `POST /api/cla`, `/api/timeline`, `/api/report/{code}/players` | OPT-OUT | not needed — the restored commands use only the three routes above; no new analysis surface in Discord |
