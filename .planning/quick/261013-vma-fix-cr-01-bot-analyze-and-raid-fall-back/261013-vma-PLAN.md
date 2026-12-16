---
phase: quick-261013-vma
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - bot/src/commands/pick-fight.ts
  - bot/src/commands/raid.ts
  - bot/src/commands/analyze.ts
  - bot/src/commands.test.ts
  - docs/DISCORD.md
autonomous: true
requirements:
  - CR-01

estimate:
  tokens: 32000
  raw_tokens: 32000
  tasks: 2
  confidence: low

must_haves:
  truths:
    - "A member who runs /raid or /analyze with a bare report link (no fight fragment) gets the report's LAST KILL scored, not the first pull."
    - "A member who runs /raid or /analyze with a `#fight=last` link gets the report's last kill scored, the same as a bare link."
    - "When the report has no kills, the bot scores the last pull (highest fight id) and the reply says there were no kills."
    - "Whenever the bot picked the fight itself, the reply carries ONE line naming the fight, its fight id, and why (last kill / no kills), including when the follow-up analysis call fails."
    - "When the link names a fight (`#fight=5`), behaviour is unchanged: no /api/report lookup, no pick note, same embed."
    - "The site is untouched: lib/url-parser.ts, bot/src/util/parse-url.ts, lib/ and app/ have no diff, so the site's `fight=last` handling and the 471 root tests are unaffected."
  artifacts:
    - path: bot/src/commands/pick-fight.ts
      provides: "pickDefaultFight(fights) -> { fight, reason: 'last_kill' | 'last_pull' } | null and describeFightPick(pick) -> one-line reply note"
    - path: bot/src/commands.test.ts
      provides: "Unit tests for the helper plus /raid and /analyze handler tests for bare, fight=last, no-kill, explicit-fight and error paths"
  key_links:
    - "bot/src/commands/raid.ts and bot/src/commands/analyze.ts -> pickDefaultFight/describeFightPick (the only fight-selection logic; no copy in either handler)"
    - "pick-fight.ts -> ReportFight.kill in bot/src/types.ts, which is fed by /api/report/[code] -> lib/report-meta.ts mapReportMeta (`kill: f.kill`)"
    - "describeFightPick -> sanitizeForPublic (bot/src/util/sanitize.ts) before the fight name lands in public message `content`"
    - "Resolved fightId -> buildRaidEmbed/buildAnalyzeEmbed, so the embed's parseforge.gg button opens the same fight the bot scored"
---

<objective>
Fix CR-01 from the Phase 05.1 code review (`.planning/phases/05.1-parseforge-discord-bot-lootlist-parity/05.1-REVIEW.md`): the Discord bot's `/analyze` and `/raid` commands silently score the first boss pull, wipes included, when the pasted Warcraft Logs URL has `#fight=last` or no fight fragment. That can post a confident percentile and improvement list for a wipe compared against top-ranked kills. The project's core value says a wrong recommendation is worse than none.

Approach: one shared bot-side helper resolves "no fight given" to the last kill (highest fight id with `kill === true`). It falls back to the last pull only when the report has no kills. Both handlers use the helper, and every reply that relied on the bot's choice carries a one-line note saying which fight was scored and why.

URL-parser decision: neither parser changes. `fight=last` and a bare link both reach the bot as `fightId: undefined`, and the requested behaviour is the same for both (score the last kill), so the bot can treat `undefined` as "pick for me" without new parser output. The two parsers stay byte-for-byte equivalent, so the "port any change to both" invariant holds. The site's `ReportUrlForm` and the root test that pins `fight=last` to `{ code, sourceId }` keep passing, and nothing needs porting into `lib/`. This also keeps D-02's boundary: the bot gains no new import from the site's `lib/`.

Purpose: stop the bot from presenting a wipe's numbers as the user's performance, and tell the user which fight they are looking at.
Output: `bot/src/commands/pick-fight.ts`, updated `raid.ts` / `analyze.ts`, new tests in `bot/src/commands.test.ts`, and one line in `docs/DISCORD.md` for the new log field.
</objective>

