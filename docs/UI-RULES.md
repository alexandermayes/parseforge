# UI rules

How the interface is put together, so the next change looks and behaves like the rest. Tokens live in
`app/globals.css`; what may not move is in `PROTECTED-ELEMENTS.md`. `/styleguide` draws every token and
component with real content. It is the first thing to look at, and the first thing to add to.

The look is called Forge poster: a dark stage, one enormous italic line, and gold treated as metal. Every screen has
it. Why it looks the way it does is in `REDESIGN-SPEC.md`.

## What each screen is for

| Screen | The question it answers first |
|---|---|
| Player | Whose pull is this, how did it go, and what is the one thing to change? |
| Raid | Who do I need to talk to? Awards, then the least prepared, the roster, who keeps missing buffs, deaths, healers and buffs. |
| Buff & gear audit | How many raiders have something to fix, and who, on this pull or across the boss kills? |
| Home, TBC audit, WoW Forever | Where do I paste my link? |
| Support | What do I get, and is it on? |
| Guild | Which night do I open? The last raid night first, then the ones before it. |

The player result puts the number, the comparison and "Fix this first" in one box: side by side from `lg`,
stacked below it. The fix comes from `lib/next-action.ts`, which picks from the engine's suggestions and never
changes their order or severity. The rest of the suggestions and all the evidence stay below.

On a report, the bar under the header holds the tabs and the pickers and stays in view. Each tab opens on its stage.
The name of the raider, the boss or the audit is there before the result is, and only what is under it changes.

## Components to reuse

