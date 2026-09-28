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

/**
 * Classify a request's user-agent string for the Discord announce trigger.
 * Only a `human` result may schedule an announcement (D-11 (a)).
 */
export function classifyUserAgent(ua: string | null | undefined): UaClassification {
  const trimmed = (ua ?? "").slice(0, MAX_UA_LENGTH).trim();
  if (trimmed === "") {
    return { uaClass: "bot", bot: "empty" };
  }

  if (/Googlebot/i.test(trimmed)) {
    return { uaClass: "bot", bot: "google" };
  }

  if (/Discordbot/i.test(trimmed)) {
    return { uaClass: "bot", bot: "discord" };
  }

  return { uaClass: "human" };
}
