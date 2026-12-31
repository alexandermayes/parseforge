import { describe, it, expect } from "vitest";
import { userAgentFromString } from "next/server";
import { classifyUserAgent, CRAWLER_LABELS, isSearchEngine, type CrawlerLabel } from "./crawler-ua";

// Real, published user-agent strings per vendor, one row per label this
// classifier can return. Table drives both the per-vendor assertions and the
// "every label is tested" and "bounded output" checks below.
const BOT_TABLE: Array<{ label: CrawlerLabel; uas: string[] }> = [
  {
    label: "google",
    uas: [
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.6045.66 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "AdsBot-Google (+http://www.google.com/adsbot.html)",
      "Mediapartners-Google",
      "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Mobile Safari/537.36 (compatible; Storebot-Google/1.0; +http://support.google.com/webmasters/bin/answer.py?hl=en&answer=349934)",
      "Mozilla/5.0 (compatible; Google-InspectionTool/1.0)",
      "Mozilla/5.0 (compatible; GoogleOther)",
    ],
  },
  {
    label: "bing",
    uas: [
      "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
      "Mozilla/5.0 (compatible; adidxbot/2.0; +http://www.bing.com/bingbot.htm) BingPreview/1.0b",
    ],
  },
  {
    label: "duckduckgo",
    uas: ["DuckDuckBot/1.1; (+http://duckduckgo.com/duckduckbot.html)"],
  },
  {
    label: "yandex",
    uas: ["Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)"],
  },
  {
    label: "baidu",
    uas: ["Mozilla/5.0 (compatible; Baiduspider/2.0; +http://www.baidu.com/search/spider.html)"],
  },
  {
    label: "yahoo",
    uas: ["Mozilla/5.0 (compatible; Yahoo! Slurp; http://help.yahoo.com/help/us/ysearch/slurp)"],
  },
  {
    label: "apple",
    uas: [
      "Mozilla/5.0 (Device; OS_version) AppleWebKit/601.1.46 (KHTML, like Gecko) Version/9.0 Mobile/13B143 Safari/601.1 (Applebot/0.1; +http://www.apple.com/go/applebot)",
    ],
  },
  {
    label: "ahrefs",
    uas: ["Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)"],
  },
  {
    label: "semrush",
    uas: ["Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)"],
  },
  {
    label: "openai",
    uas: [
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; (+https://openai.com/gptbot)",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot",
      "Mozilla/5.0 (compatible; ChatGPT-User/1.0; +https://openai.com/bot)",
    ],
  },
  {
    label: "anthropic",
    uas: [
      "Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)",
      "Mozilla/5.0 (compatible; Claude-User/1.0; +https://www.anthropic.com/claude-user)",
      "Mozilla/5.0 (compatible; Claude-SearchBot/1.0; +https://www.anthropic.com/claude-searchbot)",
    ],
  },
  {
    label: "perplexity",
    uas: [
      "Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)",
      "Mozilla/5.0 (compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)",
    ],
  },
  {
    label: "facebook",
    uas: [
      "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
      "facebookcatalog/1.0",
      "meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)",
    ],
  },
  {
    label: "twitter",
    uas: ["Twitterbot/1.0"],
  },
  {
    label: "slack",
    uas: ["Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)"],
  },
  {
    label: "discord",
    uas: ["Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)"],
  },
  {
    label: "linkedin",
    uas: ["LinkedInBot/1.0 (compatible; Mozilla/5.0; +http://www.linkedin.com)"],
  },
  {
    label: "social_other",
    uas: [
      "WhatsApp/2.23.20.0",
      "Mozilla/5.0 (compatible; redditbot/1.0; +http://www.reddit.com/feedback)",
      "TelegramBot (like TwitterBot)",
      "Mozilla/5.0 (compatible; SkypeUriPreview; Preview) SkypeUriPreview",
      "Mozilla/5.0 (compatible; vkShare; +http://vk.com/dev/Site)",
      "Tumblr/14.4 (like a browser)",
      "Mozilla/5.0 (compatible; Quora Link Preview/1.0; http://www.quora.com)",
      "Mozilla/5.0 (compatible; bitlybot/3.0; +http://bit.ly)",
    ],
  },
  {
    label: "seo_other",
    uas: [
      "Mozilla/5.0 (compatible; MJ12bot/v1.4.8; http://mj12bot.com/)",
      "Mozilla/5.0 (compatible; DotBot/1.1; http://www.opensiteexplorer.org/dotbot, help@moz.com)",
      "Mozilla/5.0 (compatible; PetalBot; +https://webmaster.petalsearch.com/site/petalbot)",
      "Mozilla/5.0 (compatible; Bytespider; +http://www.bytedance.com/en/spider)",
      "CCBot/2.0 (https://commoncrawl.org/faq/)",
      "Mozilla/5.0 (compatible; Amazonbot/0.1; +https://developer.amazon.com/support/amazonbot)",
      "Mozilla/5.0 (compatible; SeznamBot/3.2; +http://napoveda.seznam.cz/en/seznambot-intro/)",
      "Sogou web spider/4.0(+http://www.sogou.com/docs/help/webmasters.htm#07)",
      "ia_archiver (+http://www.alexa.com/site/help/webmasters; crawler@alexa.com)",
    ],
  },
  {
    label: "headless",
    uas: [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0.0.0 Safari/537.36",
      "Mozilla/5.0 (Unknown; Linux x86_64) AppleWebKit/534.34 (KHTML, like Gecko) PhantomJS/1.9.8 Safari/534.34",
      "Mozilla/5.0 (Linux; Android 7.0; Moto G (4)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4469.0 Mobile Safari/537.36 Chrome-Lighthouse",
    ],
  },
  {
    label: "http_client",
    uas: [
      "curl/8.4.0",
      "Wget/1.21.3",
      "python-requests/2.31.0",
      "Python-urllib/3.11",
      "Python/3.11 aiohttp/3.9.1",
      "Go-http-client/1.1",
      "node-fetch/3.3.2",
      "undici/6.2.1",
      "axios/1.6.7",
      "okhttp/4.12.0",
      "Java/17.0.2",
      "libwww-perl/6.72",
      "Scrapy/2.11 (+https://scrapy.org)",
    ],
  },
  {
    label: "generic",
    uas: [
      "Mozilla/5.0 (compatible; Barkrowler/0.9; +https://babbar.tech/crawler)",
      "ExampleBot/2.1",
    ],
  },
];

const HUMAN_TABLE: string[] = [
  // Desktop Chrome, Windows and macOS
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
  // Safari, macOS and iPhone
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
  // Chrome on Android
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36",
  // Firefox
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0",
  // Edge
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36 Edg/128.0.0.0",
  // Samsung Internet
  "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/24.0 Chrome/115.0.0.0 Mobile Safari/537.36",
  // Discord desktop app (Electron) — contains "discord/1.0.x", never "Discordbot"
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) discord/1.0.9151 Chrome/128.0.6613.36 Electron/31.2.1 Safari/537.36",
  // CUBOT-branded Android phones — must not trip the generic "*bot/version" fallback
  "Mozilla/5.0 (Linux; Android 11; CUBOT X50) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.114 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 10; CUBOT_X30) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/89.0.4389.72 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 9; J9 CUBOT) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/78.0.3904.96 Mobile Safari/537.36",
];

