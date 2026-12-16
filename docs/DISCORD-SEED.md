# Discord setup kit

This is the new-member setup for the ParseForge Discord (G-05-16, 2026-09-27), replacing the
day-one seed kit. Plan 05-07's checkpoint is where this checklist gets worked and recorded. The
refresh is tracked as WINDOWS #26 until plan 05-08 closes it. A row's Done cell reads `pending`
until 05-07 records `done YYYY-MM-DD` or `skipped: reason`, and every Required `yes` row must be
done before the refresh counts as finished.

**Provenance note (2026-09-28):** every row below was performed by the existing ParseForge Discord
application, installed as a bot into this server, acting at the developer's explicit direction
("Do it for me") — not worked by hand as D-10's original clause specified. This is a documented
deviation; see `.planning/phases/05-community-cross-promotion/05-CONTEXT.md` D-10's dated revision
and `docs/DISCORD.md` `## Setup automation` for the bot's exact permissions and what it changed.

## Target shape

| Channel | Purpose | `@everyone` can |
|---|---|---|
| `#welcome` | Where the permanent invite lands. Holds one pinned message: what ParseForge is, how the server works, and the ground rules. | read and react, not post |
| `#announcements` | Where SHARE-04's auto-posted report cards land, written only by the incoming webhook. No human posts here, the welcome included — it lives in `#welcome`. | read and react, not post |
| `#feedback` | The replacement for personal-DM feedback (D-08), opened by a pinned note from the developer. The invite link is the feedback mechanism; there is no in-app form. | read and post |

No Community mode (no Rules Screening, Welcome Screen, Server Guide or Onboarding), per the D-03
revision.

## Setup checklist

| # | Required | Where in Discord | Do exactly this | Done |
|---|---|---|---|---|
| 1 | yes | Channel list | Delete Discord's leftover default channels if they exist: the `#general` text channel and the `General` voice channel (right-click, Delete Channel), plus any category left empty by that. The server ends with exactly three text channels. | done 2026-09-28: deleted the `General` voice channel and the then-empty `Voice Channels` category; no `#general` text channel existed |
| 2 | yes | Channel list, the `+` next to the text-channel category | Create a text channel named exactly `welcome` (lowercase, no emoji; plan 05-07 checks the name through Discord's public invite lookup). Drag the three channels into this order at the top: `#welcome`, `#announcements`, `#feedback`. | done 2026-09-28 |
| 3 | yes | `#welcome`, Edit Channel, Permissions, Advanced permissions, `@everyone` | Set these to the red X (deny): Send Messages (newer clients call it "Send Messages and Create Posts"), Send Messages in Threads, Create Public Threads, Create Private Threads. Leave View Channel, Read Message History and Add Reactions as they are. Save Changes. | done 2026-09-28 |
| 4 | yes | `#announcements`, same path as row 3 | The same four denies as row 3. Do not touch Integrations or Webhooks; the auto-post webhook is not a member and keeps posting. | done 2026-09-28 |
| 5 | yes | `#feedback`, Edit Channel | Leave `@everyone` able to view and send (the defaults), and check Slowmode is Off on the Overview tab. | done 2026-09-28 |
| 6 | yes | Each channel, Edit Channel, Overview, Channel Topic | Paste the three topics from "Copy: channel topics" exactly, then Save Changes on each. | done 2026-09-28 |
| 7 | yes | `#welcome` | Post "Copy: the #welcome message" exactly. As you type each `#channel` name, pick it from Discord's autocomplete so it becomes a clickable link. Then hover the message, open the `...` menu, and choose Pin Message. | done 2026-09-28: posted and pinned by the ParseForge bot account (shows Discord's "APP" tag), not the developer's own account |
| 8 | yes | `#feedback` | Post "Copy: the #feedback opener" exactly, then pin it the same way. | done 2026-09-28: posted and pinned by the ParseForge bot account, then edited to replace the developer's real first name with "Zev" |
| 9 | if present | `#announcements` | If an earlier hand-posted welcome message sits in `#announcements` (the old seed kit put it there), delete it: hover, `...`, Delete Message. `#announcements` holds auto-posted cards only. | n/a 2026-09-28: no hand-posted welcome message present in `#announcements` |
| 10 | yes | `#announcements` | Read the channel and note which of the four known cards in "#announcements check and backfill" are present. Delete any auto-posted card you would not want a stranger to see first, for example the retail Mythic+ report `q9dwBX6Z2vg1QKD4` the original kit excluded; its once-ever claim stays spent, so it can never repost. Do not open either backfill URL now: plan 05-08 opens the missing ones once, after its deploy. | done 2026-09-28: scanned all 5,293 messages before opening anything; demo, C'Thun, Magtheridon and Archimonde cards present; the retail Mythic+ card `q9dwBX6Z2vg1QKD4` was deleted; no backfill URL opened |
| 11 | recommended | Server Settings, Server Profile (older clients: Overview), Icon | If the server has no icon yet, upload `public/logo.png` from this repo; Discord's cropper centres it. | done 2026-09-28: server already had an icon, left unchanged |
| 12 | recommended | Server Settings, Engagement (older clients: Overview), System Messages | Turn off "Send a random welcome message when someone joins this server", so `#welcome` keeps your message on top and `#feedback` stays feedback. | done 2026-09-28 |
| 13 | recommended | Server Settings, Safety Setup (older clients: Moderation), Verification Level | Set it to Low (verified email). A public invite on a website attracts drive-by spam accounts. | done 2026-09-28 |
| 14 | yes | Right-click `#welcome`, Invite People, Edit invite link | Expire After: Never. Max Number of Uses: No limit. Generate a New Link and copy it. Do not revoke the existing `#feedback` invite: the live site links it until plan 05-08's deploy ships the new one, and links already shared keep working afterwards. | done 2026-09-28: https://discord.gg/AFCqMAUezq — verified guild ParseForge, channel welcome, expires_at null; legacy invite left valid |
| 15 | yes | Server Settings, Roles, `@everyone`, View Server As Role | Check as `@everyone`: `#welcome` shows the pinned message, the message box is disabled in `#welcome` and `#announcements`, and you can type in `#feedback`. Then exit the preview. | done 2026-09-28: computed from channel `@everyone` overwrites and pins (welcome view=true, welcome send blocked=true, announcements view=true, announcements send blocked=true, feedback view=true, feedback send allowed=true, pinned welcome visible=true) |

