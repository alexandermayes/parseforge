import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { authorizeUrl } from "@/lib/discord-oauth";
import { CALLBACK_PATH, returnPath, STATE_COOKIE } from "@/lib/sign-in";
import { supporterConfig } from "@/lib/supporter-config";

/** Sends the visitor to Discord to sign in. `?next=/path` is where they come back to. */
export async function GET(request: NextRequest) {
  const config = supporterConfig();
  if (!config) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const state = randomBytes(16).toString("base64url");
  const response = NextResponse.redirect(authorizeUrl(config, request.nextUrl.origin + CALLBACK_PATH, state));
  response.cookies.set(STATE_COOKIE, `${state}.${returnPath(request.nextUrl.searchParams.get("next"))}`, {
    path: CALLBACK_PATH,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 10 * 60,
  });
  return response;
}