describe("classifyUserAgent — bot table", () => {
  for (const { label, uas } of BOT_TABLE) {
    for (const ua of uas) {
      it(`classifies "${ua}" as bot/${label}`, () => {
        expect(classifyUserAgent(ua)).toEqual({ uaClass: "bot", bot: label });
      });
    }
  }

  it("covers every label in CRAWLER_LABELS at least once (except empty, tested separately)", () => {
    const covered = new Set(BOT_TABLE.map((row) => row.label));
    for (const label of CRAWLER_LABELS) {
      if (label === "empty") continue;
      expect(covered.has(label)).toBe(true);
    }
  });
});

describe("classifyUserAgent — superset of Next's isBot", () => {
  // Next's own next/server isBot list (node_modules/next/dist/server/web/spec-extension/user-agent.js).
  // Every token here must classify as `bot` under this classifier too — our
  // filter can add crawlers Next misses, but must never be less strict.
  const NEXT_BOT_SAMPLES = [
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mediapartners-Google",
    "AdsBot-Google (+http://www.google.com/adsbot.html)",
    "Mozilla/5.0 (compatible; googleweblight)",
    "Mozilla/5.0 (compatible; Storebot-Google/1.0)",
    "Mozilla/5.0 (compatible; Google-PageRenderer)",
    "Mozilla/5.0 (compatible; Google-InspectionTool/1.0)",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "Mozilla/5.0 (compatible; adidxbot/2.0) BingPreview/1.0b",
    "Mozilla/5.0 (compatible; Yahoo! Slurp; http://help.yahoo.com/help/us/ysearch/slurp)",
    "DuckDuckBot/1.1; (+http://duckduckgo.com/duckduckbot.html)",
    "Mozilla/5.0 (compatible; Baiduspider/2.0)",
    "Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)",
    "Sogou web spider/4.0",
    "Mozilla/5.0 (compatible; LinkedInBot/1.0; +http://www.linkedin.com)",
    "Mozilla/5.0 (compatible; bitlybot/3.0)",
    "Tumblr/14.4",
    "Mozilla/5.0 (compatible; vkShare)",
    "Mozilla/5.0 (compatible; Quora Link Preview/1.0)",
    "facebookexternalhit/1.1",
    "facebookcatalog/1.0",
    "Twitterbot/1.0",
    "Mozilla/5.0 (compatible; Applebot/0.1; +http://www.apple.com/go/applebot)",
    "Mozilla/5.0 (compatible; redditbot/1.0)",
    "Slackbot 1.0 (+https://api.slack.com/robots)",
    "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
    "WhatsApp/2.23.20.0",
    "Mozilla/5.0 (compatible; SkypeUriPreview)",
    "ia_archiver (+http://www.alexa.com/site/help/webmasters)",
  ];

  for (const ua of NEXT_BOT_SAMPLES) {
    it(`agrees with Next's isBot for "${ua}"`, () => {
      expect(userAgentFromString(ua).isBot).toBe(true);
      expect(classifyUserAgent(ua).uaClass).toBe("bot");
    });
  }
});

