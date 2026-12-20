---
name: parseforge-design
description: ParseForge's design system (Forge poster). Use for any change to what a visitor sees or reads on parseforge.gg - a page, component, style, token, animation, label, heading or error message - and before adding a colour, font, card, chart or motion.
---

# ParseForge design

The rules live in the repo, so this skill only says where they are and in what order to use them.

## Before you design

1. Read `docs/UI-RULES.md` in full. It has the component table, the look, the motion table, the voice, and the word
   limits. It is what a change is reviewed against.
2. Open `/styleguide` in the theme you are not used to. Every token and component is drawn there with real content.
3. Read `docs/PROTECTED-ELEMENTS.md` if you touch an existing screen. Those elements may be
   moved or restyled, never removed or renamed.
4. Moving a screen to the new look: read its part of `docs/REDESIGN-SPEC.md` (sections 5 and 12).

## While you build

- Reuse a component from the table in `UI-RULES.md`. If none fits, build one, and add it to that table and to
  `/styleguide` in the same change.
- Draw with tokens from `app/globals.css`. A hex value or a Tailwind palette class fails `token-audit`.
- One `Stage` per screen, one filled gold button per box, one poster line per opening.
- Show it before you write it. Then cut the sentence that repeats what is drawn.
- Use real numbers from the example report (`lib/demo-report.ts`). Never invent a raider, a figure or a quote.
- Nothing starts hidden and nothing waits for a scroll.

## Easy to get wrong

- **Percentile and grade are different things.** A percentile is Warcraft Logs' ranking, in item-quality colours. A
  letter grade is ParseForge's own, in metal.
- **The stage carries the `dark` class.** Put ordinary components on it and they pick up the dark tokens. Don't write
  colours for it by hand.
- **Light theme text colours only just pass.** Class, tier and gold text is measured on the page and on white. Put it
  on any other fill and you have to measure again.
- **Display type is `.type-*`, not `.text-*`.** `tailwind-merge` reads an unknown `text-*` as a colour and drops it.
- **Display components bring their own font.** Naming Archivo in a class without one of them on the page shows the
  fallback.
- **URLs, canonicals, robots, structured data and heading order are frozen** on public routes.

## Before you finish

Check 320, 390, 768 and 1366 wide, both themes, keyboard only, and reduced motion. Then:

```
npx tsc --noEmit
npm run lint
npm test
npm run theme-parity
npm run token-audit
npm run seo-invariants -- --base http://localhost:3000
```

`docs/OPS-01-SHIP-GATE.md` has the rest of what a production deploy needs.