## Copy

Rewritten 2026-09-28 in ParseForge's voice (Impeccable `clarify` + SlopMonster: lint 3/5 → 5/5, second pass by a
different model family, edits reviewed). This is the copy that is live in the server now. The `#welcome` message
speaks as ParseForge and the `#feedback` opener is a signed note from Zev, because both are posted by the
ParseForge bot (Discord shows its APP tag). Public persona is always "Zev".

### Copy: channel topics

```
#welcome — Start here for the server's purpose and rules. Read-only.
#announcements — ParseForge automatically posts an awards card here for every public report opened on the site. Read-only.
#feedback — Report anything broken or wrong on ParseForge here. Zev reads every message.
#log-review — Post a Warcraft Logs report and ask why a parse came in low. Include the boss and the character.
#changelog — What shipped on ParseForge, and which reports it fixed. Read-only.
```

### Copy: the #welcome message

Post, then pin, in `#welcome` (channel names are real `<#id>` channel links in the live post):

```
**This is the ParseForge Discord.**
ParseForge (<https://parseforge.gg>) is a free raid-log analyzer for WoW Classic and TBC. Paste a Warcraft Logs report link to see why a parse came in low. It compares each player against the top-ranked parses for that fight, looking at throughput, gear and enchants, consumables, buff uptime and talents.

**Channels**
#log-review: post a report link and ask why a parse came in low. Other raiders can weigh in, and Zev reads it too.
#feedback: bugs, numbers that look off, feature requests, or anything that confused you. Zev builds ParseForge and reads every message.
#announcements: ParseForge automatically posts an awards card here for every public report opened on the site. Read-only.
#changelog: what shipped, and which reports it fixed. Read-only.

**Rules**
1. Be decent. No harassment, slurs or personal attacks, and don't flame anyone's parses.
2. Stay on ParseForge and Classic/TBC raiding. No spam, ads or selling.
3. Don't post anyone's personal info.
4. If ParseForge gave you bad advice, post the report link and what you expected in #feedback. Wrong recommendations are ParseForge's worst bugs, so they get fixed first.
5. Zev moderates. Rule-breaking messages get deleted, and serious or repeated violations lead to removal from the server.
```

The angle brackets around the link stop Discord from unfurling a preview card under the welcome.

### Copy: the #feedback opener

