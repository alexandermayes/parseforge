import { isAuthenticatedBotRequest } from "./rate-limit";
import { isSupporter, readSession } from "./session";
import { supporterTierOn } from "./supporter-config";

/** Sent by our Discord bot, beside its key, for a member who holds the supporter role. */
export const BOT_SUPPORTER_HEADER = "x-parseforge-supporter";

/** Whether a request comes from a supporter, on the site or through the Discord bot. */
export function isSupporterRequest(headers: Headers): boolean {
  if (!supporterTierOn()) return false;
  if (isAuthenticatedBotRequest(headers)) return headers.get(BOT_SUPPORTER_HEADER) === "1";
  const session = readSession(headers);
  return session !== null && isSupporter(session);
}
