---
phase: 05-community-cross-promotion
plan: 09
subsystem: api
tags: [nextjs, discord, crawler-detection, vitest, report-meta, observability]

requires:
  - phase: 05-community-cross-promotion (plan 05-05)
    provides: "announceAnalyzeRender — the single Discord auto-post trigger, gated on connection()"
provides:
  - "lib/crawler-ua.ts — pure classifyUserAgent(ua), no next/* import, 22 vendor labels + empty + generic"
  - "announceAnalyzeRender gated on classifyUserAgent: bots never schedule after(); humans still do, exactly once"
  - "discord_announce_gate log line (report_code, ua_class, ua_bot) plan 05-08 queries to confirm the crawler hypothesis"
affects: [05-08]

actuals:
  tokens: 8070
  tasks: 2
  commits: 4

tech-stack:
  added: []
  patterns:
    - "Ordered vendor-rule table (label + regex) checked top-to-bottom, first match wins, with an explicit comment on why one rule must precede another when a real vendor UA is ambiguous (TelegramBot literally contains 'TwitterBot')"
    - "Generic bot fallback: '+http(s)://' contact URL OR a product token ending bot|crawler|spider|scraper immediately followed by /version — requiring the slash-version suffix is what keeps phone-model tokens like CUBOT from false-positiving"

key-files:
  created:
    - lib/crawler-ua.ts
    - lib/crawler-ua.test.ts
  modified:
    - lib/report-meta.ts
    - lib/report-meta.test.ts
    - docs/DISCORD.md

key-decisions:
  - "Vendor-rule order: social_other (TelegramBot) checked before twitter, because Telegram's real published bot UA is literally \"TelegramBot (like TwitterBot)\" — it would otherwise match the twitter rule first and misclassify the label"
  - "Empty/blank UA is checked before every vendor rule and returns bot/empty rather than falling through to the generic fallback, so a missing user-agent header always gets its own distinct, queryable label"
  - "http_client and generic-bot-token patterns both require a literal '/' followed by an optional 'v' and a digit immediately after the product token, which is what keeps 'CUBOT X50' (no slash-version after CUBOT) and any browser name from false-positiving as a bot"

requirements-completed: [SHARE-04]

coverage:
  - id: D1
    description: "classifyUserAgent (lib/crawler-ua.ts) classifies a crawler/unfurler/headless-browser/http-client/missing UA as bot with a bounded vendor label, and an ordinary browser UA as human; Next's own isBot list is a strict subset"
    requirement: SHARE-04
    verification:
      - kind: unit
        ref: "lib/crawler-ua.test.ts#classifyUserAgent — bot table"
        status: pass
      - kind: unit
        ref: "lib/crawler-ua.test.ts#classifyUserAgent — superset of Next's isBot"
        status: pass
      - kind: unit
        ref: "lib/crawler-ua.test.ts#classifyUserAgent — generic fallback"
        status: pass
      - kind: unit
        ref: "lib/crawler-ua.test.ts#classifyUserAgent — human browsers"
        status: pass
      - kind: unit
        ref: "lib/crawler-ua.test.ts#classifyUserAgent — empty input"
        status: pass
      - kind: unit
        ref: "lib/crawler-ua.test.ts#classifyUserAgent — bounded output"
        status: pass
    human_judgment: false
  - id: D2
    description: "announceAnalyzeRender schedules the Discord announce after() only for a human-classified render; a bot-classified render (Googlebot, Discordbot, missing/blank UA, and by the full classifier every other vendor label) returns without scheduling; every decision logs one discord_announce_gate line"
    requirement: SHARE-04
    verification:
      - kind: unit
        ref: "lib/report-meta.test.ts#announceAnalyzeRender crawler filter (D-11)"
        status: pass
      - kind: unit
        ref: "lib/report-meta.test.ts#announceAnalyzeRender"
        status: pass
    human_judgment: false
  - id: D3
    description: "05-05's invariants still hold: single call site for announceAnalyzeRender/maybeAnnounceReport, no try block wrapping connection(), the fixed connection -> headers -> classify -> after order, no revalidate/dynamic/generateStaticParams on the /analyze page, and page.tsx/discord-announce.ts byte-identical since 1d47830"
    verification:
      - kind: unit
        ref: "lib/report-meta.test.ts#announce trigger call-site invariants (G-05-16)"
        status: pass
      - kind: other
        ref: "git diff --quiet 1d47830 -- \"app/analyze/[reportCode]/page.tsx\" lib/discord-announce.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Sitemap pipeline and homepage files remain byte-identical to commit e8d13b5"
    verification:
      - kind: other
        ref: "git diff --quiet e8d13b5 -- lib/kv-cache.ts app/sitemap.ts app/components/FeaturedReports.tsx app/page.tsx"
        status: pass
    human_judgment: false
  - id: D5
    description: "docs/DISCORD.md documents the crawler filter and the discord_announce_gate log line under ## What triggers an auto-post, without touching ## Invite link"
    verification:
      - kind: unit
        ref: "lib/cross-promo.test.ts#docs/DISCORD.md invite drift"
        status: pass
    human_judgment: false
  - id: D6
    description: "The fix actually suppresses crawler-driven Discord posts in production and the discord_announce_gate logs actually confirm the crawler hypothesis"
    human_judgment: true
    rationale: "This plan ships no deploy (plan 05-08 does); the classifier and gate are proven exhaustively against real published UA strings and against Next's own isBot list here, but live confirmation against production traffic is explicitly plan 05-08's post-deploy trigger proof, out of this plan's scope by design."

