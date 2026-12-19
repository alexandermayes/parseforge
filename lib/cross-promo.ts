/**
 * The single source of truth for every cross-promo URL, UTM value, and
 * invite code this phase writes down (COMM-01/COMM-02). No cross-promo href
 * should ever be hand-typed anywhere else in this repo — `Footer` and
 * `DiscordCta` hold no href, UTM string, or invite code of their own. Pure
 * module: no browser globals, no runtime imports, loadable by the
 * node-environment Vitest runner with no setup file.
 */

/** The two cross-promo destinations. Also the exact value space of the
 * `destination` property on the `cross_promo_click` PostHog event, so the
 * union and the analytics dimension cannot drift. */
export type CrossPromoDestination = "discord" | "lootlistplus";

/**
 * Where on the site a cross-promo link sits. Also the `utm_medium` of the
 * link and the `placement` property of its `cross_promo_click` event, so the
 * URL and the analytics dimension cannot drift.
 */
export const CROSS_PROMO_PLACEMENTS = ["nav", "home", "report", "error", "footer"] as const;
export type CrossPromoPlacement = (typeof CROSS_PROMO_PLACEMENTS)[number];

export interface CrossPromoLink {
  destination: CrossPromoDestination;
  href: string;
  label: string;
  rel: string;
}

/**
 * The permanent ParseForge Discord invite, copied verbatim from
 * docs/DISCORD.md. Created in plan 05-07 from `#welcome` (G-05-16), set to
 * never expire with unlimited uses. Supersedes the plan 05-01 `#feedback`
 * invite, which is left valid but no longer linked here. docs/DISCORD.md
 * records both invites, and lib/cross-promo.test.ts fails if the two files
 * disagree. This is the only place this string appears in source.
 */
export const PARSEFORGE_DISCORD_INVITE_URL = "https://discord.gg/AFCqMAUezq";

export const LOOTLISTPLUS_BASE_URL = "https://www.lootlistplus.com/";

export const CROSS_PROMO_UTM_CAMPAIGN = "cross_promo";

/**
 * Pure UTM-parameter builder shared by both cross-promo directions. Parses
 * `base` with the `URL` constructor and sets the three UTM parameters via
 * `searchParams.set` so an existing query string is preserved rather than
 * clobbered and a doubled `?` is impossible. The medium is the placement the
 * link sits in. Parameters are set in the order source, medium, campaign so
 * the output is stable and a test can assert the exact string.
 */
export function buildCrossPromoUrl(
  base: string,
  utmSource: string,
  placement: CrossPromoPlacement,
): string {
  const url = new URL(base);
  url.searchParams.set("utm_source", utmSource);
  url.searchParams.set("utm_medium", placement);
  url.searchParams.set("utm_campaign", CROSS_PROMO_UTM_CAMPAIGN);
  return url.toString();
}

/**
 * The Discord invite as linked from one placement. Discord ignores the UTM
 * parameters and opens the same invite; they are there so a link copied from
 * the page still says where on the site it came from.
 */
export function buildDiscordInviteUrl(placement: CrossPromoPlacement): string {
  return buildCrossPromoUrl(PARSEFORGE_DISCORD_INVITE_URL, "parseforge", placement);
}

/**
 * `rel` for every Discord link. `noopener noreferrer` closes the
 * reverse-tabnabbing hole any `target="_blank"` link opens; `nofollow` keeps
 * a sitewide external link from passing ranking signal to a destination that
 * is not content.
 */
export const DISCORD_INVITE_REL = "noopener noreferrer nofollow";

/** ParseForge's footer link to LootList+, carrying utm_source=parseforge. */
export const LOOTLISTPLUS_CROSS_PROMO_URL = buildCrossPromoUrl(
  LOOTLISTPLUS_BASE_URL,
  "parseforge",
  "footer",
);

/**
 * The exact, tested inbound URL LootList+'s footer must point at
 * (utm_source=lootlistplus). Not used by any ParseForge code path — it
 * exists so plan 05-03 has one exact string to paste into the sister
 * repo's footer, and so a drift between the two sides is a failing test
 * here rather than a silent attribution gap.
 */
export const PARSEFORGE_INBOUND_URL_FOR_LOOTLISTPLUS = buildCrossPromoUrl(
  "https://parseforge.gg/",
  "lootlistplus",
  "footer",
);

/**
 * The two footer links, Discord first. Labels come from 05-UI-SPEC.md's
 * copywriting contract verbatim (the LootList+ label uses a real em dash,
 * not a hyphen). Both `rel` values close the reverse-tabnabbing hole any
 * `target="_blank"` link opens; the LootList+ link is deliberately left
 * followed as one intentional sitewide link to a first-party sibling
 * product. The Discord entry is drawn by `DiscordCta`, which builds the same
 * href from its placement.
 */
export const CROSS_PROMO_LINKS: readonly CrossPromoLink[] = [
  {
    destination: "discord",
    href: buildDiscordInviteUrl("footer"),
    label: "Join the Discord",
    rel: DISCORD_INVITE_REL,
  },
  {
    destination: "lootlistplus",
    href: LOOTLISTPLUS_CROSS_PROMO_URL,
    label: "Also by us — LootList+",
    rel: "noopener noreferrer",
  },
] as const;
