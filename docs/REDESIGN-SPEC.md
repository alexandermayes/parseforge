# ParseForge redesign and design system: spec

Status: direction chosen and foundations built, 2026-12-19. No public screen uses them yet; section 12 has the order.
Covers roadmap Phase 7 (DSGN-02, DSGN-04, SEO-05) plus two items that can ship before it.

## 1. The brief

Designing a redesign and a reusable design system for ParseForge, for raiders and raid
leaders, on the web (desktop for reading a report, phone for links opened from Discord).

- **Goal:** paste a log, see the one thing to change before the next pull.
- **Tone:** a scoreboard run by a raid leader who is good at it. Blunt, a bit theatrical, never corporate.
- **Main objection to beat:** "this is another wall of numbers, like the site I got the log from."
- **Must remember:** your result arrives as a forged object: one big number and a stamped grade on a dark stage.
- **Constraints:** URLs frozen and the SEO gate per route (SEO-05), protected share and awards
  elements, dark and light themes at parity, 4.5:1 text contrast, ad slots, the OPS-01 ship gate,
  and guides that also feed the Discord bot.

## 2. What is wrong today

Measured on production at 1366 and 375 wide.

| Screen | Visible words | Height | What is wrong |
| --- | --- | --- | --- |
| Home | 295 | 1948px | Six sections of equal weight. One typeface, one accent, no image, no brand moment. The only product visual is a small text card. |
| Player report | 428 | 2572px | The headline result (439 DPS, 4th percentile) is small. Seven detail tabs. An empty framed box sits between the pickers and the answer. |
| Raid tab | 964 | 4115px | The heaviest screen by a wide margin. |
| TBC audit | 300 | 2695px | Long for a page whose job is "where do I paste my link?". |
| Guide | 422 | n/a | Fine. Guides are the place long copy belongs. |

Other findings:

- **Discord is nearly invisible.** One muted link in the footer. Nothing in the nav, on home, on
  a report, or on an error, which is where people have something to say.
- **The nav is organised by search landing page** (WoW Forever, TBC Audit, Guides, How it works),
  not by what a visitor came to do.
- **The empty box on report pages is the `analyze-mid` ad slot.** It reserves an ad-sized box
  between the pickers and the result while AdSense reports `unfilled`. The ship-gate notes put
  that down to the AdSense account still being in review when the gate last ran, so the empty
  state is expected, but the slot's position pushes the answer down whether or not it fills.
- **The logo is a 20px PNG hammer** beside gold text. It cannot scale to a footer, an OG card or a
  Discord avatar.

## 3. Research

| Source | What it was used for | Result |
| --- | --- | --- |
| Refero styles | Visual direction | 14 candidate styles reviewed, 4 retrieved in full: Bridge Money, Step, Strava, Offsuit. |
| Refero screens | Concrete patterns | Stat profiles (The Athletic, Xbox, Pexels), single-input heroes, Discord feedback entry (Dona, Discord, Airbnb). |
| 21st.dev | Components to borrow structure from | Hero-with-preview and number-ticker components reviewed. None adopted wholesale; see section 9. |
| Fontshare | Typeface candidates | Licence read in full (FFL 2.0, 17 Aug 2026). Rules Fontshare out; see section 6. |
| Fonts In Use | How sport and game identities use type | **Blocked.** The site returned 403 to every request, automated and in-browser. Not used. |
| Juice (tryjuice.ai) | Design-taste model that generates page comps | Not connected in this workspace. Suggested for the comp round in section 14. |
| The four attached guides | Process ideas | Adopted: package the system as a Claude skill, one icon pack, write copy rules from the niche, SVG over raster. Not adopted: GSAP (section 8). |

What the screens showed:

- **Stat pages put identity left and three or four big numbers right, with nothing between the
  header and the numbers** (The Athletic player page). ParseForge puts pickers, tabs and an ad
  slot there.
