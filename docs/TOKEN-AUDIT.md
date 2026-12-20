# token-audit report

This report is generated, never hand-written, by `scripts/token-audit.mjs` — it walks `app/`, `components/` and `lib/` for hardcoded Tailwind palette classes (`palette-class`) and six-digit hex colour literals (`raw-hex`), checks each against a reasoned allowlist (below), and inventories `app/globals.css`'s `@theme` categories. Regenerate it with `npm run token-audit -- --markdown docs/TOKEN-AUDIT.md` — never edit this file by hand, or it will silently drift from the codebase it describes.

## Findings

app/manifest.ts:11: raw-hex: #0c0c0f [ALLOWLISTED: The Web App Manifest spec's background_color/theme_color fields are read by the browser directly from the manifest JSON before any stylesheet loads — there is no CSS engine or custom-property cascade available at manifest-parse time.]
app/manifest.ts:12: raw-hex: #D4A843 [ALLOWLISTED: The Web App Manifest spec's background_color/theme_color fields are read by the browser directly from the manifest JSON before any stylesheet loads — there is no CSS engine or custom-property cascade available at manifest-parse time.]
app/og/kit.tsx:23: raw-hex: #0b0c10 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:24: raw-hex: #f5f4f0 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:25: raw-hex: #cfcfd6 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:26: raw-hex: #8b8f99 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:27: raw-hex: #f3ba25 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:28: raw-hex: #43c251 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:29: raw-hex: #f14d4c [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:30: raw-hex: #4ba3f7 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:31: raw-hex: #ffb900 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:32: raw-hex: #ff8904 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:33: raw-hex: #c27aff [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:34: raw-hex: #51a2ff [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:35: raw-hex: #05df72 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:36: raw-hex: #99a1af [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:37: raw-hex: #fff6cf [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:38: raw-hex: #efb428 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:39: raw-hex: #7a4d0c [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:40: raw-hex: #ffffff [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:41: raw-hex: #b9bcc8 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:42: raw-hex: #555866 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:43: raw-hex: #ffe2c4 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:44: raw-hex: #c9792f [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:45: raw-hex: #5a2f0c [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:46: raw-hex: #b4b4bd [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:47: raw-hex: #6a6a75 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
app/og/kit.tsx:48: raw-hex: #2c2c33 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.]
lib/constants.ts:28: raw-hex: #C79C6E [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/cards.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-kit-whole-file exception.]
lib/constants.ts:29: raw-hex: #F58CBA [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/cards.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-kit-whole-file exception.]
lib/constants.ts:30: raw-hex: #ABD473 [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/cards.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-kit-whole-file exception.]
lib/constants.ts:31: raw-hex: #FFF569 [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/cards.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-kit-whole-file exception.]
lib/constants.ts:32: raw-hex: #FFFFFF [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/cards.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-kit-whole-file exception.]
lib/constants.ts:33: raw-hex: #2F8DF0 [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/cards.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-kit-whole-file exception.]
lib/constants.ts:34: raw-hex: #69CCF0 [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/cards.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-kit-whole-file exception.]
lib/constants.ts:35: raw-hex: #9482C9 [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/cards.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-kit-whole-file exception.]
lib/constants.ts:36: raw-hex: #FF7D0A [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/cards.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-kit-whole-file exception.]
lib/constants.ts:37: raw-hex: #EA5F77 [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/cards.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-kit-whole-file exception.]
lib/constants.ts:38: raw-hex: #00FF96 [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/cards.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-kit-whole-file exception.]
lib/constants.ts:178: raw-hex: #60A5FA [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/cards.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-kit-whole-file exception.]
lib/constants.ts:179: raw-hex: #4ADE80 [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/cards.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-kit-whole-file exception.]
lib/constants.ts:180: raw-hex: #C084FC [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/cards.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-kit-whole-file exception.]
lib/constants.ts:181: raw-hex: #FBBF24 [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/cards.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-kit-whole-file exception.]
lib/constants.ts:185: raw-hex: #D4A843 [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/cards.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-kit-whole-file exception.]
lib/constants.ts:185: raw-hex: #F59E0B [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/cards.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-kit-whole-file exception.]

## Allowlist

- app/og/kit.tsx (whole file) — reason: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property. The file mirrors the dark theme's tokens, and app/og/kit.test.ts checks them against globals.css.
- lib/constants.ts declarations ending in _HEX (CLASS_COLORS_HEX, ROLE_COLORS_HEX) — reason: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/cards.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-kit-whole-file exception.
- app/manifest.ts (whole file) — reason: The Web App Manifest spec's background_color/theme_color fields are read by the browser directly from the manifest JSON before any stylesheet loads — there is no CSS engine or custom-property cascade available at manifest-parse time.

## @theme category inventory

- colour (required): present
- radius: present
- font: present
- spacing (required): present
- motion (required): present
- elevation (required): present

## Summary

- Total findings: 45
- Allowlisted: 45
- Non-allowlisted (gate-relevant): 0
- Palette-class findings: 0
- Raw-hex findings: 45
- Missing required @theme categories: none
