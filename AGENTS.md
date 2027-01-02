<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Discord feedback issues

An issue labelled `discord-source` is a member's post in the ParseForge Discord. The bot updates that thread when the issue closes, and only then, so an issue left open after its fix merged means the member was never told.

- Before starting work someone asked for on Discord, find its issue: `gh issue list --label discord-source --state all`.
- A pull request that answers one says `Fixes #N` in its body, one line for each issue. Merging closes the issue, and the bot posts in the thread and retitles it within ten minutes.
- Use `Refs #N` when the merge doesn't finish it: the pull request is one part of several, or what it adds stays off until something else is set up.
- When closing one by hand, comment first with where the change is and which pull request it was. The bot quotes that comment in the thread.

`docs/DISCORD.md`, "Closing the loop", has the rest.