- **Products that take feedback in Discord say so in the product**, in one sentence, where the
  user is already looking (Dona's feedback dialog). A footer link does not do this.

## 4. Direction

### Chosen: "Forge poster"

Picked on 19 December 2026 from the three comps (step 1).

A black stage, one enormous italic line, and gold treated as metal. Your pull is a poster and
your grade is the object on it. Everything explanatory stays small, upright and plain.

**Reference lock**

- **Primary reference:** Bridge Money, "gold rush grotesk".
- **Preserve:**
  1. A near-black, lightly grained stage as the canvas for every headline result.
  2. Heavy italic grotesk for poster-scale lines and for the hero number. Upright for everything else.
  3. Proof as a graphic event: one number at full scale, its unit tucked under the right edge. Never a metric inside a small card.
  4. Gold objects with a lit rim and a shaded face, used sparingly beside the type.
  5. A second poster at the end of the page: the wordmark filling the footer.
- **Borrow only:**
  - From Step: charcoal bento panels separated by fill alone (no outline, no shadow), each holding one cropped piece of the product.
  - From Offsuit: a tiny proof capsule above the headline, and spring motion kept to small pills and the cycling example, never the page.
- **Role rules:**
  - Gold is the main action, the active state, and forged objects. It is never body text and never a page background. (Keeps the existing rule: one filled gold button per box.)
  - Italic is for poster lines and hero numbers. Never nav, labels, buttons or table headers.
  - Class colours identify a raider. On the player stage the picked raider's class colour lights the stage. They mean nothing else.
  - Status colours are verdicts. Blue is you and grey is them in every comparison (unchanged).
- **Media strategy:** code-native only.
  - Forged marks: a small set of SVG objects (grade stamps, award medals, the hammer mark) with a gradient face, a 2px highlight rim and an offset extrusion.
  - Live fragments: real components rendered with demo data inside panels. Not screenshots, which go stale.
  - Game icons: `GameIcon` and Wowhead, as today.
  - No stock photos, no generated fantasy art, no art in Blizzard's style.
- **Reject:** copy-left screenshot-right heroes, icon-grid feature lists, glass cards and gradient
  blobs, purple gradients, fantasy serifs, count-up on every number, scroll-triggered reveals.
- **Considered and set aside:** Strava (light canvas that depends on photography), Discord
  (illustration-led, needs an illustrator), Kippo and BitcoinOS (too theatrical for a tool people
  use between pulls).

### Set aside

Both were built as comps and not chosen.

- **"Scoreboard"** (primary: Step). Upright heavy grotesk, charcoal bento panels throughout,
  product on the left and promise on the right. Closest to today's site. Lowest risk, least
  memorable.
- **"Pocket object"** (primary: Offsuit). Very large light-weight conversational type, one lit
  object, almost no chrome. Calmer and more premium, less like a game tool.

### What the comps settled

The comps drew home and the player report at 1440 and 375 wide, dark theme only, with a
placeholder logo. Values that worked, as a starting point for step 2:

- **Poster line:** Archivo 800 italic, `clamp(54px, 12.2vw, 176px)`, line-height 0.86, tracking -0.045em.
- **Hero number on the player stage:** Archivo 800 italic, `clamp(110px, 14.5vw, 208px)`. Any larger and the grade stamp wraps under the number at 1440.
- **Player stage:** name, number, grade stamp, "Fix this first", the two comparison bars and the share buttons fit one 900px-tall screen at 1440.
- **Forged objects beside the poster line** sit in the gutters on wide screens and move above and below the line under about 500px, so they never cover a letter.
- **Footer wordmark:** an SVG `<text>` with `textLength` so it always spans the column exactly. A CSS font size overflowed.
- **Colours used:** page `#0a0a0e`, panel `#17171c`, text `#f5f4f0`, muted `#cfcfd6`, gold action `#f0b429` with `#14110a` text, forged gold `#fff6cf` to `#f0b429` to `#7a4d0c`. These still have to be mapped to oklch tokens and pass `theme-parity`.

Not settled by the comps: the light theme, motion, the raid and audit views, and the logo.

### What the foundations settled

Built in step 2. `docs/UI-RULES.md` and `/styleguide` now hold the rules; where they differ from this spec, they win.

- **Light theme:** a dark stage on a light page, as recommended in decision 2. Panels are white with a hairline there,
  not a grey fill: class, tier and gold text only just clears 4.5:1 on the page and fails on anything darker.
- **Poster line height** is 0.93, not 0.86. Set left-aligned, a "g" touched the "l" under it.
- **Hero number and stamp** are sized to the stage, not the window, so they stay side by side from 320px up.
- **Four metals:** gold for S and A, silver B, bronze C, iron D. The S has a sunburst rim and a molten letter, so it
  isn't a second gold A. They were flat SVGs at first, and are painted coins since the headline changed.
- **Font cost:** one Archivo file, 16 KB, loaded only on pages that use a display component.
- **Tick, switch and wait** came with the report (step 6). The wait is a button on cooldown, not a hammer and a spark.

### The game layer

Added in step 3, on request: the structure stays, and the site looks more like it belongs to the game. The rules are in
`UI-RULES.md` under "From the game". Each step brings it to its own screens:

- **Landing pages (step 4):** the checks as slots, and the enchant picture on real gear. Built. Each page opens on a
  finding from real logs: the example raid for TBC, the launch-week sample in `lib/game-versions.ts` for WoW Forever.
- **Home (step 5):** the supported games and the three panels carry slots. The live example shows the raider's class icon.
  Built. The raid panel is the pull's own awards, and the audit panel is the raid frames with a count on each.
- **Report (step 6):** gear rows become slots framed in the item's quality, with Wowhead's tooltip on hover as today. Casts
  and buffs show their icons. The boss's icon sits beside the pull. Built, with the dungeon journal's portrait for the
  boss, and the report's sections as action bars.

Icons load from Wowhead's server, as they already did. None of Blizzard's art is copied into this repo.

## 5. Information architecture

### Navigation

| Today | Proposed |
| --- | --- |
| WoW Forever, TBC Audit, Guides, How it works, theme | **Analyze** (home; a compact paste field on report pages), **Games** (menu: WoW Forever, TBC audit), **Guides**, **Discord** (button), theme |

- The game pages stay real `<a>` links in the DOM inside the Games menu, and stay in the footer,
  so they remain site-wide crawlable links (SEO-05).
- "How it works" leaves the nav. It is a button beside the paste field on home.
- Built with **New report** in place of Analyze, off home only, as today. A report page has no paste field in the header.

### Home: six sections become four

1. **Poster.** Proof capsule ("Classic, TBC, WoW Forever"), a two-line headline, the paste field.
2. **Stage.** A live example result: grade stamp, hero number, the one fix. Cycles three real
   examples. Replaces the text example card and "What it checks".
3. **Three panels.** One per question the product answers: whose pull was it (Player), who do I
   talk to (Raid), who was missing what (Audit). Each is a live fragment that links to the demo.
   Replaces "How it works" and "Works with your game".
4. **Community.** Discord, recent reports, guides. Then the footer wordmark.

### Report page

- **Report bar** (sticky): report name, pull picker, raider picker, and the protected
  `share-header` control. Nothing else sits between it and the stage.
- **Stage:** raider name and spec, grade stamp, hero number with its unit and percentile, and one
  verdict sentence. The protected `share-player` and `share-discord` controls sit on the stage's
  bottom rail.
- **Detail tabs: seven become three.** Damage (DPS, Abilities), Setup (Gear, Talents, Buffs),
  Rotation (Casts, Timeline). Check `tab_switched` counts in PostHog before merging; a tab that
  is rarely opened is a candidate for folding in, one that is heavily used keeps its own place.
  **Built as five:** Damage, Gear, Talents, Buffs, Casts. Gear, Talents and Buffs were each opened by almost as many
  people as Casts, so they keep their own place. The timeline sits under the casts. Old links still open the right one.
- **Raid tab:** the awards panel stays at the top (`awards-panel`, `awards-preview`,
  `share-awards` kept), followed by a short "talk to these three" summary, then the full table.
- **Ad slot:** `analyze-mid` moves below the verdict and collapses when AdSense reports
  `unfilled`. It never sits between a picker and an answer. Not part of step 6: see step 0b.
- **Feedback line** at the foot of every report: "Looks wrong? Tell us in Discord."

### Discord entry points

| Where | Form | UTM medium |
| --- | --- | --- |
| Nav | Button with the Discord mark | `nav` |
| Home, community section | Panel with one line and a button | `home` |
| Report foot | "Looks wrong? Tell us in Discord." | `report` |
| `LoadError` | "Still stuck? Ask in Discord." | `error` |
| After a share | "Want a second opinion? Post it in #log-review." | `share` |
| Footer | Link (exists) | `footer` |

Implementation notes:

- The invite URL stays in `lib/cross-promo.ts` and nowhere else. `CROSS_PROMO_UTM_MEDIUM` becomes
  a parameter of `buildCrossPromoUrl`, and `cross_promo_click` gains a `placement` property.
- Optional: a `/discord` route that redirects to the invite, for links people type or paste.
- Check Discord's brand guidelines before using their mark in the nav.

## 6. Visual system

### Type

| Role | Face | Setting |
| --- | --- | --- |
| Poster (home h1, closing line) | Archivo 800 italic | `clamp(2.75rem, 8vw, 7.5rem)`, line height 0.9, tracking -0.04em |
| Chapter (section openers) | Archivo 800 italic | `clamp(2.25rem, 5.5vw, 5rem)`, line height 0.95, tracking -0.04em |
| Hero number | Archivo 800 italic | `clamp(4rem, 12vw, 10rem)`, line height 1, tracking normal |
| Hero unit | Geist 500 | 1.25 to 2rem, under the right edge of the number |
| Headings, body, labels | Geist | Existing `.text-heading*`, `.text-body*`, `.text-caption`, `.text-label` |
| Table figures, codes | Geist Mono | `tabular-nums`, as today |

Why Archivo:

- It is the stated substitute for the primary reference's typeface.
- It is SIL OFL 1.1, and this repo's installed Next.js lists it in `next/font/google` with weight
  100 to 900, width 62 to 125, and italics.
- Fontshare faces are ruled out. The repo is public, and FFL 2.0 section 02 forbids distributing
  the font files through a repository or publicly accessible server. They also may not be
  subsetted or converted.
- To check when building: load only the italic for display unless the upright is needed for the
  footer wordmark, and confirm the added font weight does not move LCP.

`.text-display` (2.25rem, 700) is retired in favour of the poster and chapter styles.

### Colour

The existing neutrals (270 hue), gold and status tokens stay. New tokens:

| Token | Purpose | Note |
| --- | --- | --- |
| `--stage`, `--stage-foreground`, `--stage-muted` | The result stage | **Dark in both themes.** In the light theme the page is light and the stage is an inverted dark panel, so the signature survives and gold objects always sit on dark. |
| `--panel` | Bento panel fill | One step off the page background. No border, no shadow. |
| `--forge-hi`, `--forge-mid`, `--forge-lo` | Gold material: cream highlight, amber face, brown shade | Forged marks only. Never text, never a flat fill. |
| `--stage-glow` | Class-coloured light on the player stage | Set from the picked raider's `--class-*`. Decorative; text contrast must pass without it. |
| `--grain-opacity` | Stage grain | About 5%, SVG turbulence, under text, stage only. |

### Shape, depth, spacing

- **Radius:** controls 10px (today's `--radius`), panels and the stage 24px, pills for chips and status only.
- **Depth:** panels separate by fill. Shadows are for menus and dialogs only. "No surface inside a surface" stays.
- **Rhythm:** sparse between sections, dense inside a panel. Section gaps of 96 to 128px on desktop; 48px insets inside large panels.

### Icons

Lucide stays as the one interface icon pack. Forged marks are custom SVG and are the only
decorative graphics: six grade stamps, three medals, the hammer, a spark.

### Logo

Redraw as SVG. Three concepts to draw before choosing:

1. **Hammer P.** The hammer head forms the counter of a P.
2. **Struck bar.** A parse bar on an anvil silhouette.
3. **Grade seal.** A stamped ring that also frames the grade stamps, so the logo and the product share one shape.

Deliverables: the mark in one colour and in gold material, the wordmark in Archivo 800, a favicon
set, the OG card template (`app/og/route` needs the display face too), and Discord server and bot
avatars. The name does not change.

## 7. Writing

### Voice

A raid leader who is good at it: says what happened, says what to change, moves on.

| Role | Pattern | Length |
| --- | --- | --- |
| Poster line | A payoff or an order that breaks into two lines | 2 to 7 words |
| Support | What the thing does, in everyday words | One sentence |
| Verdict | What happened. What to change. | Two short sentences |
| Button | Verb first; says what happens next | 1 to 3 words |
| Error | What went wrong, what to do, where to ask | Two sentences and a link |

- A number always travels with its unit and what it is compared to.
- "Percentile" is the Warcraft Logs ranking. Letter grades are ParseForge's own. (Unchanged.)
- Fixed words: pull, raider, parse, grade, audit, fix. Do not rotate synonyms.
- Banned: unlock, seamless, powerful, next-level, supercharge, and any sentence that could sit on
  another product's site unchanged.

### Word budgets (visible by default)

| Screen | Today | Budget |
| --- | --- | --- |
| Home | 295 | 120 |
| Player report, outside data tables | 428 | 150 |
| Raid tab, outside data tables | 964 | 350 |
| TBC audit and WoW Forever landings, above the FAQ | 300 | 180 |
| Guides | n/a | No budget |

**Move, do not delete.** Copy that explains scoring or ranks for a search term moves into a
guide, a `Hint`, or a collapsed "How this is scored" block that stays in the HTML. Ranking
content is not removed (DSGN-04).

## 8. Motion

This rewrites the motion section of `docs/UI-RULES.md`, which today allows nothing beyond hover
colour, menus and a spinner.

**The rule that stays:** the answer is never late. Every number, grade and heading is in the
HTML and readable on first paint. Motion may decorate an arrival; it may not gate content. No
content starts at opacity 0, and nothing waits for a scroll.

| Moment | What moves | Timing |
| --- | --- | --- |
| **Stamp** | The grade stamp and hero number settle from 1.06 scale with a brief rim highlight, once per result | 350ms, ease-out-expo, transform only |
| **Strike** | Comparison and percentile bars grow to their value; the figures do not move | 400ms, 40ms stagger, six bars at most |
| **Tick** | The hero number rolls from the old value to the new one when the user changes pull or raider. Not on first load. | 600ms at most |
| **Press** | Colour on hover, 0.98 scale on press; spring on small pills only | 150ms |
| **Switch** | Tab content crossfades with an 8px slide | 200ms |
| **Wait** | `LoadingStatus` becomes a forge loader: hammer, spark, the step name | Loops until done |
| **Example** | The home stage cycles three results; pauses on hover and focus | 5s per result |

- Tokens: keep `--duration-fast`, `--duration-base`, `--duration-slow`, `--ease-standard`. Add
  `--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1)` and `--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1)`.
- Reduced motion: the existing global reset stays. Every animation's end state is the first-paint state, so nothing is lost.
- **CSS only.** Every moment above is one to three properties, so no animation library is added.
  Revisit only if a marketing page needs timeline choreography.
- View transitions between pulls are worth a look, but read `node_modules/next/dist/docs/` for
  this Next.js version before relying on them.

## 9. Components

| New | Purpose |
| --- | --- |
| `Stage` | The dark, grained result surface; takes an optional class colour |
| `StatHero` | Hero number, unit, comparison |
| `GradeStamp` | Forged letter grade |
| `PosterHeading` | Poster and chapter type with balanced line breaks |
| `BentoPanel` | Fill-separated panel holding one live fragment |
| `ProofCapsule` | Small line above a poster heading |
| `DiscordCta` | One component, all six placements, instrumented |
| `.wordmark` | The closing poster: the name across the foot of every page |

| Changed | Change |
| --- | --- |
| `Navbar`, `Footer` | New IA, Discord button, wordmark |
| `LandingHero`, `ExampleResult` | Become the poster and the live example stage |
| `HowItWorks` | Folds into the three panels; kept for the `?` dialog |
| `GearSlots` | The character pane in real gear |
| `LoadingStatus` | Forge loader |
| `LoadError` | Adds the Discord line |
| `AdSlot` | Collapses when unfilled; `analyze-mid` moves |
| `ReportUrlForm` | Larger single field; compact variant for the report bar |

Unchanged: `ScrollTable`, `SortableTableHead`, `ComparisonBar`, `CopyButton`, `Hint`, `GameIcon`,
`GuidePage` and its parts, `describePull`.

From 21st.dev, borrow structure only (the cycling number and the hero-with-live-preview
patterns), rebuilt on ParseForge tokens.

## 10. Keeping it consistent

1. **`docs/UI-RULES.md` is rewritten**, not replaced: new Look and Motion sections, the word
   budgets, the role rules from section 4. It stays the checklist a change is reviewed against.
2. **A `/styleguide` route** (noindex, out of the sitemap) renders every token and component in
   both themes. It is the visual test surface and the first thing built.
3. **A project Claude skill**, `.claude/skills/parseforge-design/`, holding the tokens, role
   rules, voice table, motion table and the gate commands, so every later session applies the
   system without being told.
4. **Gates:** `theme-parity`, `token-audit`, `seo-invariants` and `protected-elements` cover the
   new tokens and routes. Optional addition: a `copy-budget` script that counts visible words per
   route against section 7.

## 11. Constraints checklist for every route

- URLs, canonical, robots and JSON-LD types unchanged; heading order kept; links stay `<a>` (SEO-05).
- All six `data-protected` elements present and reachable; no ad slot pushes one down.
- Both themes at 320, 390, 768 and 1366; keyboard only; text 12px or larger and 4.5:1.
- New interactions carry PostHog events; the post-deploy live-traffic check passes (OPS-01).
- A guide edit is followed by `node scripts/build-bot-data.mjs`.

## 12. Order of work

DSGN-02 says low-traffic routes first, so pull page views per route from PostHog before fixing
the order of steps 3 to 6.

| Step | Scope | Depends on |
| --- | --- | --- |
| 0a | Discord entry points (section 5). Fits Phase 5. Live. | Nothing |
| 0b | Move and collapse `analyze-mid`. Built on `claude/charming-gagarin-7254ca`, not merged. | Nothing |
| 1 | Three comps of home and the player stage, one per direction; choose one. Done: Forge poster. | This spec |
| 2 | Foundations: fonts, tokens, `Stage`, `StatHero`, `GradeStamp`, `BentoPanel`, `/styleguide`, UI-RULES rewrite, the skill. Live. | Step 1 |
| 3 | Lowest-traffic routes: privacy, terms, guides chrome. Also the game layer and the writing rules, with a copy pass over the whole site. Live. | Step 2 |
| 4 | Landing pages: WoW Forever, TBC audit. Live. | Step 3 |
| 5 | Home, nav, footer. The name in the new face in the header, the footer and on share images. Live. | Step 3 |
| 6 | Report: player stage, then raid, then audit. Built on `feat/forge-report`. | Step 5 |
| 7 | The logo's hammer, Discord art. The share images are live. | Step 1 for the choice, step 5 to ship |

The roadmap lists Phase 7 as depending on Phases 1, 4 and 6. Steps 0a and 0b do not touch the
redesign and can ship now. Steps 1 and 2 change no public route.

## 13. How we will know it worked

Capture each of these before step 2, then compare per route after it ships:

- Home: share of sessions that submit a report (`report_submitted`).
- Report: share that pick a raider or switch a tab; share that use a share control.
- Discord: `cross_promo_click` per 1,000 sessions, by placement.
- Speed Insights: LCP, CLS and INP no worse than before on each route.
- Search Console: impressions and clicks per route for two weeks after each route ships.

## 14. Decisions needed

1. **Direction:** decided, Forge poster.
2. **Light theme:** built as recommended, a dark stage on a light page. Going dark only is still open until step 3 ships.
3. **Nav:** move the game pages into a Games menu.
4. **Detail tabs:** decided by the `tab_switched` numbers: five, not three.
5. **Logo:** redraw now alongside the comps, or after home ships.
6. **Sequencing:** start steps 1 and 2 now, or hold the whole redesign until Phase 6 closes.
