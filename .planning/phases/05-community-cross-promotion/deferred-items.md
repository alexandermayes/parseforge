# Deferred Items — Phase 05

Out-of-scope discoveries logged during plan execution (not fixed, per the executor's scope
boundary — only issues directly caused by the current task's changes are auto-fixed).

## 05-02, Task 2

- **`npm run token-audit` reports 1 non-allowlisted raw-hex finding: `lib/discord-announce.ts:26`
  (`#D4A843` in a doc comment).** This is pre-existing from plan 05-01 (commit `7655a8c`), not
  introduced or touched by 05-02's changes (`app/components/Footer.tsx`, `app/layout.tsx`).
  Confirmed via `git stash` + re-run: the finding is present identically with 05-02's changes
  removed. `lib/discord-announce.ts` is not in 05-02's `files_modified` list, so per the executor's
  scope-boundary rule this was logged here rather than fixed. The fix (when someone picks this up)
  is a one-line addition to `scripts/token-audit.mjs`'s allowlist for this doc-comment hex literal,
  mirroring the existing `lib/constants.ts` `_HEX` allowlist entry's reasoning.

## 05-06, Task 1

- **Task 1's `decisions-recorded-ok` verify block's repo-wide webhook-URL grep
  (`git grep -I -E 'discord\.com/api/webhooks/[0-9]'`) matches `lib/discord-announce.test.ts:29`'s
  `WEBHOOK_URL` test fixture (`https://discord.com/api/webhooks/123456789/some-real-looking-token`),
  a fabricated value for unit tests, not a real credential.** Pre-existing from plan 05-01 (commit
  `fc99f62`), untouched by this plan's `files_modified` (`.planning/WINDOWS.md`,
  `.planning/phases/05-community-cross-promotion/05-CONTEXT.md`, `docs/DISCORD.md`,
  `docs/DISCORD-SEED.md`). Same over-broad-literal-grep defect class as WINDOWS #21/#24 — the gate
  text can't distinguish a real numeric-id webhook URL from a test double built the same shape.
  Confirmed no real webhook URL was written by this plan: `git diff` for every file this plan
  touched contains no `discord.com/api/webhooks/` string at all. The fix (when someone picks this
  up) is scoping the gate to `docs/` and `.planning/` (the only places a leaked credential would
  actually land) rather than the whole repo, or excluding `*.test.ts`.
