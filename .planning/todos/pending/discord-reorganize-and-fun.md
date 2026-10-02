---
created: 2026-10-02
source: developer request (session 2026-10-02, during Phase 5.1's interactions cutover)
resolves_phase:
resolved:
---

# Reorganize the ParseForge Discord and make it more fun

The developer wants the server better organized and more fun. Captured mid-cutover so
it doesn't derail Phase 5.1; scope it as its own phase (`/gsd-phase` add, then
`/gsd-discuss-phase`) once 5.1 is signed off.

Constraints any redesign has to respect or explicitly revisit:
- **Phase 5 D-03:** the public server deliberately keeps few channels ("fewer, busier
  channels look less empty"). A bigger layout reverses that decision — say so.
- **Phase 5 D-02:** Zev moderates alone, so every new channel or feature must stay
  low-maintenance.
- **Role picker (05.1-05/09):** the three `#welcome` picker messages
  (1554222135575052399, 1554222137286332577, 1554222138611998793) and their button
  `custom_id`s must keep working; `lib/discord-roles.json` stays the source of truth.
- **Bot channels (05.1-03/08):** `#feedback` is now a forum (1554569518049923153),
  `#feedback-archive` is read-only (1552413587094376620), `#ops` is private
  (1554569516355297321) and its id is a Railway variable — moving or renaming channels
  is fine, deleting/recreating them is not (ids are wired into the bot).
- **Open items first:** Phase 5 UAT 18/20 and the `#announcements` purge (deadline
  2026-10-09T21:48Z) should close before a layout change.
- Public copy stays signed as **Zev**; the bot's scoped (non-Administrator)
  permissions in `docs/DISCORD.md` stay scoped.

Open questions for the discuss step (the developer's call, not decided here):
- What "more fun" means: e.g. log-of-the-week / parse showcases, raid-night events,
  class channels or threads, bot flavour (achievements for top parses, playful replies),
  emoji/stickers, a cleaner category structure.
- Which of those the bot should do (new bot features) vs. plain Discord setup.
