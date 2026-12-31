import type { SupporterConfig } from "./supporter-config";

// Signing in with Discord. We ask for `identify`, which is a name and an id,
// use the token once to read them, and don't keep it. The supporter role is
// looked up with our own bot, which is already in the server.

const API = "https://discord.com/api/v10";
const TIMEOUT_MS = 8_000;

export function authorizeUrl(config: SupporterConfig, redirectUri: string, state: string): string {
  const url = new URL("https://discord.com/oauth2/authorize");
  url.search = new URLSearchParams({
    client_id: config.clientId,
    response_type: "code",
    redirect_uri: redirectUri,
    scope: "identify",
    state,
    // Someone who has signed in before goes straight through.
    prompt: "none",
  }).toString();
  return url.toString();
}

async function call(path: string, init: RequestInit): Promise<Response> {
  return fetch(`${API}${path}`, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
}

/** Trades the code Discord sent back for who it belongs to. */
export async function identify(
  config: SupporterConfig,
  redirectUri: string,
  code: string,
): Promise<{ id: string; name: string }> {
  const token = await call("/oauth2/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64")}`,
    },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri }),
  });
  if (!token.ok) throw new Error(`Discord refused the sign-in code (${token.status})`);
  const { access_token } = (await token.json()) as { access_token: string };

  const me = await call("/users/@me", { headers: { Authorization: `Bearer ${access_token}` } });
  if (!me.ok) throw new Error(`Discord wouldn't say who signed in (${me.status})`);
  const user = (await me.json()) as { id: string; username: string; global_name?: string | null };
  return { id: user.id, name: user.global_name || user.username };
}

/** Whether they hold the supporter role. Someone who isn't in the server doesn't. */
export async function hasSupporterRole(config: SupporterConfig, userId: string): Promise<boolean> {
  const res = await call(`/guilds/${config.guildId}/members/${userId}`, {
    headers: { Authorization: `Bot ${config.botToken}` },
  });
  if (res.status === 404) return false;
  if (!res.ok) throw new Error(`Discord wouldn't look up the member (${res.status})`);
  const member = (await res.json()) as { roles: string[] };
  return member.roles.includes(config.roleId);
}
