// The whole trip: off to Discord, back with a code, and a session that opens
// the supporter lane. Driven through the real route handlers, with Discord
// answered by a stub.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import discordRoles from "@/lib/discord-roles.json";
import { GET as start } from "./discord/route";
import { GET as callback } from "./discord/callback/route";
import { POST as signOut } from "./signout/route";
import { GET as me } from "@/app/api/me/route";
import { laneFor } from "@/lib/quota";
import { newSession, openSession, sealSession } from "@/lib/session";
import { returnPath } from "@/lib/sign-in";

const ORIGIN = "http://localhost:3000";
const ROLE = "222222222222222222";
const USER = { id: "111111111111111111", username: "leeroy", global_name: "Leeroy" };
const DAY = 24 * 60 * 60 * 1000;

let discord: { roles: string[] | null; down: boolean; calls: string[] };

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_PATREON_URL", "https://www.patreon.com/test");
  vi.stubEnv("DISCORD_CLIENT_ID", "1");
  vi.stubEnv("DISCORD_CLIENT_SECRET", "test-client-secret");
  vi.stubEnv("DISCORD_BOT_TOKEN", "test-bot-token");
  vi.stubEnv("SUPPORTER_ROLE_ID", ROLE);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});

  discord = { roles: [ROLE], down: false, calls: [] };
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const path = url.replace("https://discord.com/api/v10", "");
    discord.calls.push(path);
    if (discord.down) return new Response("", { status: 503 });
    if (path === "/oauth2/token") {
      const ok = (init?.body as URLSearchParams).get("code") === "good";
      return Response.json(ok ? { access_token: "user-token" } : { error: "invalid_grant" }, { status: ok ? 200 : 400 });
    }
    if (path === "/users/@me") return Response.json(USER);
    if (path === `/guilds/${discordRoles.guildId}/members/${USER.id}`) {
      expect((init?.headers as Record<string, string>).Authorization).toBe("Bot test-bot-token");
      return discord.roles ? Response.json({ roles: discord.roles }) : new Response("", { status: 404 });
    }
    throw new Error(`unexpected request to ${url}`);
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const request = (path: string, cookie = "") => new NextRequest(ORIGIN + path, { headers: cookie ? { cookie } : {} });
const cookiesOf = (res: Awaited<ReturnType<typeof start>>) =>
  Object.fromEntries(res.cookies.getAll().map(({ name, value }) => [name, value]));

/** Signs in, coming back with `code`, and returns the last response. */
async function signIn({ next = "/analyze/ABC?fight=1", code = "good" } = {}) {
  const off = await start(request(`/api/auth/discord?next=${encodeURIComponent(next)}`));
  const state = new URL(off.headers.get("location")!).searchParams.get("state");
  return callback(
    request(`/api/auth/discord/callback?code=${code}&state=${state}`, `pf_signin=${cookiesOf(off).pf_signin}`),
  );
}

describe("signing in with Discord", () => {
  it("asks only for a name and an id, and comes back to this site", async () => {
    const url = new URL((await start(request("/api/auth/discord"))).headers.get("location")!);
    expect(url.origin + url.pathname).toBe("https://discord.com/oauth2/authorize");
    expect(url.searchParams.get("scope")).toBe("identify");
    expect(url.searchParams.get("redirect_uri")).toBe(`${ORIGIN}/api/auth/discord/callback`);
  });

  it("sends a supporter back where they were, in the supporter lane", async () => {
    const res = await signIn();
    expect(res.headers.get("location")).toBe(`${ORIGIN}/analyze/ABC?fight=1`);

    const { pf_session, pf_member } = cookiesOf(res);
    expect(pf_member).toBe("supporter");
    expect(laneFor(new Headers({ cookie: `pf_session=${pf_session}`, "user-agent": "Mozilla/5.0 Chrome/130.0" }))).toBe("supporter");
    // Kept from scripts, and from PostHog, which is reached through /ingest on this site.
    expect(res.headers.getSetCookie().find((c) => c.startsWith("pf_session="))).toMatch(/Path=\/api;.*HttpOnly/i);
    expect(JSON.stringify(openSession(pf_session))).not.toContain("user-token");
  });

  it("signs in someone without the role, or outside the server, as a member", async () => {
    for (const roles of [["333333333333333333"], null]) {
      discord.roles = roles;
      expect(cookiesOf(await signIn()).pf_member).toBe("member");
    }
  });

  it("refuses an answer that doesn't match what this browser asked", async () => {
    const res = await callback(request("/api/auth/discord/callback?code=good&state=forged", "pf_signin=real./support"));
    expect(res.headers.get("location")).toBe(`${ORIGIN}/support?signin=failed`);
    expect(cookiesOf(res).pf_session).toBeUndefined();

    const bare = await callback(request("/api/auth/discord/callback?code=good&state="));
    expect(bare.headers.get("location")).toBe(`${ORIGIN}/support?signin=failed`);
    expect(discord.calls).toEqual([]);
  });

  it("goes back quietly when they say no, and says so when Discord fails", async () => {
    const no = await callback(request("/api/auth/discord/callback?error=access_denied&state=x"));
    expect(no.headers.get("location")).toBe(`${ORIGIN}/support`);
    expect((await signIn({ code: "bad" })).headers.get("location")).toBe(`${ORIGIN}/support?signin=failed`);
  });

  it("never sends anyone to another site", () => {
    for (const next of ["https://evil.test/", "//evil.test", "/\\evil.test", "/\t/evil.test", "javascript:alert(1)", "", null]) {
      expect(returnPath(next)).toBe("/support");
    }
    expect(returnPath("/analyze/ABC?fight=1")).toBe("/analyze/ABC?fight=1");
  });

  it("isn't there until everything is set up", async () => {
    vi.stubEnv("DISCORD_BOT_TOKEN", "");
    expect((await start(request("/api/auth/discord"))).status).toBe(404);
    expect((await callback(request("/api/auth/discord/callback?code=good&state=x"))).status).toBe(404);
  });
});

