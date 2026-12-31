import { NextRequest, NextResponse } from "next/server";
import { hasSupporterRole } from "@/lib/discord-oauth";
import { checkRateLimit } from "@/lib/rate-limit";
import { clearSession, isSupporter, newSession, readSession, setSession, type Session } from "@/lib/session";
import { supporterConfig } from "@/lib/supporter-config";

export type Me = { signedIn: false } | { signedIn: true; name: string; supporter: boolean };

// Every visit asks this route, which asks Discord at most this often. "Check
// again" may ask much sooner.
const RECHECK_MS = 60 * 60 * 1000;
const RECHECK_NOW_MS = 5_000;

/** Says who is signed in, and leaves the browser's cookies saying the same. */
function answer(session: Session | null): NextResponse {
  const me: Me = session ? { signedIn: true, name: session.name, supporter: isSupporter(session) } : { signedIn: false };
  const response = NextResponse.json(me, { headers: { "Cache-Control": "private, no-store" } });
  if (session) setSession(response, session);
  else clearSession(response);
  return response;
}

/** Who is signed in. Asks Discord about the role again if that was a while ago, or with `?refresh=1`. */
export async function GET(request: NextRequest) {
  const limited = await checkRateLimit(request, "me");
  if (limited) return limited;

  const config = supporterConfig();
  const session = readSession(request.headers);
  if (!config || !session) return answer(null);

  const wait = request.nextUrl.searchParams.has("refresh") ? RECHECK_NOW_MS : RECHECK_MS;
  if (Date.now() - session.checkedAt < wait) return answer(session);

  try {
    return answer(newSession(session, await hasSupporterRole(config, session.id)));
  } catch (error) {
    // Discord is down. What it said last still counts until it runs out.
    console.error(`[me] ${(error as Error).message}`);
    return answer(session);
  }
}
