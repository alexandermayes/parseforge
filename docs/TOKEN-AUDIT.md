# token-audit report

This report is generated, never hand-written, by `scripts/token-audit.mjs` — it walks `app/`, `components/` and `lib/` for hardcoded Tailwind palette classes (`palette-class`) and six-digit hex colour literals (`raw-hex`), checks each against a reasoned allowlist (below), and inventories `app/globals.css`'s `@theme` categories. Regenerate it with `npm run token-audit -- --markdown docs/TOKEN-AUDIT.md` — never edit this file by hand, or it will silently drift from the codebase it describes.

## Findings

app/manifest.ts:11: raw-hex: #0c0c0f [ALLOWLISTED: The Web App Manifest spec's background_color/theme_color fields are read by the browser directly from the manifest JSON before any stylesheet loads — there is no CSS engine or custom-property cascade available at manifest-parse time.]
app/manifest.ts:12: raw-hex: #D4A843 [ALLOWLISTED: The Web App Manifest spec's background_color/theme_color fields are read by the browser directly from the manifest JSON before any stylesheet loads — there is no CSS engine or custom-property cascade available at manifest-parse time.]
app/og/route.tsx:18: raw-hex: #0c0c0f [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:19: raw-hex: #D4A843 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:20: raw-hex: #a1a1aa [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:21: raw-hex: #52525b [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:32: raw-hex: #fbbf24 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:33: raw-hex: #a78bfa [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:34: raw-hex: #60a5fa [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:35: raw-hex: #4ade80 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:36: raw-hex: #9ca3af [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:76: raw-hex: #D4A843 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:76: raw-hex: #F59E0B [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:76: raw-hex: #D4A843 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:87: raw-hex: #D4A843 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:87: raw-hex: #F59E0B [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:106: raw-hex: #FFFFFF [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:155: raw-hex: #4ade80 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:169: raw-hex: #f87171 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:195: raw-hex: #fafafa [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:263: raw-hex: #fafafa [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:281: raw-hex: #4ade80 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:296: raw-hex: #f87171 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:320: raw-hex: #fafafa [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:342: raw-hex: #FFFFFF [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/og/route.tsx:374: raw-hex: #fafafa [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.]
app/opengraph-image.tsx:19: raw-hex: #0c0c0f [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property — same reason as the og-route-whole-file exception.]
app/opengraph-image.tsx:31: raw-hex: #D4A843 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property — same reason as the og-route-whole-file exception.]
app/opengraph-image.tsx:31: raw-hex: #F59E0B [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property — same reason as the og-route-whole-file exception.]
app/opengraph-image.tsx:31: raw-hex: #D4A843 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property — same reason as the og-route-whole-file exception.]
app/opengraph-image.tsx:62: raw-hex: #D4A843 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property — same reason as the og-route-whole-file exception.]
app/opengraph-image.tsx:62: raw-hex: #F59E0B [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property — same reason as the og-route-whole-file exception.]
app/opengraph-image.tsx:75: raw-hex: #a1a1aa [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property — same reason as the og-route-whole-file exception.]
app/opengraph-image.tsx:100: raw-hex: #D4A843 [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property — same reason as the og-route-whole-file exception.]
app/opengraph-image.tsx:118: raw-hex: #52525b [ALLOWLISTED: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property — same reason as the og-route-whole-file exception.]
lib/constants.ts:27: raw-hex: #C79C6E [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/route.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-route-whole-file exception.]
lib/constants.ts:28: raw-hex: #F58CBA [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/route.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-route-whole-file exception.]
lib/constants.ts:29: raw-hex: #ABD473 [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/route.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-route-whole-file exception.]
lib/constants.ts:30: raw-hex: #FFF569 [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/route.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-route-whole-file exception.]
lib/constants.ts:31: raw-hex: #FFFFFF [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/route.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-route-whole-file exception.]
lib/constants.ts:32: raw-hex: #0070DE [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/route.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-route-whole-file exception.]
lib/constants.ts:33: raw-hex: #69CCF0 [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/route.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-route-whole-file exception.]
lib/constants.ts:34: raw-hex: #9482C9 [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/route.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-route-whole-file exception.]
lib/constants.ts:35: raw-hex: #FF7D0A [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/route.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-route-whole-file exception.]
lib/constants.ts:36: raw-hex: #C41E3A [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/route.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-route-whole-file exception.]
lib/constants.ts:37: raw-hex: #00FF96 [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/route.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-route-whole-file exception.]
lib/constants.ts:177: raw-hex: #60A5FA [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/route.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-route-whole-file exception.]
lib/constants.ts:178: raw-hex: #4ADE80 [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/route.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-route-whole-file exception.]
lib/constants.ts:179: raw-hex: #C084FC [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/route.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-route-whole-file exception.]
lib/constants.ts:180: raw-hex: #FBBF24 [ALLOWLISTED: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/route.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-route-whole-file exception.]

## Allowlist

- app/og/route.tsx (whole file) — reason: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property; this exception is already documented in the file.
- lib/constants.ts declarations ending in _HEX (CLASS_COLORS_HEX, ROLE_COLORS_HEX) — reason: Satori-only raw-hex mirrors of the token-backed maps, introduced so app/og/route.tsx (which cannot resolve custom properties) has a value to read — same reason as the og-route-whole-file exception.
- app/opengraph-image.tsx (whole file) — reason: Satori (next/og's ImageResponse) is a static image renderer with no CSS engine and cannot resolve a CSS custom property — same reason as the og-route-whole-file exception.
- app/manifest.ts (whole file) — reason: The Web App Manifest spec's background_color/theme_color fields are read by the browser directly from the manifest JSON before any stylesheet loads — there is no CSS engine or custom-property cascade available at manifest-parse time.

## @theme category inventory

- colour (required): present
- radius: present
- font: present
- spacing (required): present
- motion (required): present
- elevation (required): present

## Summary

- Total findings: 50
- Allowlisted: 50
- Non-allowlisted (gate-relevant): 0
- Palette-class findings: 0
- Raw-hex findings: 50
- Missing required @theme categories: none
