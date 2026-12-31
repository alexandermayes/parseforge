// The round trip to Discord: where someone was, and proof that the answer
// belongs to the browser that asked.

export const STATE_COOKIE = "pf_signin";
export const CALLBACK_PATH = "/api/auth/discord/callback";
const HOME = "/support";

/** A path on this site to go back to. Anything else, such as another site, becomes the support page. */
export function returnPath(next: string | null | undefined): string {
  if (!next?.startsWith("/")) return HOME;
  const base = "https://parseforge.invalid";
  const url = new URL(next, base);
  return url.origin === base ? url.pathname + url.search : HOME;
}
