// User-agent classifier for the Discord announce trigger (D-11, WINDOWS #28).
//
// Next's own `userAgentFromString(ua).isBot` (next/server) only recognizes a
// short list of search/social crawlers — it misses AI crawlers (GPTBot,
// ClaudeBot, PerplexityBot), SEO tools (AhrefsBot, SemrushBot), headless
// browsers, command-line HTTP clients, and a missing/blank user agent
// entirely. The Discord announce trigger (`lib/report-meta.ts`) needs all of
// those treated as "not a person", so this module owns its own
// classification instead of trusting Next's list to be exhaustive.
//
// Pure and framework-free by design: no import from `next/*` here, so
// `lib/report-meta.test.ts` can keep mocking only `next/server`'s `after`
// and `connection` (and now `next/headers`'s `headers`) without this module
// pulling in anything else to mock.
//
// Labels are vendor-level, not per-crawler, and drawn from this fixed list
// so the `discord_announce_gate` log stays low-cardinality (observability.ts
// convention) — a new individual bot never needs a new label, and the raw
// user-agent string is never one of the values that can leave this module.
export const CRAWLER_LABELS = [
  "empty",
  "google",
  "bing",
  "duckduckgo",
  "yandex",
  "baidu",
  "yahoo",
  "apple",
  "ahrefs",
  "semrush",
  "openai",
  "anthropic",
  "perplexity",
  "facebook",
  "twitter",
  "slack",
  "discord",
  "linkedin",
  "social_other",
  "seo_other",
  "headless",
  "http_client",
  "generic",
] as const;

export type CrawlerLabel = (typeof CRAWLER_LABELS)[number];

export interface UaClassification {
  uaClass: "bot" | "human";
  bot?: CrawlerLabel;
}

// Attacker-controlled input (T-05-G22): cap the length before any regex runs
// so classification stays O(1) regardless of how long a spoofed UA string is.
const MAX_UA_LENGTH = 512;

// Named vendor rules, checked in this fixed order (first match wins). Every
// pattern is a plain alternation of literal vendor tokens — no nested
// quantifiers, so none can catastrophically backtrack on attacker input
// (T-05-G22). Next's own `isBot` token list (userAgentFromString) is a
// strict subset of what these rules recognize as `bot` — see
// crawler-ua.test.ts's "superset of Next's isBot" suite.
const VENDOR_RULES: ReadonlyArray<{ label: CrawlerLabel; pattern: RegExp }> = [
  {
    label: "google",
    pattern:
      /Googlebot|AdsBot-Google|Mediapartners-Google|Storebot-Google|Google-InspectionTool|Google-PageRenderer|googleweblight|GoogleOther/i,
  },
  { label: "bing", pattern: /bingbot|BingPreview/i },
  { label: "duckduckgo", pattern: /DuckDuckBot/i },
  { label: "yandex", pattern: /yandex/i },
  { label: "baidu", pattern: /Baiduspider/i },
  { label: "yahoo", pattern: /Slurp/i },
  { label: "apple", pattern: /Applebot/i },
  { label: "ahrefs", pattern: /AhrefsBot/i },
  { label: "semrush", pattern: /SemrushBot/i },
  { label: "openai", pattern: /GPTBot|OAI-SearchBot|ChatGPT-User/i },
  { label: "anthropic", pattern: /ClaudeBot|Claude-User|Claude-SearchBot/i },
  { label: "perplexity", pattern: /PerplexityBot|Perplexity-User/i },
  { label: "facebook", pattern: /facebookexternalhit|facebookcatalog|meta-externalagent/i },
  // Checked before "twitter": Telegram's real bot UA is literally
  // "TelegramBot (like TwitterBot)" (it mimics Twitterbot's own UA), so
  // TelegramBot must win the match before the Twitterbot rule ever runs.
  {
    label: "social_other",
    pattern:
      /WhatsApp|redditbot|TelegramBot|SkypeUriPreview|vkShare|tumblr|quora link preview|bitlybot/i,
  },
  { label: "twitter", pattern: /Twitterbot/i },
  { label: "slack", pattern: /Slackbot/i },
  { label: "discord", pattern: /Discordbot/i },
  { label: "linkedin", pattern: /LinkedInBot/i },
  {
    label: "seo_other",
    pattern: /MJ12bot|DotBot|PetalBot|Bytespider|CCBot|Amazonbot|SeznamBot|sogou|ia_archiver/i,
  },
];

const HEADLESS_PATTERN = /HeadlessChrome|PhantomJS|Chrome-Lighthouse/i;

// Command-line clients and HTTP libraries. Anchored to a product-token
// immediately followed by "/" and a version so an ordinary browser string
// that merely happens to contain one of these words (unlikely, but "Java"
// is a common enough token to guard) never matches.
const HTTP_CLIENT_PATTERN =
  /\b(?:curl|Wget|python-requests|python-urllib|aiohttp|Go-http-client|node-fetch|undici|axios|okhttp|Java|libwww-perl|Scrapy)\/v?\d/i;

// Generic fallback for a crawler this list doesn't name individually.
// Crawlers conventionally publish either a "+http(s)://" contact URL or a
// product token ending in bot/crawler/spider/scraper immediately followed by
// "/" and a version — browsers never do either. Requiring the "/version"
// suffix on the token form is what keeps a phone model like "CUBOT X50" (no
// slash-version right after "CUBOT") classified as human.
const GENERIC_CONTACT_URL_PATTERN = /\+https?:\/\//i;
const GENERIC_BOT_TOKEN_PATTERN = /[\w.-]*(?:bot|crawler|spider|scraper)\/v?\d/i;

// The ones that keep a copy of a page and decide from each visit whether to go
// on listing it. Link previews and AI crawlers are left out on purpose.
const SEARCH_ENGINES: ReadonlySet<CrawlerLabel | undefined> = new Set<CrawlerLabel>([
  "google",
  "bing",
  "duckduckgo",
  "yandex",
  "baidu",
  "yahoo",
  "apple",
]);

/** Whether a search engine's crawler is asking. */
export function isSearchEngine(ua: string | null | undefined): boolean {
  return SEARCH_ENGINES.has(classifyUserAgent(ua).bot);
}

/**
 * Classify a request's user-agent string for the Discord announce trigger.
 * Only a `human` result may schedule an announcement (D-11 (a)).
 */
export function classifyUserAgent(ua: string | null | undefined): UaClassification {
  const trimmed = (ua ?? "").slice(0, MAX_UA_LENGTH).trim();
  if (trimmed === "") {
    return { uaClass: "bot", bot: "empty" };
  }

  for (const rule of VENDOR_RULES) {
    if (rule.pattern.test(trimmed)) {
      return { uaClass: "bot", bot: rule.label };
    }
  }

  if (HEADLESS_PATTERN.test(trimmed)) {
    return { uaClass: "bot", bot: "headless" };
  }

  if (HTTP_CLIENT_PATTERN.test(trimmed)) {
    return { uaClass: "bot", bot: "http_client" };
  }

  if (GENERIC_CONTACT_URL_PATTERN.test(trimmed) || GENERIC_BOT_TOKEN_PATTERN.test(trimmed)) {
    return { uaClass: "bot", bot: "generic" };
  }

  return { uaClass: "human" };
}