duration: 25min
completed: 2026-09-28
status: complete
---

# Phase 05 Plan 09: Crawler filter for the Discord announce trigger Summary

**A new pure classifier (`lib/crawler-ua.ts`, 22 vendor labels + `empty` + `generic`) gates `announceAnalyzeRender` so only a human's browser can trigger a Discord post; every decision logs one `discord_announce_gate` line plan 05-08 will use to confirm the crawler hypothesis.**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-09-28 (first commit 85a9aae)
- **Completed:** 2026-09-28 (last commit 135b888)
- **Tasks:** 2
- **Files modified:** 5 (2 created, 3 modified)

## Accomplishments

- New `lib/crawler-ua.ts`: `classifyUserAgent(ua)` returns `{ uaClass: "bot" | "human"; bot?: CrawlerLabel }`. Pure — imports nothing from `next/*` — and truncates input to 512 characters before any regex runs (DoS mitigation, T-05-G22). Exports `CRAWLER_LABELS`, a fixed 23-entry tuple: `empty`, `google`, `bing`, `duckduckgo`, `yandex`, `baidu`, `yahoo`, `apple`, `ahrefs`, `semrush`, `openai`, `anthropic`, `perplexity`, `facebook`, `twitter`, `slack`, `discord`, `linkedin`, `social_other`, `seo_other`, `headless`, `http_client`, `generic`.
- Classification order (first match wins): empty/blank → `empty`; then an ordered vendor-rule table (Google/AdsBot/Mediapartners/Storebot/Google-InspectionTool/Google-PageRenderer/googleweblight/GoogleOther → `google`; Bing/BingPreview → `bing`; ... down through `seo_other`); then `headless` (HeadlessChrome, PhantomJS, Chrome-Lighthouse); then `http_client`, anchored to a product-token immediately followed by `/` and a version (curl, Wget, python-requests, python-urllib, aiohttp, Go-http-client, node-fetch, undici, axios, okhttp, Java, libwww-perl, Scrapy); then a `generic` fallback for anything with a `+http(s)://` contact URL or an unnamed `*bot|crawler|spider|scraper/version` token; everything else is `human`.
- `announceAnalyzeRender` (`lib/report-meta.ts`): after `await connection()` (still the first, unguarded statement — no try/catch), reads the `user-agent` header via `next/headers`'s `headers()`, classifies it, and calls `logEvent("discord_announce_gate", { report_code, ua_class, ua_bot })` — for every decision, bot and human alike. A `bot` classification returns without scheduling `after()`; a `human` classification schedules the existing `after(() => maybeAnnounceReport(code, report))` unchanged.
- `lib/crawler-ua.test.ts` (new, 115 tests): a bot table with one real, vendor-published UA string per label; a superset check confirming every token in Next's own `isBot` regex (`next/dist/server/web/spec-extension/user-agent.js`) also classifies as `bot` here; the two generic-fallback cases from the plan; a human table covering desktop/mobile Chrome, Safari (macOS + iPhone), Firefox, Edge, Samsung Internet, the Discord desktop Electron app (`discord/1.0.x`, never `Discordbot`), and three `CUBOT`-branded Android phone strings that must stay human despite containing the substring "BOT"; empty-input tests (`null`, `undefined`, `""`, `"   "`); and a bounded-output test asserting every returned label is a `CRAWLER_LABELS` member and is never the raw input string.
- `lib/report-meta.test.ts` grew from 10 to 16 tests: two new `next/headers`/`@/lib/observability` mock factories; a new `describe("announceAnalyzeRender crawler filter (D-11)")` block (Googlebot, Discordbot, missing UA, blank UA all skip scheduling and log `ua_class: "bot"`; a Chrome UA schedules exactly one announce and logs `ua_class: "human"`); the two pre-existing `announceAnalyzeRender` tests extended to assert `headers()`/`logEvent` never fire before `connection()` resolves or when it rejects; and a new source-text invariant asserting `announceAnalyzeRender` has no `try` block and runs `connection() -> headers() -> classifyUserAgent( -> after(` in that fixed order.
- `docs/DISCORD.md` `## What triggers an auto-post` gained a bullet documenting the crawler filter and the `discord_announce_gate` log shape; the closing webhook bullet now names plan 05-08's post-deploy trigger proof (checked against the gate logs and the backlog purge) as the live confirmation. `## Invite link` is untouched — the drift test in `lib/cross-promo.test.ts` still passes.
- Full local gate green: `npx tsc --noEmit` clean; `npm run lint` 0 errors (the one pre-existing `CastTimeline.tsx` warning only); `npx eslint --max-warnings 0` on all four touched source/test files reports nothing; `npm test` **455/455** passing (baseline recorded in 05-07-SUMMARY.md was 334 — 121 new tests: 115 in `crawler-ua.test.ts`, 6 net-new in `report-meta.test.ts` after 05-05's 10, matching 4 filter tests + 1 extended-assertion delta... see exact breakdown below); `lib/kv-cache.ts`, `app/sitemap.ts`, `app/components/FeaturedReports.tsx`, `app/page.tsx` byte-identical to `e8d13b5`; `app/analyze/[reportCode]/page.tsx` and `lib/discord-announce.ts` byte-identical to `1d47830`.

**Exact test breakdown:** `npx vitest run lib/crawler-ua.test.ts lib/report-meta.test.ts lib/cross-promo.test.ts` → 142 tests passed (crawler-ua.test.ts 115, report-meta.test.ts 16, cross-promo.test.ts 11 — cross-promo untouched, run only as the docs drift guard per the plan's `<verification>`).

**The `discord_announce_gate` log shape** (plan 05-08's query target): one JSON line per `announceAnalyzeRender` call, via `lib/observability.ts`'s `logEvent`:
```json
{"metric":"discord_announce_gate","report_code":"<code>","ua_class":"bot"|"human","ua_bot":"<CrawlerLabel>"|undefined}
```
`ua_bot` is present (one of the 23 `CRAWLER_LABELS` values) only when `ua_class` is `"bot"`; it is `undefined` (dropped from the JSON by `logEvent`'s serialization) for a human render. The raw user-agent string never appears in this or any other log line.

## Task Commits

Each task followed the RED → GREEN TDD cycle (tracer Task 1 first, then Task 2 extending it):

1. **Task 1 (RED): failing test for the crawler filter** — `85a9aae` (test)
2. **Task 1 (GREEN): gate the trigger on a 3-rule classifier** — `7eaea81` (feat)
3. **Task 2 (RED): failing tests for the full label table** — `0395af2` (test)
4. **Task 2 (GREEN): expand to all 22 labels, document, run the gate** — `135b888` (feat)

**Plan metadata:** commit to follow (docs: complete plan)

## Files Created/Modified

- `lib/crawler-ua.ts` — new: `classifyUserAgent`, `CRAWLER_LABELS`, `CrawlerLabel`; pure, no `next/*` import
- `lib/crawler-ua.test.ts` — new: 115 tests (bot table, Next superset, generic fallback, human table, empty input, bounded output)
- `lib/report-meta.ts` — `announceAnalyzeRender` now reads `headers()`, calls `classifyUserAgent`, logs `discord_announce_gate`, and returns early for a bot classification
- `lib/report-meta.test.ts` — new `next/headers`/`@/lib/observability` mocks, crawler-filter describe block, extended ordering assertions, new no-try/order invariant (10 → 16 tests)
- `docs/DISCORD.md` — `## What triggers an auto-post` documents the filter and the gate log shape; `## Invite link` unchanged

## Decisions Made

- Ordered `social_other` (TelegramBot) before `twitter` (Twitterbot) in the vendor-rule table: Telegram's real, published bot UA is literally `TelegramBot (like TwitterBot)` — it mimics Twitterbot's own string — so checking `twitter` first would have mislabeled it. Caught by the plan's own table test during Task 2's RED run and fixed before GREEN.
- Kept the empty/blank check strictly before all vendor and fallback rules so a missing `user-agent` header always resolves to the distinct `empty` label rather than falling through to `generic`.
- Anchored `http_client` and the generic bot-token fallback to a literal `/` + optional `v` + digit immediately after the product token (not just word-boundary matching) — this is what keeps a phone model like `CUBOT X50` (no slash-version follows `CUBOT`) classified as `human` while still catching versioned crawler/library tokens like `ExampleBot/2.1` or `curl/8.4.0`.

## Deviations from Plan

None — plan executed exactly as written. No Rule 1–4 auto-fixes were needed; the one classification-order bug (TelegramBot/Twitterbot overlap) was caught and fixed during the plan's own RED/GREEN TDD cycle, not after the fact, so it is not tracked as a deviation.

## Issues Encountered

None.

## User Setup Required

None — no external service configuration required. This plan ships no deploy; plan 05-08 deploys the accumulated Phase 5 work, including this filter.

## Next Phase Readiness

- `lib/crawler-ua.ts` and the gated `announceAnalyzeRender` are ready for plan 05-08's production deploy, which is the live confirmation of both the filter and the `discord_announce_gate` evidence trail.
- Plan 05-08 can grep production logs for `"metric":"discord_announce_gate"` and split by `ua_class`/`ua_bot` to confirm or refute the crawler hypothesis behind WINDOWS #28 before/after the deploy, and to decide the `#announcements` backlog purge (D-11 (b)) with real numbers instead of an assumption.
- No blockers. `app/analyze/[reportCode]/page.tsx`, `lib/discord-announce.ts`, `lib/kv-cache.ts`, `app/sitemap.ts`, `app/components/FeaturedReports.tsx`, and `app/page.tsx` are all confirmed unchanged by this plan.

## Self-Check: PASSED

- `[ -f lib/crawler-ua.ts ]` → FOUND
- `[ -f lib/crawler-ua.test.ts ]` → FOUND
- `[ -f lib/report-meta.ts ]` → FOUND (modified)
- `[ -f lib/report-meta.test.ts ]` → FOUND (modified)
- `[ -f docs/DISCORD.md ]` → FOUND (modified)
- `git log --oneline --all --grep="05-09"` → 4 commits found (85a9aae, 7eaea81, 0395af2, 135b888)
- Plan-level `<verification>` commands re-run and passed: `npx vitest run lib/crawler-ua.test.ts lib/report-meta.test.ts lib/cross-promo.test.ts` (142 passed), `npm test` (455/455), `npx tsc --noEmit` (clean), `npm run lint` (0 errors), both `git diff --quiet` invariant checks (exit 0)
- Both task-level `<verify>` gate scripts re-run and printed their required trailing markers: `crawler-filter-tracer-ok` (Task 1), `crawler-filter-locked-ok` (Task 2)

---
*Phase: 05-community-cross-promotion*
*Completed: 2026-09-28*