<execution_context>
@/Users/alexander.mayes/Code/personal/parseforge/.claude/gsd-core/workflows/execute-plan.md
@/Users/alexander.mayes/Code/personal/parseforge/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@CLAUDE.md
@.claude/CLAUDE.md
@.planning/phases/05.1-parseforge-discord-bot-lootlist-parity/05.1-REVIEW.md
@bot/src/commands/raid.ts
@bot/src/commands/analyze.ts
@bot/src/commands/dispatch.ts
@bot/src/commands.test.ts
@bot/src/types.ts
@bot/src/util/parse-url.ts
@bot/src/util/sanitize.ts
@bot/src/api.ts

<interfaces>
<!-- Contracts the executor needs. Extracted from the working tree at planning time (HEAD 81688f1). -->

bot/src/types.ts:
  export interface ReportFight { id: number; name: string; kill: boolean; difficulty: number; bossPercentage: number; duration: number; }
  export interface ReportMeta { title; owner; zone; fights: ReportFight[]; players: ReportPlayer[] }
  (fights are boss fights only: lib/report-meta.ts mapReportMeta keeps encounterID > 0 and maps kill: f.kill)

bot/src/util/parse-url.ts (byte-for-byte equivalent of lib/url-parser.ts; DO NOT EDIT):
  export interface ParsedWCLUrl { code: string; fightId?: number; sourceId?: number }
  export function parseWCLUrl(input: string): ParsedWCLUrl | null   // "fight=last" -> fightId undefined, sourceId kept

bot/src/api.ts:
  fetchReportMeta(code, callerId) -> GET  {API_URL}/api/report/{code}
  fetchRaidOverview(code, fightId, callerId) -> POST {API_URL}/api/raid-overview  body { reportCode, fightId }
  fetchAnalysis(code, fightId, sourceId, callerId) -> POST {API_URL}/api/analyze  body { reportCode, fightId, sourceId }
  describeApiError(err) -> safe postable string (ApiError.message, or the 429 copy)
  (app/api/analyze/route.ts returns 404 { error: "Player not found in fight" } when the source is not in that fight)

bot/src/util/sanitize.ts:
  export function sanitizeForPublic(text: string): string   // neutralises <@id>, <@&id>, <#id>, @everyone/@here/@word

bot/src/embeds/raid-embed.ts:    buildRaidEmbed(result, code, fightId) -> { embeds, components }   (no `content` key)
bot/src/embeds/analyze-embed.ts: buildAnalyzeEmbed(result, code, fightId, sourceId) -> { embeds, components }   (no `content` key)
bot/src/util/log.ts: logEvent(event, props: Record<string, string | number | boolean | null | undefined>)

Current fallback in BOTH handlers (raid.ts ~25-35, analyze.ts ~26-36): when parsed.fightId is undefined, fetch meta,
reply "No boss encounters found in this report." on an empty list (outcome "no_fights"), otherwise take the first array element's id.

