#!/usr/bin/env node
// scripts/build-bot-data.mjs
//
// Why this exists: bot/Dockerfile only COPYs bot/src into the Docker image
// (D-02 forbids the bot importing the root app's lib/ at all), but D-05's
// gateway-native role picker needs the EXACT role data that lives in
// lib/discord-roles.json. This script is the one bridge: it reads root-side
// sources and writes generated TypeScript modules into bot/src/generated/
// that the bot imports like any other local file — no cross-boundary import,
// no hand-copied data to drift out of sync.
//
// Run with --check (e.g. in the root npm test suite, see lib/bot-data.test.ts)
// to assert every generated file is still byte-identical to what its source
// would produce right now; it exits non-zero and names the stale file instead
// of silently letting the bot's copy drift from lib/discord-roles.json.
//
// Structured as a list of generators so a later plan (05.1-07's `/help` seed)
// can add a second entry here without touching this file's control flow.
//
// Usage:
//   node scripts/build-bot-data.mjs          # (re)generate every output
//   node scripts/build-bot-data.mjs --check  # verify only; exit 1 on drift

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, "..");

// ─── /help seed extraction (plan 05.1-07) ──────────────────────────────
// Dependency-free HTML/JSX -> plain-text extraction for the site's own
// guides, the game pages' FAQs, and the Discord setup copy. Pure functions of
// the source files on disk, like every generator here — no timestamps, no
// random ordering, so `--check` stays byte-for-byte comparable.

const HELP_SEED_MIN_CHARS = 200;
const HELP_SEED_MAX_CHARS = 8000;

const HTML_ENTITIES = {
  "&apos;": "'",
  "&quot;": '"',
  "&amp;": "&",
  "&rsquo;": "\u2019",
  "&lsquo;": "\u2018",
  "&ldquo;": "\u201c",
  "&rdquo;": "\u201d",
  "&mdash;": "\u2014",
  "&ndash;": "\u2013",
  "&larr;": "\u2190",
  "&rarr;": "\u2192",
  "&hellip;": "\u2026",
  "&nbsp;": " ",
};

function decodeHtmlEntities(text) {
  return text.replace(/&[a-z]+;/g, (m) => HTML_ENTITIES[m] ?? m);
}

/** First `field: "..."` string-literal value in a Next.js `metadata` object. */
function extractMetaField(source, field) {
  const re = new RegExp(`${field}:\\s*"([^"]*)"`);
  const m = source.match(re);
  return m ? m[1] : "";
}

/** The index just past the bracket that closes the one at `open`. */
function endOfBalanced(source, open) {
  const pairs = { "{": "}", "[": "]" };
  const close = pairs[source[open]];
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === source[open]) depth++;
    else if (source[i] === close && --depth === 0) return i + 1;
  }
  throw new Error("bot-data: unbalanced brackets in a guide page");
}

const COLUMN_NAMES = { logs: "Warcraft Logs", forge: "ParseForge" };

/** One list line for each object in a guide's data array: "Gems (TBC and later): No empty sockets; ...". */
function describeRows(arrayText) {
  const rows = [];
  for (let i = arrayText.indexOf("{"); i >= 0; ) {
    const end = endOfBalanced(arrayText, i);
    const row = arrayText
      .slice(i, end)
      .replace(/icon:\s*"[^"]*",?/g, "")
      .replace(
        /(logs|forge):\s*\{[^}]*text:\s*"([^"]*)"\s*\}/g,
        (_, column, text) => `"${COLUMN_NAMES[column]}: ${text}"`,
      );
    const note = row.match(/note:\s*"([^"]*)"/)?.[1];
    const [title, ...rest] = [...row.replace(/note:\s*"[^"]*",?/, "").matchAll(/"([^"]*)"/g)].map((m) => m[1]);
    rows.push(`<li>${title}${note ? ` (${note})` : ""}: ${rest.join("; ")}</li>`);
    i = arrayText.indexOf("{", end);
  }
  return rows.join("\n");
}

/**
 * A guide page's markup inside `<GuidePage>`, with its intro first, its section
 * titles as headings, and every `{NAME.map(...)}` written out from the array it
 * draws.
 */