| Need | Use | Rule it keeps |
|---|---|---|
| Copy or share anything | `CopyButton` | Says "Copied" only once the clipboard accepted it. If it refuses, shows the text selected. |
| Something didn't load | `LoadError` with `lib/api-error.ts` | One cause, one next step. Only a private log mentions visibility. A wait is shown only if the server sent one. |
| A result is loading | `ForgeLoading` with a line from `lib/loading-notes.ts` | The hammer on a blank coin, where the result will be. Names what is loading, then says what is being worked out, then says it's slow. Every line is something that really is happening. Give it a `key` that changes with what is loading. |
| Something small is loading | `LoadingStatus` | A button on cooldown. Names what is loading, and says so if it is slow. |
| The shape of what is coming | `Skeletons.tsx`, in a `SkeletonGroup` | What is already known is drawn, not greyed out: the raider's name, class and spec. One light crosses the whole group. |
| A line of text that isn't known yet | `SkeletonText` inside the element the words will be in | It takes that element's line height, so the line is as tall before the words as after. `chars` is about how long they will be. |
| A screen while its result loads | `RaidLoading`, `PickerLoading`, `PlayerStageLoading`, `AuditStageLoading`, `RaidNightStageSkeleton` around the `ForgeLoading` | One layout per screen, and it is the result's: the same boxes at the same sizes, with more of them filled in at each step. The server's loading screen and the page's own draw it from the same component. Measure it against the result when either changes. |
| A report the server is still fetching | `ReportLoading` | The layout of the tab the link opens, so the report fills it in without a jump. A crawler waits for the report instead, so a missing one is still a 404. No ads on it. |
| A link to a page that can be slow | `LinkPending` inside the `Link` | Metal runs along the foot of the header until the page is there. A quick page never shows it. |
| A wide table | `ScrollTable`, `STICKY_HEAD`, `STICKY_COLUMN` | Scrolls inside itself, with its headers and first column in view. The page never scrolls sideways. |
| A sortable column | `SortableTableHead` | Every sortable header shows it can sort, and `aria-sort` says which way. |
| The result a screen is about | `Stage` | One per screen. Dark in both themes, lit by the raider's class, and nothing readable depends on the light. |
| A landing page's opening result | `FindingStage` with `RaidFrames` or `OneInFour` | The count, what it counts, and which logs it came from. The numbers are real: `lib/demo-audit.ts` for the example raid. |
| A raider's result | `PlayerStage`, then `PlayerPanels` | Their name, class and boss from the first paint. The panels hold the fixes that didn't fit. |
| A pull's result | `RaidStage`, then the panels in `RaidPanels.tsx` | Lit in gold on a kill, unlit on a wipe. `TalkToThese` goes by prep only, which a raider can change. |
| Who keeps missing buffs | `MissedBuffs` | A count over every boss pull, judged the way the roster judges one. Asked for with a button, because it covers the whole log. A pull someone sat out is never held against them. |
| The audit's result | `AuditStage` with `AuditFinding` | The count, and the raid as frames. A frame with something to fix is a button to it. |
| Which pull a stage is about | `StagePull`, `BossPortrait` | The boss's portrait from the dungeon journal, beside its name. A boss without one, such as all the new ones in WoW Forever, gets its icon. |
| Bosses in a list | `BossIcon` with the pull's `encounterID` | An icon for every boss, the same size, so the names line up. A skull where Warcraft Logs has none. |
| The number of that result | `StatHero`, or `RollingStat` where it can change | Full scale, never without its unit. A long number shrinks to fit. |
| A letter grade | `GradeStamp` | Says the grade aloud. A letter in metal is ParseForge's grade and nothing else. Each coin is better made than the one below it: cracked iron, worn bronze, silver, gold, and gold with a molten S. |
| Home's headline | `RotatingHeadline` with `ForgeCoin` and `ForgeHammer` | "Paste a log &" stays and the hammer changes the end. The first ending is the headline: search and a screen reader only ever get that one. A new one has to fit on one line at 320px, so keep it to about 15 letters. |
| A poster line or a section opener | `PosterHeading` | Two to seven words, breaking into balanced lines. Brings its own font. |
| A piece of the product beside others | `BentoPanel` | One live fragment, set apart by its fill, with one link at most. |
| You against top players | `ComparisonBar`, `ComparisonLegend` | You are blue, they are grey, everywhere. |
| A list of abilities, buffs or talents against top players | `ComparisonRow` in a `COMPARISON_LIST` | Icon, name, both figures, both bars. Greyed out when the raider doesn't have it. |
| Change since the last report | `Delta` | Green for better and red for worse, always with its sign. |
| The sections inside a tab | `TabsList` with `variant="bar"` | An action bar with a word under every slot. They all fit on a phone. |
| Find a guild | `GuildSearchForm` | A name with its realm, or a link to the guild or any of its logs, so nobody has to spell the realm. The error sits under the field to fix. |
| A guild's raid nights | `RaidNightStage`, then `RaidNightList` | The newest night on the stage, lit in gold once something died. Every night opens its busiest log, and the other logs of that night sit beside it. Public logs only. |
| A report link field | `ReportUrlForm` | The label stays, the text survives an error, and the example is one the parser accepts. |
| An explanation that helps but isn't needed | `Hint` | Hover, focus or tap. Never hides a problem, a fix or an error. |
| What each raider ate, drank or put on their weapon | `CLAConsumables` | Sorted by what it does for their spec, not by item. Only no flask or elixir, no food and no weapon buff are red. An effect nobody used is grey, because it's a choice. |
| A game icon | `GameSlot` | An action button or a bag slot, gold when pointed at, done or picked out. `hotkey` numbers a step, `count` a stack, `quality` frames an item, `dim` is for what isn't there, `cooldown` for what is loading. Decoration: the words next to it carry the meaning. |
| Which icon stands for what | `lib/game-art.ts` | One picture for each thing a report talks about, the same on every tab. |
| An item as the game shows it | `.game-tooltip`, as in `TooltipFigure` | Dark in both themes. A real item with its real stats. |
| A game's landing page | `LandingPage`, `LandingSection`, `FaqSection`, `RelatedLinks` | Same order and spacing on each, and tighter around an ad. The questions stay in the HTML when closed. |
| What a check looks for | `CheckFigures` | Drawn with the icons a raider knows, with a sentence at most. The marks say whether it counts. |
| How ParseForge works | `HowItWorksDialog` | A button beside the report link field on home. Three steps as an action bar, then what is in a report. |
| The line above a poster heading | `ProofCapsule` | What it works with, each a link. Three items at most. |
| A live result on home | `ExampleStage` | Three raiders from one real pull, from `lib/demo-pull.ts`. Pauses when pointed at or tabbed into, and stops once someone picks. |
| What a report answers | `HomePanels` | The player, the raid and the audit, with the example pull's own grades, awards and missing enchants. |
| A link into the example report | `DemoReportLink` | Not prefetched, and every click says where it was. |
| The game pages in the nav | `GamesMenu`, from `lib/games.ts` | The links are in the HTML of every page, open or not. |
| Steps on a landing page | `ActionSteps` | An action bar with what to do beside each button. |
| Which slots need an enchant | `GearSlots` | The character pane in real gear. The gold slots come from the audit's own list, so it can't go stale. |
| A guide | `GuidePage`, `GuideSection`, `GuideFigures` | Its sections become its action bar. The Discord bot's help text is read from these files: run `node scripts/build-bot-data.mjs` after an edit. |
| Privacy, terms | `LegalPage`, `LegalSection` | Plain reading, with the section names down the side. Change `updated` when the meaning changes, not when the look does. |
| What supporters get | `SupporterStage` | The perks as buffs, grey until they are on for the person looking. Signing in and out happens here and nowhere else. |
| A pull in words | `describePull` | Boss, pull number, kill or wipe with its percentage, and length. |
| A raid in words | `describeRaid` | What died and on which pull, what didn't, and who came. Nothing the log doesn't show. |
| A way to tell us something | `DiscordCta` with a `placement` | One invite, from `lib/cross-promo.ts`. Every click is a `cross_promo_click` that says where it was. |

