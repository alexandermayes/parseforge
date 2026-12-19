# UI rules

How the interface is put together, so the next change looks and behaves like the rest. Tokens live in
`app/globals.css`; what may not move is in `PROTECTED-ELEMENTS.md`.

## What each screen is for

| Screen | The question it answers first |
|---|---|
| Player | Whose pull is this, how did it go, and what is the one thing to change? |
| Raid | Who do I need to talk to? Awards, then the roster, then deaths, healers and buffs. |
| Buff & gear audit | Who was missing what, on this pull or across the boss kills? |
| Home, TBC audit, WoW Forever | Where do I paste my link? |

The player result puts the number, the comparison and "Fix this first" in one box: side by side from `lg`,
stacked below it. The fix comes from `lib/next-action.ts`, which picks from the engine's suggestions and never
changes their order or severity. The rest of the suggestions and all the evidence stay below.

## Components to reuse

| Need | Use | Rule it keeps |
|---|---|---|
| Copy or share anything | `CopyButton` | Says "Copied" only once the clipboard accepted it. If it refuses, shows the text selected. |
| Something didn't load | `LoadError` with `lib/api-error.ts` | One cause, one next step. Only a private log mentions visibility. A wait is shown only if the server sent one. |
| Something is loading | `LoadingStatus` | Names what is loading, and says so if it is slow. |
| A wide table | `ScrollTable`, `STICKY_HEAD`, `STICKY_COLUMN` | Scrolls inside itself, with its headers and first column in view. The page never scrolls sideways. |
| A sortable column | `SortableTableHead` | Every sortable header shows it can sort, and `aria-sort` says which way. |
| You against top players | `ComparisonBar`, `ComparisonLegend` | You are blue, they are grey, everywhere. |
| A report link field | `ReportUrlForm` | The label stays, the text survives an error, and the example is one the parser accepts. |
| An explanation that helps but isn't needed | `Hint` | Hover, focus or tap. Never hides a problem, a fix or an error. |
| A game icon | `GameIcon` | Decoration: the words next to it carry the meaning. |
| How ParseForge works | `HowItWorks` | Three pictures, the same on every page and in the dialog. |
| Which slots need an enchant | `GearSlots` | Drawn from the game's own slot list, so it can't go stale. |
| A guide | `GuidePage`, `GuideSection`, `GuideFigures` | The Discord bot's help text is read from these files: run `node scripts/build-bot-data.mjs` after an edit. |
| A pull in words | `describePull` | Boss, pull number, kill or wipe with its percentage, and length. |
| A way to tell us something | `DiscordCta` with a `placement` | One invite, from `lib/cross-promo.ts`. Every click is a `cross_promo_click` that says where it was. |

Report state in the URL goes through `useReportUrl`: one call changes every related parameter together.
Requests go through `useLatestRequest`, which drops an answer to a question nobody is asking any more.

## Look

- Gold is for the main action and for what is active. One filled gold button per box at most.
- Class, role, grade and status colours mean only that, and never carry the meaning alone.
- A surface (`.surface-card`) holds things that belong together. No surface inside another; use a hairline.
- Links in text use `.link`. Colour alone doesn't mark a link.
- Numbers use `tabular-nums` and are right-aligned in tables. Monospace is for codes and times.
- Running text stops at about 75 characters a line: `max-w-measure`, not `max-w-prose`, which is too wide in Geist.
- Text is at least 12px, and at least 4.5:1 on its background in both themes.
- The edge of a field is `border-field`, 3:1 on its surface. Other hairlines are `border-border` or `border-input`.
- Focus rings come from the base styles. Don't add `outline-none`: in Tailwind 4 it also cancels
  `focus-visible:outline-*` on the same element.

## Motion

- Numbers, results and headings are right on the first paint. Nothing counts up, fades in or waits for a scroll.
- Only colour changes on hover, menus opening, and a spinner or a placeholder's shimmer while something loads.
  CSS, under 200ms except while loading.
- Moving to a raider and back jumps; it doesn't scroll smoothly. Scroll to something that isn't sticky: a pinned
  bar is always "in view", so the browser stays where it is.

## Words

- Show it before you write it. If a bar, an icon or a checkmark says it, the sentence goes.
- One short sentence is the limit for an intro. If it needs more, the rest goes in a `Hint`.
- Don't repeat a title in the line below it.
- Write like a raid leader: pull, wipe, kill, uptime, DPS, HPS.
- Say what to do: "Use a flask or elixir before the pull", not "Consumables suboptimal".
- A raider who wasn't there, a value the log doesn't have, and a real zero are three different things. Say which.
- Don't name a cause the log can't show, or promise a gain.
- The percentile is Warcraft Logs' ranking. The letter grades are ParseForge's own score. Don't mix them.

## Before changing a screen

Check it at 320, 390, 768 and 1366 wide, in both themes, with only the keyboard, and with a long name, an empty
roster, a wipe and a failed request. Then run the gates in `OPS-01-SHIP-GATE.md`.