describe("classifyUserAgent — generic fallback", () => {
  it("classifies an unknown crawler with a contact URL as bot/generic", () => {
    expect(
      classifyUserAgent("Mozilla/5.0 (compatible; Barkrowler/0.9; +https://babbar.tech/crawler)"),
    ).toEqual({ uaClass: "bot", bot: "generic" });
  });

  it("classifies an unknown *Bot/version crawler as bot/generic", () => {
    expect(classifyUserAgent("ExampleBot/2.1")).toEqual({ uaClass: "bot", bot: "generic" });
  });
});

describe("classifyUserAgent — human browsers", () => {
  for (const ua of HUMAN_TABLE) {
    it(`classifies "${ua}" as human`, () => {
      expect(classifyUserAgent(ua)).toEqual({ uaClass: "human" });
      expect(userAgentFromString(ua).isBot).toBe(false);
    });
  }
});

describe("isSearchEngine", () => {
  it("is true for crawlers that keep a page in search results", () => {
    expect(isSearchEngine("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe(true);
    expect(isSearchEngine("Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)")).toBe(true);
  });

  it("is false for people, link previews and a missing user agent", () => {
    expect(isSearchEngine("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/128.0.0.0 Safari/537.36")).toBe(false);
    expect(isSearchEngine("Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)")).toBe(false);
    expect(isSearchEngine(null)).toBe(false);
  });
});

describe("classifyUserAgent — empty input", () => {
  it.each([null, undefined, "", "   "])("classifies %j as bot/empty", (ua) => {
    expect(classifyUserAgent(ua)).toEqual({ uaClass: "bot", bot: "empty" });
  });
});

describe("classifyUserAgent — bounded output", () => {
  it("never returns a label outside CRAWLER_LABELS, and never returns the input string as the label", () => {
    const allUas = [
      ...BOT_TABLE.flatMap((row) => row.uas),
      ...HUMAN_TABLE,
      null,
      undefined,
      "",
      "   ",
    ];
    for (const ua of allUas) {
      const result = classifyUserAgent(ua);
      if (result.bot !== undefined) {
        expect(CRAWLER_LABELS).toContain(result.bot);
        expect(result.bot).not.toBe(ua);
      }
    }
  });
});