Post, then pin, in `#feedback`:

```
**From Zev, who builds ParseForge (and LootList+)**
Post feedback here instead of DMing me.

What helps most:
- **Something broken:** the report link, what you clicked, what happened and what you expected to happen.
- **A number or recommendation that looks wrong:** the report link, character name and what you expected instead. Accuracy is the whole point of ParseForge, so these jump the queue.
- **A feature you want**, or anything that confused you.

Be blunt. I read every message.
```

### Copy: the #log-review opener

Post, then pin, in `#log-review` (added 2026-09-28 with `#changelog`):

```
**How to get a useful answer here**
- Paste the Warcraft Logs link, or the ParseForge link if you already ran it.
- Name the boss and the character you're asking about.
- Say what you expected. "Why is my activity only 80% on Gruul?" gets a better answer than "why is my parse bad?"
```

### Copy: first #changelog post

Drafted 2026-09-28 (plan 05-08, G-05-16 gap closure). Post, then leave unpinned, in `#changelog`,
only if the deploy go-ahead authorizes it (D-11, G-05-16 decision 2):

```
The Discord link on parseforge.gg now opens #welcome, not #feedback — that's the room you land in first.
#announcements now gets a card only when a person opens a report on the site — search engines and other crawlers no longer trigger a post.
The crawler-posted backlog in #announcements was cleared; the original cards are still here.
```

Posted or declined status recorded under this heading by plan 05-08 Task 4.

**Not posted (2026-09-28, plan 05-08 Task 4): blocked by a Discord permission error.** The drafted
copy's third line ("The crawler-posted backlog in #announcements was cleared...") was dropped
first — the developer chose to defer the D-11 (b) purge to themselves (see
`## #announcements purge (D-11)` below), so that line would have been false at post time. The
remaining two-line text was staged and dry-run confirmed
(`node scripts/discord-bot.mjs post --channel changelog --file <tmpfile>`, target `#changelog`
`1553974680459681823`, text as below), then `--execute` failed:
`Discord POST /channels/1553974680459681823/messages -> HTTP 403, code 50013` (Missing
Permissions). Read-only inspection of the channel confirms why: `#changelog`'s only permission
overwrite is `@everyone` (role id = guild id) with `deny: 377957124096` (includes Send Messages)
and no `allow` — there is no channel-specific overwrite granting the ParseForge bot's own role
Send Messages back, so the bot inherits the same read-only restriction as every other member, even
though its guild-level role permissions include Send Messages. This is a real Discord permission
gap in the D-13 channel setup, not a script bug — fixing it means either the developer adds a
channel-specific "allow Send Messages" overwrite for the bot's role in `#changelog`, or the
developer posts this message themselves; this plan does not modify live Discord role/channel
permissions unilaterally. **Deferred to the developer, alongside the purge above.** Text ready to
post as soon as either fix lands:

```
The Discord link on parseforge.gg now opens #welcome, not #feedback — that's the room you land in first.
#announcements now gets a card only when a person opens a report on the site — search engines and other crawlers no longer trigger a post.
```

Once posted, run `node scripts/discord-bot.mjs post --channel changelog --file <tmpfile> --execute`
(after the permission fix) — this exact command already dry-run-confirmed the target channel and
text above; only the permission gap blocks it.

### Copy: #feedback forum guidelines

Added for plan 05.1-03 (D-11). This is the private `feedback` forum's Post Guidelines — Discord
shows it to a member before they start a new post. Signed as Zev, in the same voice as the
`#feedback` opener above. The transparency line matters: this forum is where the ParseForge
Discord bot's feedback loop files a real, public GitHub issue for every post, so members need to
know that before they type anything personal.

```
Post one topic per post, with a short title.

What to post:
- **Something broken.** What you clicked, what happened, what you expected instead.
- **A number that looks wrong.** The report link, the character, and what you expected.
- **A feature you want**, or anything that confused you.

Report links and screenshots are welcome. Tag your post Bug or Feature.

Every post here becomes a public issue on ParseForge's GitHub, with your post's text and a link
back to this thread — but never your Discord name. When it's fixed or shipped, I'll reply in the
thread and the title gets a (FIXED) or (SHIPPED) in front.

— Zev
```

Applied as the forum's Post Guidelines (topic field) 2026-10-02 by the ParseForge bot
(`feedback-forum --open --execute`, plan 05.1-08 Task 3), when the forum opened to `@everyone`.