bot tsconfig: target ES2022, module Node16 (relative imports need the `.js` suffix). Array.prototype.findLast / toSorted are ES2023 and unavailable.
Root tsconfig and root vitest both exclude bot/, so bot changes cannot affect the 471 root tests.
</interfaces>
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: Tracer, /raid with a bare link scores the last kill and says so (shared helper + /raid wiring)</name>
  <files>bot/src/commands/pick-fight.ts, bot/src/commands/raid.ts, bot/src/commands.test.ts</files>
  <read_first>bot/src/commands/raid.ts, bot/src/commands.test.ts (FakeKv, createFakeInteraction, FIXTURE_REPORT_META, the "/raid" describe block), bot/src/types.ts (ReportFight), bot/src/util/sanitize.ts</read_first>
  <behavior>
    Helper unit tests (new describe "pickDefaultFight / describeFightPick" in bot/src/commands.test.ts):
    - Empty fight list -> null.
    - Mixed fixture [id 1 kill, id 2 wipe, id 3 kill, id 4 wipe] -> fight id 3, reason "last_kill" (not id 1, the first pull; not id 4, the last pull).
    - No-kill fixture [id 6 wipe, id 7 wipe] -> fight id 7, reason "last_pull".
    - Out-of-order input [id 3 kill, id 1 kill, id 4 wipe] -> fight id 3 (highest kill id, not array position), and the input array is not mutated.
    - A fight whose `kill` is not strictly `true` is never treated as a kill.
    - describeFightPick for last_kill on "Gruul" id 3 equals exactly: *Scored the last kill: Gruul (fight 3). Add `#fight=N` to the link to score a different pull.*
    - describeFightPick for last_pull on "Gruul" id 7 equals exactly: *No kills in this report — scored the last pull: Gruul (fight 7). Add `#fight=N` to the link to score a different pull.*
    - Both notes contain no newline character.
    - A fight name containing "@everyone" does not produce the literal "@everyone" in the note.
    /raid handler tests (in the existing "handleChatInput — /raid" describe):
    - Bare code "ABC1234567" with the mixed meta: fetches /api/report/ABC1234567 then /api/raid-overview, the raid-overview body has fightId 3, and the editReply argument has `embeds` and a `content` that contains "Scored the last kill" and "(fight 3)".
    - No-kill meta: raid-overview body fightId 7; content contains "No kills in this report" and "(fight 7)".
    - Explicit "#fight=5" (existing test): one fetch only, and the editReply argument has NO `content` key.
    - Pick made and /api/raid-overview returns 500 with JSON { error: "Upstream exploded" }: editReply receives one string that starts with the last-kill note and also contains "Upstream exploded".
  </behavior>
  <action>
RED first. Add the helper unit tests and the /raid handler tests listed in <behavior> to bot/src/commands.test.ts. Import pickDefaultFight and describeFightPick from "./commands/pick-fight.js". Add two module-level fixtures next to FIXTURE_REPORT_META: a mixed-kill ReportMeta (fights id 1 "High King Maulgar" kill, id 2 "Gruul" wipe, id 3 "Gruul" kill, id 4 "Gruul" wipe) and a no-kill ReportMeta (fights id 6 and id 7, both "Gruul", both wipes). Rewrite the existing test titled "without a fight id, calls /api/report/{code} first ... and uses the first fight" so it uses the mixed fixture and asserts fight 3 plus the note. Keep its header assertions (bot key and caller id on both calls) and its call-order assertion. A small local helper that routes a vi.fn fetch by URL and records calls is fine if it cuts repetition. Run the bot suite and confirm the new tests fail.

GREEN. Create bot/src/commands/pick-fight.ts:
- Exports: type FightPickReason = "last_kill" | "last_pull"; interface FightPick { fight: ReportFight; reason: FightPickReason }; pickDefaultFight(fights: readonly ReportFight[]): FightPick | null; describeFightPick(pick: FightPick): string. Use explicit return types.
- Import ReportFight as a type from "../types.js" and sanitizeForPublic from "../util/sanitize.js". Use the `.js` suffix because the bot builds as Node16 ESM. Do not import anything from the site's lib/ (D-02 boundary; the bot is a separate package).
- pickDefaultFight returns null for an empty list. Otherwise it picks the fight with the highest id among fights whose kill is strictly true and returns reason "last_kill". If there are none, it picks the fight with the highest id overall and returns reason "last_pull". Select by highest id with a single pass or reduce, not by array position, and do not sort or mutate the input. WCL fight ids increase in chronological order, so highest id means latest. findLast and toSorted are ES2023 and not in the bot's ES2022 lib, so do not use them.
- describeFightPick returns exactly the two one-line strings given in <behavior>. Wrap the whole line in single asterisks to match the existing italic note style in analyze.ts. Run the fight name through sanitizeForPublic first, because the note goes into public message `content`, where an @everyone-shaped string could ping the server, unlike embed text.
- Add a JSDoc block on each export explaining the reason for this design. The shared parser deliberately turns `fight=last` into an undefined fightId, so a bare link and `fight=last` both reach here. WCL's own "last" can be a wipe, and scoring a wipe against top-ranked kill parses produces a wrong recommendation. The helper therefore prefers the last kill, falls back to the last pull only when there is no kill, and always discloses the choice. CR-01 in the 05.1 review is the reference.