Report state in the URL goes through `useReportUrl`: one call changes every related parameter together.
Requests go through `useLatestRequest`, which drops an answer to a question nobody is asking any more.

## Look

**Type**

- Archivo italic is for poster lines, section openers, panel titles, hero numbers and grade letters. Never for nav,
  labels, buttons, table headers or running text. The one exception is the ParseForge name in the header. Everything
  else is Geist, upright.
- One poster line opens a page and one may close it. A section opener is a chapter, one size down.
- Use the display components, not the font by name: the face loads only on a page that draws with it.
- Numbers use `tabular-nums` and are right-aligned in tables. Monospace is for codes and times.
- Running text stops at about 75 characters a line: `max-w-measure`, not `max-w-prose`, which is too wide in Geist.
- Text is at least 12px, and at least 4.5:1 on its background in both themes.

**Colour**

- Gold is the main action, what is active, and forged metal. Never body text, never a page background. One filled
  gold button per box at most.
- `--forge-*`, `--silver-*` and `--iron-*` are metals. They go on the frame of a game slot as a gradient, never on text
  and never as a flat fill.
- The coins and the hammer are painted, in `app/art`. They were made for ParseForge with Higgsfield, not taken from the
  game. The site and the share images read the same files. A new one has the same angle, the same light from the upper
  left and a dark iron centre, and its letter has to read at 44px in both themes. `blank-cold.png` and `blank-hot.png` are those coins with the letter
  painted out, for the loader.
- The name is always set in the display face: live text in the header, and the outline in `lib/wordmark.ts` at the foot
  of the page and on share images.
- A class colour names a raider, and lights the stage for them. It means nothing else.
- Status colours are verdicts. The `--tier-*` colours are for a Warcraft Logs percentile, and the `--quality-*` ones frame
  an item in a `GameSlot`. Neither goes on anything else.
- You are blue and they are grey, in every comparison.
- No colour carries a meaning alone: there is always a word, a letter or an icon.
- A token with one value for both themes is listed in `THEME_CONSTANT` in `scripts/theme-parity.mjs`. A colour that
  text sits on or in gets a value per theme.

**From the game**

- Our readers know this interface by heart, so borrow it: the action bar, the bag slot, the item tooltip, the class
  colours, the slot layout of the character pane. Leave out parchment, carved borders and fantasy lettering.
- Every game icon sits in a `GameSlot`. Iron at rest, gold when its link is pointed at, its list is
  done, or it is what the picture points out. A slot that only fills in the picture is grey and dimmed.
- Pick an icon for what it does in the game: a letter for sending a log, the anvil for ParseForge, Stealth for privacy.
  One icon, one meaning on a page.
- An icon never stands alone. Words go beside it. On a phone's action bar, the number matches the heading it jumps to,
  and the name is there for a screen reader.
- A list of steps is an action bar, numbered like one. A flagged item is a tooltip. Buffs are icons with their bars.
- Items, spells and their stats are real. Look them up on Wowhead before drawing them.
- Icons load from Wowhead's server through `gameIconUrl`, and boss icons from Warcraft Logs' through `bossIconUrl`.
  Never copy Blizzard's art into this repo, which is public.

