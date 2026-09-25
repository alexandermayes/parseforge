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