Wire bot/src/commands/raid.ts:
- Declare a pickNote variable (string or undefined) and a fightPick value ("explicit", "last_kill" or "last_pull", defaulting to "explicit") before the try block, so the catch block can read them.
- In the fightId-undefined branch, keep the fetchReportMeta call. Replace the existing empty-list check and the first-element fallback with pickDefaultFight(meta.fights). A null result keeps the existing "No boss encounters found in this report." reply and the no_fights log, with the same text. Otherwise set fightId from the picked fight, pickNote from describeFightPick, and fightPick from the reason. Do not leave behind a comment that quotes the old first-element index expression.
- On success, call editReply with the embed object as-is when pickNote is undefined. Otherwise spread the embed object and add `content: pickNote`.
- In the catch block, when pickNote is set, reply with pickNote, a newline, then describeApiError(err). Otherwise keep the current reply.
- Add `fight_pick: fightPick` to the command_run logEvent calls for the ok and api_error outcomes. The value is one of three fixed strings and is never a user id, which keeps the flat, low-cardinality log rule.

Run the bot suite and confirm everything passes.
  </action>
  <verify>
    <automated>export PATH="$HOME/.local/node20/bin:$PATH" && cd /Users/alexander.mayes/Code/personal/parseforge/bot && npx tsc --noEmit && npx vitest run</automated>
  </verify>
  <acceptance_criteria>
    - bot tsc exits 0 and the full bot vitest run passes, with a test count above the previous 130.
    - `grep -v '^\s*//' /Users/alexander.mayes/Code/personal/parseforge/bot/src/commands/raid.ts | grep -c 'fights\[0\]'` prints 0.
    - `grep -c 'pickDefaultFight' /Users/alexander.mayes/Code/personal/parseforge/bot/src/commands/raid.ts` prints at least 1.
    - `grep -c 'sanitizeForPublic' /Users/alexander.mayes/Code/personal/parseforge/bot/src/commands/pick-fight.ts` prints at least 1.
  </acceptance_criteria>
  <done>A /raid with a bare link scores the report's last kill (or the last pull when there are no kills). The reply adds one italic line naming the fight and fight id, including on API failure. An explicit #fight=N link behaves exactly as before. The selection logic lives only in pick-fight.ts.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: /analyze uses the same helper (with source, without source, fight=last, no-kill, error path) and the log field is documented</name>
  <files>bot/src/commands/analyze.ts, bot/src/commands.test.ts, docs/DISCORD.md</files>
  <read_first>bot/src/commands/analyze.ts, bot/src/commands/pick-fight.ts (written in Task 1), the /analyze tracer describe in bot/src/commands.test.ts, docs/DISCORD.md around line 242 (the `command_run` logs only `command`/`outcome` sentence)</read_first>
  <behavior>
    /analyze handler tests (add a new describe, e.g. "handleChatInput — /analyze picks the fight when the link names none"):
    - "#fight=last&source=12" with the mixed meta: fetches /api/report/ABC1234567 then /api/analyze. The analyze body is { reportCode: "ABC1234567", fightId: 3, sourceId: 12 }. The editReply argument has `embeds` and a `content` containing "Scored the last kill" and "(fight 3)".
    - "#fight=last" with no source, mixed meta: fetches /api/report then /api/raid-overview with fightId 3. Content contains both "Scored the last kill" and the existing "No player source specified in URL" note, on separate lines.
    - Bare code "ABC1234567" with no source: same as the previous case (fightId 3, both notes).
    - No-kill meta with "#fight=last&source=12": analyze body fightId 7, and content contains "No kills in this report" and "(fight 7)".
    - Pick made and /api/analyze returns 404 with JSON { error: "Player not found in fight" }: editReply receives one string that contains "(fight 3)" and "Player not found in fight", so the user knows which fight was tried.
    - Existing explicit "#fight=5&source=12" tracer test: also assert that the editReply argument has NO `content` key.
    - Explicit "#fight=5" with no source: one fetch to /api/raid-overview only (no /api/report). The content is exactly the existing no-source note, with no pick note.
  </behavior>
  <action>