describe("the session", () => {
  const user = { id: USER.id, name: USER.global_name };

  it("can't be changed or signed by anyone else", () => {
    const sealed = sealSession(newSession(user, false))!;
    const [payload, signature] = sealed.split(".");
    const raised = Buffer.from(JSON.stringify({ ...openSession(sealed), supporterUntil: 9e15 })).toString("base64url");
    expect(openSession(sealed)?.id).toBe(USER.id);
    for (const forged of [`${raised}.${signature}`, `${payload}.`, payload, `${sealed}.x`, "", undefined]) {
      expect(openSession(forged)).toBeNull();
    }

    vi.stubEnv("DISCORD_CLIENT_SECRET", "rotated");
    expect(openSession(sealed)).toBeNull();
  });

  it("runs out", () => {
    const sealed = sealSession(newSession(user, true))!;
    expect(openSession(sealed, Date.now() + 29 * DAY)).not.toBeNull();
    expect(openSession(sealed, Date.now() + 31 * DAY)).toBeNull();
  });
});

describe("/api/me", () => {
  const cookieFor = (supporter: boolean, age = 0) =>
    `pf_session=${sealSession(newSession({ id: USER.id, name: "Leeroy" }, supporter, Date.now() - age))}`;

  it("says who is signed in without asking Discord every time", async () => {
    const res = await me(request("/api/me", cookieFor(true)));
    expect(await res.json()).toEqual({ signedIn: true, name: "Leeroy", supporter: true });
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(discord.calls).toEqual([]);
  });

  it("picks up the role on 'Check again', soon after someone subscribes", async () => {
    const res = await me(request("/api/me?refresh=1", cookieFor(false, 10_000)));
    expect(await res.json()).toMatchObject({ supporter: true });
    expect(cookiesOf(res).pf_member).toBe("supporter");
  });

  it("drops the role once Patreon has taken it away", async () => {
    discord.roles = [];
    const res = await me(request("/api/me", cookieFor(true, 2 * DAY)));
    expect(await res.json()).toMatchObject({ supporter: false });
    expect(cookiesOf(res).pf_member).toBe("member");
  });

  it("goes by the last answer while Discord is down, for a week", async () => {
    discord.down = true;
    expect(await (await me(request("/api/me", cookieFor(true, 2 * DAY)))).json()).toMatchObject({ supporter: true });
    const late = await me(request("/api/me", cookieFor(true, 8 * DAY)));
    expect(await late.json()).toMatchObject({ supporter: false });
    expect(cookiesOf(late).pf_member).toBe("member");
  });

  it("clears what a signed-out or stale browser still holds", async () => {
    const res = await me(request("/api/me", "pf_session=junk; pf_member=supporter"));
    expect(await res.json()).toEqual({ signedIn: false });
    expect(cookiesOf(res)).toMatchObject({ pf_session: "", pf_member: "" });
    expect(cookiesOf(await signOut())).toMatchObject({ pf_session: "", pf_member: "" });
  });
});
