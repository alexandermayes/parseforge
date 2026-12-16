// D-10: neutralises every Discord mention token and @-ping-shaped string
// before it can reach a public GitHub issue. Discord mention tokens
// (`<@id>`, `<@!id>`, `<@&id>`, `<#id>`) become plain `@member`/`@role`/
// `#channel` text; `@everyone`, `@here`, and any literal `@word` that could
// be interpreted as a GitHub @-mention get a zero-width space inserted right
// after the `@` — visually identical in the rendered issue, but neither
// Discord nor GitHub treats the result as a mention.

const ZWSP = "\u200B";

const USER_MENTION_RE = /<@!?\d+>/g;
const ROLE_MENTION_RE = /<@&\d+>/g;
const CHANNEL_MENTION_RE = /<#\d+>/g;

// A literal @-something in plain text: @everyone, @here, or an @handle that
// GitHub would otherwise treat as an @-mention.
const AT_WORD_RE = /@([A-Za-z0-9][A-Za-z0-9-]*)/g;

// Member text also has to render inertly in a public issue: no remote images,
// no cross-references to other issues, and no headings that could forge one of
// the issue body's own sections.
const MARKDOWN_IMAGE_RE = /!\[[^\]]*\](?:\([^)]*\)|\[[^\]]*\])/g;
const HTML_IMAGE_RE = /<img\b[^>]*>/gi;
const IMAGE_PLACEHOLDER = "(image removed)";
const ISSUE_REF_RE = /(^|[^\w/&])#(\d+)/g;
const REPO_ISSUE_REF_RE = /([\w.-]+\/[\w.-]+)#(\d+)/g;
const GH_REF_RE = /\b(GH)-(\d+)/gi;
const HEADING_RE = /^( {0,3})(#{1,6}(?=\s|$))/gm;

// Placeholders can't collide with user text (control character + digits are
// never valid Discord message content on their own) and deliberately don't
// start with `@`, so the AT_WORD_RE pass below never touches them.
const MEMBER_PLACEHOLDER = "\u0000MEMBER\u0000";
const ROLE_PLACEHOLDER = "\u0000ROLE\u0000";
const CHANNEL_PLACEHOLDER = "\u0000CHANNEL\u0000";

/**
 * Rewrites Discord mention tokens to plain placeholder text and neutralises
 * every remaining `@word` (covers `@everyone`, `@here`, and any GitHub
 * @-mention-shaped handle) with a zero-width space. Also removes images and
 * neutralises issue references and heading lines. Safe to call on any
 * plain string headed for a public GitHub issue title or body.
 */
export function sanitizeForPublic(text: string): string {
  let result = text
    .replace(USER_MENTION_RE, MEMBER_PLACEHOLDER)
    .replace(ROLE_MENTION_RE, ROLE_PLACEHOLDER)
    .replace(CHANNEL_MENTION_RE, CHANNEL_PLACEHOLDER);

  result = result.replace(AT_WORD_RE, `@${ZWSP}$1`);

  result = result
    .split(MEMBER_PLACEHOLDER)
    .join("@member")
    .split(ROLE_PLACEHOLDER)
    .join("@role")
    .split(CHANNEL_PLACEHOLDER)
    .join("#channel");

  // Trimmed first: leading spaces could otherwise hide a heading from HEADING_RE.
  return result
    .trim()
    .replace(MARKDOWN_IMAGE_RE, IMAGE_PLACEHOLDER)
    .replace(HTML_IMAGE_RE, IMAGE_PLACEHOLDER)
    .replace(ISSUE_REF_RE, `$1#${ZWSP}$2`)
    .replace(REPO_ISSUE_REF_RE, `$1#${ZWSP}$2`)
    .replace(GH_REF_RE, `$1${ZWSP}-$2`)
    .replace(HEADING_RE, "$1\\$2");
}