RED first. Add the /analyze tests from <behavior> to bot/src/commands.test.ts, reusing the mixed and no-kill fixtures and any fetch-routing helper from Task 1. Add the no-content assertion to the existing /analyze tracer test. Run the suite and confirm the new tests fail.

GREEN. Wire bot/src/commands/analyze.ts the same way Task 1 wired raid.ts, using pickDefaultFight and describeFightPick from "./pick-fight.js". Do not copy the selection logic.
- Declare pickNote and fightPick before the try block. In the fightId-undefined branch, replace the empty-list check and the first-element fallback with pickDefaultFight. A null result keeps the existing no_fights reply text and log. Do not leave a comment that quotes the old index expression.
- With a source: when pickNote is set, editReply with the analyze embed object spread and `content: pickNote`. Otherwise use the embed object as-is.
- Without a source (raid-overview fallback): keep the existing "No player source specified in URL ..." string byte-for-byte. When pickNote is set, content is pickNote, a newline, then that existing string. Otherwise content is the existing string alone.
- In the catch block, when pickNote is set, reply with pickNote, a newline, then describeApiError(err). Otherwise keep the current reply.
- Add `fight_pick: fightPick` to the ok and api_error command_run logEvent calls.

Do not refuse when a source is given without a fight, which the review offered as an alternative. That choice is deliberate. WCL source ids are report-wide actor ids, so the player identity carries over to the picked fight. /api/analyze already returns 404 "Player not found in fight" when that player was not in it, and the pick note now precedes that error. Record this choice in the SUMMARY.

Update docs/DISCORD.md at the sentence saying `command_run` logs only `command`/`outcome` (about line 242). State that `/analyze` and `/raid` also log `fight_pick`, one of `explicit`, `last_kill` or `last_pull`, which records whether the member named the fight or the bot chose it. Keep the point that no log line records a member id. Do not change any other part of the file.

Do not touch bot/src/util/parse-url.ts, lib/url-parser.ts, anything else in lib/ or app/, Railway config, secrets, or deploy settings. Shipping to Railway is a separate step the user confirms.
  </action>
  <verify>
    <automated>export PATH="$HOME/.local/node20/bin:$PATH" && cd /Users/alexander.mayes/Code/personal/parseforge/bot && npx tsc --noEmit && npx vitest run && cd .. && test -z "$(git diff --name-only 81688f1 -- lib app bot/src/util/parse-url.ts bot/railway.json bot/Dockerfile)"</automated>
  </verify>
  <acceptance_criteria>
    - bot tsc exits 0 and the full bot vitest run passes.
    - `grep -v '^\s*//' /Users/alexander.mayes/Code/personal/parseforge/bot/src/commands/analyze.ts | grep -c 'fights\[0\]'` prints 0.
    - `grep -c 'pickDefaultFight' /Users/alexander.mayes/Code/personal/parseforge/bot/src/commands/analyze.ts` prints at least 1.
    - `grep -c 'No player source specified in URL — showing raid overview instead.' /Users/alexander.mayes/Code/personal/parseforge/bot/src/commands/analyze.ts` prints 1 (existing copy kept).
    - `grep -c 'fight_pick' /Users/alexander.mayes/Code/personal/parseforge/docs/DISCORD.md` prints at least 1.
    - `git diff --name-only 81688f1 -- lib app bot/src/util/parse-url.ts bot/railway.json bot/Dockerfile` prints nothing.
  </acceptance_criteria>
  <done>/analyze resolves a bare or fight=last link to the last kill (last pull when there are no kills) on both the player-analysis and raid-overview paths, and discloses the pick in one line, including on failure. Explicit fight links are unchanged. The new log field is documented. Site code and both parsers are untouched.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Discord member -> bot | The pasted URL is untrusted input. It is parsed by the unchanged parseWCLUrl and only selects which fight the bot asks parseforge.gg about. |
