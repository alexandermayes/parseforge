# Discord seed kit

This is the day-one content for a brand-new server — the copy to post and the short list of
things to do before the ParseForge Discord gets promoted site-wide (COMM-01, D-10). Nothing here
is automated: the developer runs every step by hand, the same way Phase 3's award pool was
reviewed before it shipped. Read the whole thing before posting anything.

## Before you post

- [ ] The server exists with both `#announcements` and `#feedback` channels created (see
  `docs/DISCORD.md` for the invite link and moderation notes).
- [ ] `DISCORD_ANNOUNCEMENTS_WEBHOOK_URL` is set in Vercel **Production** (already confirmed
  present per `docs/DISCORD.md`'s webhook section — this is a re-check, not a new step).
- [ ] The production deploy from plan 05-04 — the one that ships the site-wide footer and makes
  the auto-post path live for real visitors — has gone out. The backfill step below depends on
  this: opening an `/analyze` URL against a build where the auto-post isn't live yet produces
  nothing in `#announcements`.

## Channel topics

Set these as the exact one-line topic on each channel:

- **`#announcements`:** Every new public ParseForge report posts itself here automatically — no one pastes these by hand.
- **`#feedback`:** Tell me what's broken, missing, or confusing — this replaces DMing me directly, and I read everything.

## Welcome message

Post and pin this in `#announcements`:

```
Welcome to the ParseForge Discord. ParseForge is a free WoW Classic and TBC raid-log analyzer —
paste a Warcraft Logs report and it compares your raid's DPS, HPS, gear, consumables, and talents
against top-ranked players so you know exactly why a parse was low.

This server has two channels. #announcements posts itself: every new public ParseForge report
gets analyzed automatically and shows up here as soon as it's rendered, with the featured kill or
wipe as the embed. Nobody pastes those by hand.

#feedback is for you. If something's wrong, missing, or just annoying, say it here instead of
DMing me — that's exactly what this channel replaces, and I read every message.
```

## Seeding #announcements (the backfill)

Gathered live from `https://parseforge.gg` immediately before this document was finalized (see
"A note on freshness" below), excluding `ZjKgNYxVcAqR8pGJ` (plan 05-01's tracer report — already
posted, see `docs/DISCORD.md`'s Tracer evidence section). Each featured fight was picked with the
same rule the auto-post uses (`pickFeaturedFight` in `lib/discord-announce.ts`): the report's last
recorded kill, falling back to its longest wipe if there is no kill.

| Report code | Zone | Featured fight | Announce URL |
|---|---|---|---|
| `CyhwP713Dqf8RWvZ` | Temple of Ahn'Qiraj | C'Thun (kill, full clear) | `https://parseforge.gg/analyze/CyhwP713Dqf8RWvZ?fight=70&view=awards&ref=discord` |
| `yGR3dVTwr71Hc68D` | Gruul / Magtheridon | Magtheridon (kill) | `https://parseforge.gg/analyze/yGR3dVTwr71Hc68D?fight=18&view=awards&ref=discord` |
| `n6zb8WYBcf1LGKNa` | BT / Hyjal | Archimonde (kill) | `https://parseforge.gg/analyze/n6zb8WYBcf1LGKNa?fight=103&view=awards&ref=discord` |

**Do not paste these as cards by hand.** After the production deploy in "Before you post" has
gone out, open each URL above once in a normal browser tab. The page render itself is what fires
the real embed into `#announcements` through the shipped `maybeAnnounceReport` path — the same
code path a real visitor's page load triggers. This is deliberately not a parallel, hand-typed
implementation of that embed: whatever a first visitor sees on day one is then exactly what they
will see on day thirty, and if the embed is broken (a missing image, a wrong title), it is
visibly broken right now, while it's cheap to notice and fix, rather than quietly broken the first
time it matters.

Each report announces once and only once, permanently (`markAnnouncedOnce` in `lib/kv-cache.ts`)
— opening a URL a second time does nothing, and there is no undo short of clearing that report's
key in Redis. Open each URL exactly once.

**A note on freshness.** The three codes above were each confirmed directly against
`https://parseforge.gg/api/report/<code>` (HTTP 200, real WCL-backed report data) at the moment
this document was finalized — that endpoint, not the homepage list, is the ground truth for "is
this a real public report." The homepage's own `curl https://parseforge.gg` output turned out to
be a noisier signal than expected while drafting this: two independent `curl` calls seconds apart
routinely returned different subsets of recent codes, most likely because `FeaturedReports.tsx`
enriches each candidate with a live WCL call and any one of those can transiently fail per request,
not because reports vanish. Don't be alarmed if a quick re-check of the plain homepage `curl`
doesn't show every code below at the exact instant you look — re-run it once or twice, or just
trust the direct `/api/report/<code>` check, before assuming a code has gone stale. If a code truly
has rolled out of rotation, it's still a real report and can still be opened directly (a report
doesn't need to be on the homepage's recent list to render or to announce) — a fresher substitute
from that day's live list is just as good. One candidate seen during drafting
(`q9dwBX6Z2vg1QKD4`, a retail Mythic+ dungeon clear) was
deliberately left out even though it was a genuine public report — it doesn't match ParseForge's
own "WoW Classic / TBC raid-log analyzer" framing (CLAUDE.md), and a first impression is not the
place to raise that question.

## Sharing the invite

Post this (or something in the same voice) wherever makes sense — your own community, a guild
chat, wherever people already know you:

- "Another tool from the person who builds LootList+ — ParseForge tells you exactly why your WoW Classic/TBC parse was low. Free, no signup: [invite link]"
- "Been using this to check my own raid logs, sharing since a couple people asked — paste a Warcraft Logs link and it shows you what to fix."

Never "sponsored," never "check out my sick new tool" — this is a developer sharing their own
second project, not a placement.

## What this deliberately does not include

- **No `#general` channel.** An extra empty channel makes a brand-new server look emptier, not
  less (D-03). Add one once there's an organic reason for people to hang out beyond announcements
  and feedback.
- **No embedded Discord widget on the site.** A widget honestly shows the member count, which
  undercuts the exact "not an empty room" goal this seed kit exists to solve before the server has
  real activity (D-04). Revisit once membership is something worth showing off.
- **No in-app feedback form.** The invite link *is* the feedback mechanism this phase (D-08) — no
  new site code, fastest to ship. A lower-friction "Send feedback" button that doesn't require
  joining Discord first is a deferred v2 idea if Discord-gated feedback volume proves too low.
- **No shared moderation with LootList+.** This is a dedicated ParseForge server, not a channel
  inside LootList+'s existing one (D-01) — moderated solely by the developer (D-02), with no
  shared moderation surface to coordinate.
