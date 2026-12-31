import { NextRequest, NextResponse } from "next/server";
import { hasSupporterRole, identify } from "@/lib/discord-oauth";
import { logEvent } from "@/lib/observability";
import { checkRateLimit } from "@/lib/rate-limit";
import { newSession, setSession } from "@/lib/session";
import { CALLBACK_PATH, returnPath, STATE_COOKIE } from "@/lib/sign-in";
import { supporterConfig } from "@/lib/supporter-config";

/** Where Discord sends someone back to, with a code or with `error` if they said no. */
export async function GET(request: NextRequest) {
  const config = supporterConfig();
  if (!config) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Each one makes us ask Discord three things.
  const limited = await checkRateLimit(request, "sign-in");
  if (limited) return limited;

  const { origin, searchParams } = request.nextUrl;
  const saved = request.cookies.get(STATE_COOKIE)?.value ?? "";
  const dot = saved.indexOf(".");
  const state = saved.slice(0, dot);

  const finish = (path: string, outcome: string) => {
    logEvent("sign_in", { outcome });
    const response = NextResponse.redirect(new URL(path, origin));
    response.cookies.set(STATE_COOKIE, "", { path: CALLBACK_PATH, maxAge: 0 });
    return response;
  };

  const code = searchParams.get("code");
  if (!code || dot <= 0 || searchParams.get("state") !== state) {
    const saidNo = searchParams.get("error") === "access_denied";
    return finish(saidNo ? "/support" : "/support?signin=failed", saidNo ? "declined" : "bad_state");
  }

  try {
    const user = await identify(config, origin + CALLBACK_PATH, code);
    const supporter = await hasSupporterRole(config, user.id);
    const response = finish(returnPath(saved.slice(dot + 1)), supporter ? "supporter" : "member");
    setSession(response, newSession(user, supporter));
    return response;
  } catch (error) {
    console.error(`[sign-in] ${(error as Error).message}`);
    return finish("/support?signin=failed", "error");
  }
}