### Copy: #feedback-archive topic

Added for plan 05.1-08 (D-11). Set as the old `#feedback` text channel's topic once
`archive-channel` renames it to `#feedback-archive` — a channel topic, not a signed note, so it
doesn't need Zev's signature the way the pinned posts above do.

```
This is the old #feedback channel, kept read-only so its history stays readable. Post new feedback in the #feedback forum.
```

### Copy: role picker

Posted 2026-09-28 by the ParseForge bot in `#welcome` — three messages, each a group heading as
content with an action row of secondary buttons labelled with the role name, from
`lib/discord-roles.json`:

```
Pick every class you raid on. Tap to add a role; tap again to remove it.
```
Buttons: Warrior, Paladin, Hunter, Rogue, Priest, Shaman, Mage, Warlock, Druid.

```
Pick the roles you fill in a raid. Tap to add; tap again to remove.
```
Buttons: Tank, Healer, DPS, Raid Leader.

```
Pick the game version(s) you play. Tap to add; tap again to remove.
```
Buttons: TBC, Classic.

Message ids: `1554222135575052399`, `1554222137286332577`, `1554222138611998793`.

### Copy: updated #changelog post (role picker)

Drafted 2026-09-28 (plan 05-10, D-12). Supersedes 05-08's two-line draft above (SlopMonster 5/5).
**Posted 2026-09-28 by the ParseForge app** (message `1554222955083464776`, `#changelog`), via
`node scripts/discord-bot.mjs post --channel changelog --file … --execute`, after the developer said
"Can you please do it for me. The app should be posting itself". A first attempt had been blocked by
the harness (External System Writes); the retry on the developer's direct instruction went through.
Channel names are real `<#id>` links in the live post:

```
**September 28**
The Discord link on parseforge.gg now opens #welcome, not #feedback. That's the room you land in first.
#announcements now gets a card only when a person opens a report on the site. Search engines and other crawlers no longer trigger a post.
Use the buttons in #welcome to pick your class and raid role, and the game version you play. Tap again to remove one.
```

## #announcements purge (D-11)