| parseforge.gg /api/report -> bot -> public Discord message | Fight names come from WCL report data and now go into public message `content` as well as the embed. |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-q261013-01 | Tampering (integrity of output) | raid.ts / analyze.ts default-fight selection | high | mitigate | pickDefaultFight prefers the highest-id fight with kill strictly true and falls back to the last pull only when no kill exists. describeFightPick discloses the choice on success and error paths. Handler tests pin fight 3 (not 1 or 4) on the mixed fixture. |
| T-q261013-02 | Elevation of Privilege (mention abuse) | describeFightPick note in message `content` | medium | mitigate | The fight name passes through sanitizeForPublic before reaching `content`. A unit test asserts that an "@everyone" fight name does not appear literally in the note. |
| T-q261013-03 | Information Disclosure | command_run log line | low | mitigate | The new `fight_pick` field holds only the fixed values explicit, last_kill or last_pull. It carries no user id or free text, consistent with the flat log contract in docs/DISCORD.md. |
| T-q261013-04 | Denial of Service | extra upstream calls | low | accept | No new calls are added. The /api/report lookup already ran whenever the link named no fight, and explicit links still make one call (asserted in tests). |
</threat_model>

<verification>
- `export PATH="$HOME/.local/node20/bin:$PATH" && cd /Users/alexander.mayes/Code/personal/parseforge/bot && npx tsc --noEmit && npx vitest run`: all pass, with more than 130 tests.
- `git diff --name-only 81688f1 -- lib app bot/src/util/parse-url.ts bot/railway.json bot/Dockerfile` is empty. Root tsc and vitest exclude bot/, so with lib/ and app/ untouched the 471 root tests are unaffected and do not need a rerun. If an executor touches lib/ anyway, it must run root `npx tsc --noEmit && npx vitest run` and explain why in the SUMMARY.
- Neither handler contains the old first-element fallback (grep gates in both tasks).

Source coverage audit:
| Source | Item | Covered by |
|--------|------|------------|
| GOAL / REQ CR-01 | Last kill instead of the first pull for a bare link and for fight=last | Task 1 (/raid), Task 2 (/analyze) |
| CONTEXT | Fall back to the last pull only when there are no kills, and say so | pickDefaultFight + describeFightPick (Task 1), tests in both tasks |
| CONTEXT | One shared helper with its own unit tests, no duplication | bot/src/commands/pick-fight.ts + helper describe (Task 1) |
| CONTEXT | One-line reply copy naming the fight and why | describeFightPick exact strings + no-newline test (Task 1) |
| CONTEXT | Tests in bot/src/commands.test.ts | Tasks 1 and 2 |
| CONTEXT | url-parser: least invasive, keep site behaviour and 471 root tests | No parser change, enforced by a git-diff gate (Task 2) |
| CONTEXT | D-02: no new cross-import from the site lib/ | Task 1 action (pick-fight imports only bot-local modules) |
| CONTEXT | No Railway, secrets or deploy changes | Task 2 git-diff gate on bot/railway.json and bot/Dockerfile |
| PROJECT | Measurement ships with user-facing changes | fight_pick log field + docs/DISCORD.md (Task 2) |
| REVIEW (alternative) | Refuse when a source is given without a fight | Not adopted, with rationale in the Task 2 action (report-wide actor ids; the API 404s and the note now precedes the error) |
</verification>

<success_criteria>
- A bare link and a `#fight=last` link both score the report's last kill in /raid and /analyze. A report with no kills scores its last pull and says there are no kills.
- Every reply where the bot chose the fight includes exactly one italic line naming the fight and fight id, on success and on error.
- Explicit `#fight=N` links behave exactly as before, with no extra call and no note.
- Selection logic exists once, in bot/src/commands/pick-fight.ts, with unit tests.
- The bot's tsc and vitest are green. Site code, both URL parsers, and Railway/deploy config are untouched. Nothing is deployed.
</success_criteria>

<output>
Create `/Users/alexander.mayes/Code/personal/parseforge/.planning/quick/261013-vma-fix-cr-01-bot-analyze-and-raid-fall-back/261013-vma-SUMMARY.md` when done. Record the parser decision (no change), the not-adopted "refuse on source without fight" alternative and its rationale, the final bot test count, and a reminder that a Railway redeploy is still needed and must be confirmed by the user.
</output>