**Shape and space**

- Controls have a 10px radius, panels and the stage 24px. Pills are for badges only.
- A panel is set apart by its fill, with no shadow. It is white with a hairline in the light theme, because the class
  and gold text colours drop under 4.5:1 on any grey. Shadows are for menus and dialogs.
- No surface inside another; use a hairline.
- Nothing moves when a scrollbar comes or goes. The page always keeps its own, even under an open menu or dialog, and a
  box whose content can shrink or grow sets `scrollbar-gutter: stable`.
- Open between sections, 96 to 128px on a wide screen. Close together inside a panel.
- The edge of a field is `border-field`, 3:1 on its surface. Other hairlines are `border-border` or `border-input`.
- Links in text use `.link`. Colour alone doesn't mark a link.
- Anything you can click gets the hand cursor from the base styles, and changes when pointed at: a fill, an underline or
  a brighter colour. On a panel the fill is `hover:bg-surface-2 dark:hover:bg-surface-3`, because the dark panel is
  already the shade of `surface-2`.
- Focus rings come from the base styles. Don't add `outline-none`: in Tailwind 4 it also cancels
  `focus-visible:outline-*` on the same element.

## Share images

`app/og/cards.tsx` draws what Discord shows under a link: the raid awards, one raider, a whole report, and the site.

- They are read at about 400px wide in a chat, so make it big or leave it out. Nothing is under 20px on the 1200px card
  unless a long name forces it.
- Same parts as the site, redrawn in `app/og/kit.tsx`, because the renderer loads no CSS: the stage, poster type and game
  slots. Change one on the site and change it there. `kit.test.ts` checks the colours.
- They are always dark. A raider's class colour lights their own card, and the tile of an award they won alone.
- An award has an icon, one number with its unit, and the name of whoever won it. Gold frame for praise, iron for a jab.
- The image must come back whatever fails. A missing icon leaves an empty slot, and a missing analysis falls back to the
  report's card.

## Motion

The answer is never late. Every number, grade and heading is in the HTML and readable on the first paint. Motion marks
what just arrived; it never holds it back, starts it hidden, or waits for a scroll.

| Moment | What moves | How |
|---|---|---|
| Stamp | A hero number and its grade settle from slightly large, once per result | `.animate-stamp`, built into `StatHero` and the large `GradeStamp`. Change the `key` with the result. |
| Strike | Bars grow to their value, six at most. The figures beside them stay put. | `strike` on `ComparisonBar` |
| Tick | The hero number rolls from the old one to the new when the raider or the pull changes. Never on the first. | `RollingStat` |
| Switch | The section somebody opens settles into place, readable throughout | `.animate-switch` |
| Arrive | A result settles into the place its loading screen kept for it. A stage's heading was there already and stays put. | `.arrive` on the result's outer box, `.settle` on one box |
| Wait | The hammer strikes a hot blank every 1.5 seconds: it lights up, throws sparks and cools. No letter on it, because the grade comes with the result. | `ForgeLoading` |
| Small wait | A button comes off cooldown, over and over | `LoadingStatus`, `GameSlot cooldown` |
| Press | Colour on hover, a little give when pressed | `.press` |
| Blow | The hammer winds up and hits the end of home's headline, and the new words take the knock. The headline stays six seconds and a joke three. | `RotatingHeadline` |
| Idle | The coin and the hammer beside that headline sway a little, and light crosses the coin | `.forge-idle`, `.forge-glint` |
| Example | Home's stage moves to the next raider every five seconds, and the number lands again | `ExampleStage` |

- Anything that changes by itself needs a button to stop it, and stays still for someone who asks for less motion.
  Loading is the exception. It ends by itself, so it has no button. For less motion the hammer stays up and nothing
  flies, but the metal still glows and dims slowly, or a page that is loading looks like one that hung.
- A result that arrives still fades in for less motion, in 180ms and without moving. A hard cut from grey boxes to the
  answer is the harsher of the two.
- One loader often hands over to the next. They all keep the first one's time, so the hammer never jumps back up
  mid-swing. `ForgeLoader` does this itself. Beside a `Suspense` whose fallback has a loader, add `ForgeBeat`.