**Deferred to the developer.** Task 3 proved the crawler filter on production (the trigger proof
and the crawler-tally evidence in `docs/OPS-01-SHIP-GATE.md`'s G-05-16 addendum). The purge itself —
bulk-deleting the crawler-posted backlog — was intentionally **not run** by the plan 05-08 executor:
the developer chose, 2026-09-28 in this session, to finish everything else in this plan and run the
purge themselves. `scripts/discord-bot.mjs purge-announcements` (built in Task 3, dry-run-only by
default) is ready for that.

**Dry run** (`node scripts/discord-bot.mjs purge-announcements --keep-after 2026-09-28T05:16:39Z`,
the deploy's ready time, run 2026-09-28 ~05:59Z UTC, read-only — changed nothing):

| Bucket | Count |
|---|---|
| total | 5309 |
| `keep_not_webhook` | 0 |
| `keep_pinned` | 0 |
| `keep_known` (the 4 known cards, each present once) | 4 |
| `keep_after` (posted at/after the deploy's ready time) | 3 |
| `too_old` | 0 |
| `delete` | 5302 |

Delete-bucket span: 2026-09-25T22:48:30.471Z (oldest) to 2026-09-28T04:59:10.694Z (newest — all
strictly before the deploy). Buckets reconcile: 4 + 3 + 0 + 5302 = 5309 = total.

**Deadline.** Discord's bulk-delete endpoint only accepts messages younger than 14 days. The oldest
delete-bucket message ages out of eligibility at **2026-09-25T22:48:30.471Z + 14 days =
2026-10-09T22:48:30Z UTC**. `purge-announcements --execute`'s own `too_old` bucket keeps a 1-hour
safety margin inside that line, so run it before **2026-10-09T21:48Z UTC** — after that, this
delete bucket's oldest members can only be removed one message at a time, which needs its own new
developer decision (`05-CONTEXT.md`'s deferred-idea list already names this).

**Exact commands for the developer to run** (repo root,
`export PATH="$HOME/.local/node20/bin:$PATH"` first):

```
# 1. Re-check current counts (read-only, changes nothing). The delete count will have grown by
#    however many more real reports were opened since the dry run above — always re-run this first
#    and read its own "delete:" line rather than reusing 5302.
node scripts/discord-bot.mjs purge-announcements --keep-after 2026-09-28T05:16:39Z

# 2. Execute with N set to that re-run's own "delete:" count.
node scripts/discord-bot.mjs purge-announcements --keep-after 2026-09-28T05:16:39Z --execute --expect-delete N
```

The script refuses to delete anything (exit 1) unless `too_old` is 0, all four known codes are
present exactly once, and the recomputed delete count equals `--expect-delete` — so a stale `N` is
safe (a refusal) rather than dangerous. It deletes in batches of at most 100 via Discord's
bulk-delete endpoint, stops at the first failed batch, and re-scans afterward.

`WINDOWS.md` rows #26 and #28 stay **open** until this purge runs and its counts are recorded here
and in `docs/OPS-01-SHIP-GATE.md`'s G-05-16 addendum — see that addendum's `#### Sign-off` for the
full closure-condition accounting.

## #announcements check and backfill

| Report | Code | Featured fight | Status |
|---|---|---|---|
| Demo report (homepage and sitemap demo) | `ZjKgNYxVcAqR8pGJ` | fight 23 (kill) | posted 2026-09-24 by plan 05-01's preview tracer (UAT test 3) |
| C'Thun, Temple of Ahn'Qiraj | `CyhwP713Dqf8RWvZ` | fight 70 (kill) | posted 2026-09-25 by plan 05-04's production proof (UAT test 4) |
| Magtheridon, Gruul / Magtheridon | `yGR3dVTwr71Hc68D` | fight 18 (kill) | already posted (seen 2026-09-28); not opened by plan 05-08 (already posted) |
| Archimonde, BT / Hyjal | `n6zb8WYBcf1LGKNa` | fight 103 (kill) | already posted (seen 2026-09-28); not opened by plan 05-08 (already posted) |

The retail Mythic+ report `q9dwBX6Z2vg1QKD4` was deleted from `#announcements` on 2026-09-28
(checklist row 10) — both backfill targets were already posted, so this plan opens neither URL.

Backfill URLs, each opened at most once, only by plan 05-08 after its deploy, only if row 10 found
the card missing:

```
Magtheridon: https://parseforge.gg/analyze/yGR3dVTwr71Hc68D?fight=18&view=awards&ref=discord
Archimonde:  https://parseforge.gg/analyze/n6zb8WYBcf1LGKNa?fight=103&view=awards&ref=discord
```

Check first (checklist row 10): a card already present is marked `already posted (seen
YYYY-MM-DD)` and its URL is never opened; a missing one is opened exactly once by plan 05-08 after
its production deploy, because that render is also the live proof that the plan 05-05 trigger fix
still posts from a real `/analyze` view into a now read-only `#announcements`; each report
announces once ever (`markAnnouncedOnce`), so a second open does nothing.

## Sharing the invite

Post this (or something in the same voice) wherever makes sense — your own community, a guild
chat, wherever people already know you:

- "I built a free raid-log analyzer for WoW Classic and TBC. Paste a Warcraft Logs link and it shows why a parse came in low. Bug reports and feature requests go in the Discord: [invite link]"
- "If you use LootList+: I also make ParseForge, a free log analyzer that lines your raid up against the top parses on each fight. Feedback goes in the Discord: [invite link]"

Never "sponsored," never "check out my sick new tool" — this is a developer sharing their own
second project, not a placement. The link to share is the `#welcome` invite recorded in
`docs/DISCORD.md`.

## What this deliberately does not include

- **No `#general` channel.** `#welcome` is not a chat channel (D-03) — add one once there's an
  organic reason for people to hang out beyond announcements/feedback/welcome.
- **No Community mode** (Rules Screening, Welcome Screen, Server Guide or Onboarding) — declined
  by the developer on 2026-09-27. Onboarding needs at least seven default channels.
- **No embedded Discord widget on the site** (D-04) — a widget honestly shows the member count,
  which undercuts the exact "not an empty room" goal this kit exists to solve before the server has
  real activity. Revisit once membership is something worth showing off.
- **No in-app feedback form** (D-08) — the invite link is the feedback mechanism this phase; no new
  site code, fastest to ship.
- **No shared moderation with LootList+** (D-01, D-02) — a dedicated ParseForge server, moderated
  solely by the developer.
- **No bot or management API** — the app holds only the write-only announcements webhook, so every
  row in this checklist is manual.