function extractGuideHtml(source) {
  const start = source.indexOf("<GuidePage");
  const end = source.indexOf("</GuidePage>", start);
  if (start < 0 || end < 0) return "";
  const intro = source.slice(start).match(/intro="([^"]*)"/)?.[1] ?? "";
  let body = source
    .slice(source.indexOf("\n    >", start) + "\n    >".length, end)
    .replace(/<GuideSection title="([^"]*)"[^>]*>/g, "<h2>$1</h2>");
  for (let m; (m = body.match(/\{([A-Z_]+)\.map\(/)); ) {
    const declaration = source.search(new RegExp(`const ${m[1]}\\b`));
    const open = source.indexOf("= [", declaration) + 2;
    if (declaration < 0 || open < 2) throw new Error(`bot-data: no array called ${m[1]}`);
    const rows = describeRows(source.slice(open, endOfBalanced(source, open)));
    body = body.slice(0, m.index) + rows + body.slice(endOfBalanced(body, m.index));
  }
  return `<p>${intro}</p>\n${body}`;
}

/**
 * Re-flows one blank-line-separated block of extracted text: a prettified
 * JSX source wraps a single paragraph's inline elements (`<Link>`, `<code>`,
 * `<strong>`...) across several source lines, which would otherwise survive
 * as spurious single-newline breaks. Lines that open a markdown heading or
 * list marker stay on their own line; every other line in the block is
 * joined into one flowing line.
 */
const MARKER_RE = /^(-|##|###)(\s|$)/;

function reflowBlock(block) {
  const lines = block
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const out = [];
  let buffer = [];
  const flush = () => {
    if (buffer.length > 0) {
      out.push(buffer.join(" ").replace(/\s+/g, " ").trim());
      buffer = [];
    }
  };
  for (const line of lines) {
    // A marker line (`-`/`##`/`###`, possibly with its text already on the
    // same line) starts a NEW buffer — never gets appended to the previous
    // one — so each list item or heading becomes its own output line even
    // when the source wrapped its text onto a following line.
    if (MARKER_RE.test(line)) {
      flush();
    }
    buffer.push(line);
  }
  flush();
  return out.join("\n");
}

// A single rare control character marks a genuine block boundary (paragraph,
// heading, or blank line) captured from the ORIGINAL markup before any tag
// is stripped. Stripping a tag to a single space (e.g. an inline `<a>`/
// `<Link>` wrapping its own text on separate source lines) can otherwise
// recreate a "\n \n"-shaped run that looks exactly like a blank line, even
// though the source never had one — marking real boundaries first and
// splitting on the sentinel (not on `/\n\s*\n/`) avoids that false split.
const BLOCK_BREAK = "\u0002";

/**
 * Turns a guide page's JSX body into plain text: genuine blank lines are
 * marked as block breaks first (before any tag touches the whitespace),
 * `{" "}` spacers become a space, `<h2>`/`<h3>`/`<p>` become their own
 * block, `<li>` becomes `- ` lines, every other tag (and its attributes, so
 * no `className=` ever survives) is dropped, HTML entities are decoded, any
 * leftover `{...}` JSX expression is stripped, and each block's
 * source-wrapped inline elements are re-flowed into running prose
 * (`reflowBlock`).
 */
function htmlToPlainText(html) {
  let text = html;
  text = text.replace(/\n[ \t]*\n/g, BLOCK_BREAK);
  text = text.replace(/\{"\s*"\}/g, " ");
  text = text.replace(/<h2[^>]*>\s*/g, `${BLOCK_BREAK}## `).replace(/\s*<\/h2>/g, BLOCK_BREAK);
  text = text.replace(/<h3[^>]*>\s*/g, `${BLOCK_BREAK}### `).replace(/\s*<\/h3>/g, BLOCK_BREAK);
  text = text.replace(/<li[^>]*>\s*/g, "\n- ").replace(/\s*<\/li>/g, "\n");
  text = text.replace(/<p[^>]*>\s*/g, BLOCK_BREAK).replace(/\s*<\/p>/g, BLOCK_BREAK);
  text = text.replace(/<[^>]+>/g, " ");
  text = decodeHtmlEntities(text);
  text = text.replace(/\{[^{}]*\}/g, " ");
  const blocks = text
    .split(BLOCK_BREAK)
    .map(reflowBlock)
    .filter((block) => block.length > 0);
  return blocks.join("\n\n").trim();
}

function buildGuideArticle(dirName) {
  const pagePath = path.join(REPO_ROOT, "app", "guides", dirName, "page.tsx");
  const source = readFileSync(pagePath, "utf8");
  const title = extractMetaField(source, "title");
  const description = extractMetaField(source, "description");
  const content = htmlToPlainText(extractGuideHtml(source)).slice(0, HELP_SEED_MAX_CHARS);
  if (content.length < HELP_SEED_MIN_CHARS) {
    throw new Error(
      `bot-data: guide "${dirName}" extracted only ${content.length} characters (need >= ${HELP_SEED_MIN_CHARS})`,
    );
  }
  return {
    slug: `guide-${dirName}`,
    title,
    description,
    content,
    sourceUrl: `https://parseforge.gg/guides/${dirName}`,
  };
}

function unescapeJsString(raw) {
  return raw.replace(/\\(["'])/g, "$1").replace(/\\n/g, "\n").replace(/\\\\/g, "\\");
}

/** Reads the `q`/`a` string pairs out of a page's `const FAQ: FaqItem[] = [...]`. */
function extractFaqItems(source, page) {
  const declaration = "const FAQ: FaqItem[] = [";
  const start = source.indexOf(declaration);
  if (start < 0) throw new Error(`bot-data: ${page} has no \`${declaration}\` array`);
  const open = start + declaration.length - 1;
  let depth = 0;
  let end = -1;
  for (let i = open; i < source.length; i++) {
    if (source[i] === "[") depth++;
    else if (source[i] === "]") {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end < 0) throw new Error(`bot-data: could not find the end of ${page}'s FAQ array`);
  const body = source.slice(open + 1, end);
  // Prettier puts a string in single quotes when it contains double ones.
  const str = String.raw`(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)')`;
  const re = new RegExp(String.raw`\bq:\s*${str},\s*a:\s*${str}`, "g");
  const items = [];
  let m;
  while ((m = re.exec(body))) {
    items.push({ q: unescapeJsString(m[1] ?? m[2]), a: unescapeJsString(m[3] ?? m[4]) });
  }
  const written = body.match(/^\s*q:/gm)?.length ?? 0;
  if (items.length === 0 || items.length !== written) {
    throw new Error(`bot-data: read ${items.length} of the ${written} questions in ${page}'s FAQ array`);
  }
  return items;
}

const FAQ_PAGES = [
  {
    route: "tbc-audit",
    about:
      "TBC raid audit FAQ at https://parseforge.gg/tbc-audit, which checks gear, consumables, raid buffs and talent builds for the whole raid at once",
  },
  {
    route: "wow-forever",
    about:
      "WoW Forever FAQ at https://parseforge.gg/wow-forever, which covers analyzing WoW Forever raid and dungeon logs",
  },
];

function buildFaqArticles({ route, about }) {
  const page = `app/${route}/page.tsx`;
  const source = readFileSync(path.join(REPO_ROOT, "app", route, "page.tsx"), "utf8");
  return extractFaqItems(source, page).map((item, i) => {
    const content = `${item.q}\n\n${item.a}\n\nThis is one answer from ParseForge's ${about}.`.slice(
      0,
      HELP_SEED_MAX_CHARS,
    );
    if (content.length < HELP_SEED_MIN_CHARS) {
      throw new Error(
        `bot-data: ${route} FAQ item ${i + 1} extracted only ${content.length} characters (need >= ${HELP_SEED_MIN_CHARS})`,
      );
    }
    return {
      slug: `faq-${route}-${i + 1}`,
      title: item.q,
      description: "",
      content,
      sourceUrl: `https://parseforge.gg/${route}`,
    };
  });
}

/** The text between a `### Copy: ...` heading and the next `##`/`###` heading. */
function extractNamedSection(source, heading) {
  const idx = source.indexOf(heading);
  if (idx < 0) throw new Error(`bot-data: docs/DISCORD-SEED.md is missing heading "${heading}"`);
  const from = idx + heading.length;
  const nextH2 = source.indexOf("\n## ", from);
  const nextH3 = source.indexOf("\n### ", from);
  let end = source.length;
  if (nextH2 >= 0) end = Math.min(end, nextH2);
  if (nextH3 >= 0) end = Math.min(end, nextH3);
  return source.slice(from, end);
}

function extractFencedBlocks(section) {
  const re = /```\n([\s\S]*?)```/g;
  const blocks = [];
  let m;
  while ((m = re.exec(section))) {
    blocks.push(m[1].trim());
  }
  return blocks;
}

const DISCORD_SEED_SECTIONS = [
  { title: "Channel topics", heading: "### Copy: channel topics" },
  { title: "The #welcome message", heading: "### Copy: the #welcome message" },
  { title: "#feedback forum guidelines", heading: "### Copy: #feedback forum guidelines" },
  { title: "Role picker", heading: "### Copy: role picker" },
];

function buildDiscordServerArticle() {
  const seedPath = path.join(REPO_ROOT, "docs", "DISCORD-SEED.md");
  const source = readFileSync(seedPath, "utf8");
  const parts = DISCORD_SEED_SECTIONS.map(({ title, heading }) => {
    const blocks = extractFencedBlocks(extractNamedSection(source, heading));
    if (blocks.length === 0) {
      throw new Error(`bot-data: docs/DISCORD-SEED.md's "${heading}" section has no fenced code block`);
    }
    return `## ${title}\n${blocks.join("\n\n")}`;
  });
  const content = parts.join("\n\n").slice(0, HELP_SEED_MAX_CHARS);
  if (content.length < HELP_SEED_MIN_CHARS) {
    throw new Error(`bot-data: discord-server article extracted only ${content.length} characters`);
  }
  return {
    slug: "discord-server",
    title: "The ParseForge Discord",
    description:
      "Channel topics, the #welcome message, #feedback forum guidelines, and the #welcome role picker.",
    content,
    sourceUrl: "",
  };
}

function buildHelpSeedArticles() {
  const guidesDir = path.join(REPO_ROOT, "app", "guides");
  const guideDirs = readdirSync(guidesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  const articles = [
    ...guideDirs.map(buildGuideArticle),
    ...FAQ_PAGES.flatMap(buildFaqArticles),
    buildDiscordServerArticle(),
  ];
  articles.sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  return articles;
}

/**
 * Each generator reads its own root-side source(s) and returns the exact
 * file text that should live at `outPath` (relative to the repo root).
 * `build()` must be a pure function of the source file(s) on disk — no
 * timestamps, no random ordering — so `--check` can compare it byte-for-byte
 * against what's already written.
 */
const GENERATORS = [
  {
    name: "discord-roles",
    outPath: path.join("bot", "src", "generated", "discord-roles.ts"),
    build() {
      const raw = readFileSync(path.join(REPO_ROOT, "lib", "discord-roles.json"), "utf8");
      const roles = JSON.parse(raw);
      const json = JSON.stringify(roles, null, 2);
      return (
        "// GENERATED by scripts/build-bot-data.mjs from lib/discord-roles.json — do not edit;\n" +
        "// run `node scripts/build-bot-data.mjs` to regenerate after editing the source file.\n" +
        `export const DISCORD_ROLES = ${json} as const;\n`
      );
    },
  },
  {
    name: "help-seed",
    outPath: path.join("bot", "src", "generated", "help-seed.ts"),
    build() {
      const json = JSON.stringify(buildHelpSeedArticles(), null, 2);
      return (
        "// GENERATED by scripts/build-bot-data.mjs from app/guides/*/page.tsx,\n" +
        "// the game pages' FAQs and docs/DISCORD-SEED.md — do not edit; run\n" +
        "// `node scripts/build-bot-data.mjs` to regenerate after editing a source file.\n" +
        `export const HELP_SEED_ARTICLES = ${json} as const;\n`
      );
    },
  },
];

function generate() {
  for (const gen of GENERATORS) {
    const outAbs = path.join(REPO_ROOT, gen.outPath);
    mkdirSync(path.dirname(outAbs), { recursive: true });
    writeFileSync(outAbs, gen.build(), "utf8");
    console.log(`bot-data: wrote ${gen.outPath}`);
  }
}

function check() {
  let inSync = true;
  for (const gen of GENERATORS) {
    const outAbs = path.join(REPO_ROOT, gen.outPath);
    const expected = gen.build();
    const actual = existsSync(outAbs) ? readFileSync(outAbs, "utf8") : null;
    if (actual !== expected) {
      console.error(
        `bot-data: ${gen.outPath} is stale or missing — run \`node scripts/build-bot-data.mjs\``,
      );
      inSync = false;
    }
  }
  if (inSync) {
    console.log("bot-data: in sync");
  }
  return inSync;
}

const args = process.argv.slice(2);
if (args.includes("--check")) {
  process.exit(check() ? 0 : 1);
} else {
  generate();
}