- The lines beside the loader play once and stop on "Still working". They never go round again.
- 400ms at most, except the hammer's 600ms swing, which holds nothing back: the old words stay until it lands. Only
  scale, colour, opacity and a few pixels of travel, and a few degrees for the hammer and what it hits. The end of an
  animation is the element at rest, so turning motion off loses nothing. CSS only, except the tick and the headline,
  which check for reduced motion themselves.
- `--ease-out-expo` is for something arriving, `--ease-standard` for a change of state, `--ease-spring` for small
  pills.
- Still allowed as before: menus opening, and a spinner or a shimmer while something loads.
- Moving to a raider and back jumps; it doesn't scroll smoothly. Scroll to something that isn't sticky: a pinned
  bar is always "in view", so the browser stays where it is.

## Words

- Show it before you write it. If a bar, an icon or a checkmark says it, the sentence goes.
- One short sentence is the limit for an intro. If it needs more, the rest goes in a `Hint`.
- Don't repeat a title in the line below it.
- Write like a raid leader: say what happened, say what to change, move on.
- Say what to do: "Use a flask or elixir before the pull", not "Consumables suboptimal".
- A number always comes with its unit and what it is compared with.
- Fixed words: pull, raider, parse, grade, audit, fix. Don't rotate synonyms.
- Class and spec names take capitals, one or many: a Beast Mastery Hunter, two Priests.
- Never: unlock, seamless, powerful, next-level, supercharge, or a sentence that would fit any other site unchanged.
- A raider who wasn't there, a value the log doesn't have, and a real zero are three different things. Say which.
- Don't name a cause the log can't show, or promise a gain.
- The percentile is Warcraft Logs' ranking. The letter grades are ParseForge's own score. Don't mix them.

### Sound like a person

Adapted from [humanizer](https://github.com/blader/humanizer) 5.0.2 (MIT). Read the line out loud. If you wouldn't say
it to a raider on voice, rewrite it.

| We had | We say |
|---|---|
| No flask or elixir detected | No flask or elixir |
| Significant casting downtime | Long gaps between casts |
| Here's what to look for in a tool, and what your logs can add. | A good tool keeps the records, and your logs fill in the rest. |
| Too many requests — please wait a moment and try again. | Too many requests. Wait a moment and try again. |

- Say the thing. No "not just X, but Y", no run-up ("Here's what", "Let's"), no last line that repeats the point.
- List what there is. Two things are two things; don't find a third.
- Join clauses with a word or a full stop, not a dash. A dash still marks an empty cell, and a range is still 5–10.
- "Is" and "has", not "serves as", "features" or "boasts".
- Name who does it: "Warcraft Logs ranks kills", not "kills are ranked". Leave it out when nobody cares who.
- Be suspicious of significant, optimal, detected, crucial, robust, comprehensive, ensure, leverage, elevate, showcase
  and simply. One can be the right word. Two in a line means nobody has said anything yet.
- Keep the jokes and the slang. "Always Be Casting" and "Enchants? Never Heard of Her" stay.
- Never change a number, a name, a quote, a legal condition, or how sure we are, to make a line read better.
- Page titles and search descriptions are frozen, dashes and all.

### How long

| Text | Pattern | Length |
|---|---|---|
| Poster line | A payoff or an order | 2 to 7 words |
| Support | What it does, in everyday words | One sentence |
| Verdict | What happened. What to change. | Two short sentences |
| Button | Verb first, says what happens next | 1 to 3 words |
| Error | What went wrong, what to do, where to ask | Two sentences and a link |

Words on show when a redesigned screen opens, outside data tables:

| Screen | At most |
|---|---|
| Home | 120 |
| Player | 150 |
| Raid | 350 |
| TBC audit, WoW Forever, above the questions | 180 |
| Guides | No limit |

`app/components/landing.test.ts` counts home and the landing pages. Over the limit, move text, don't delete it: into a
guide, a `Hint`, or a closed block that stays in the HTML. Text that ranks in search is never removed.

## Before changing a screen

Look at `/styleguide` first. A new component or token goes on that page in the same change.

Check it at 320, 390, 768 and 1366 wide, in both themes, with only the keyboard, and with a long name, an empty
roster, a wipe and a failed request. Then run the gates in `OPS-01-SHIP-GATE.md`.
