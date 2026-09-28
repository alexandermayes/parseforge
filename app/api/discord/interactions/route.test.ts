import { describe, it, expect, afterEach, vi } from "vitest";
import { generateKeyPairSync, sign } from "node:crypto";
import { NextRequest } from "next/server";
import { POST } from "./route";
import rolesData from "@/lib/discord-roles.json";

// A locally generated Ed25519 key pair stands in for Discord's own signing
// key: DISCORD_PUBLIC_KEY is set to the public half (raw 32 bytes, hex —
// the same shape Discord's Developer Portal shows), and every signed request
// below signs `timestamp + rawBody` with the private half, exactly like
// Discord's own signature scheme (this plan's <interfaces> block).
const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const PUBLIC_KEY_HEX_RAW = Buffer.from(
  publicKey.export({ format: "jwk" }).x as string,
  "base64url",
).toString("hex");

function signRequest(timestamp: string, body: string): string {
  const data = Buffer.concat([Buffer.from(timestamp, "utf8"), Buffer.from(body, "utf8")]);
  return sign(null, data, privateKey).toString("hex");
}

function makeRequest(body: string, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest("http://localhost/api/discord/interactions", {
    method: "POST",
    body,
    headers,
  });
}

const MAGE_ROLE = rolesData.groups
  .flatMap((g) => g.roles)
  .find((r) => r.name === "Mage")!;

describe("POST /api/discord/interactions", () => {
  const originalPublicKey = process.env.DISCORD_PUBLIC_KEY;
  const originalBotToken = process.env.DISCORD_BOT_TOKEN;

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    if (originalPublicKey === undefined) delete process.env.DISCORD_PUBLIC_KEY;
    else process.env.DISCORD_PUBLIC_KEY = originalPublicKey;
    if (originalBotToken === undefined) delete process.env.DISCORD_BOT_TOKEN;
    else process.env.DISCORD_BOT_TOKEN = originalBotToken;
  });

  it("answers a signed PING with type 1", async () => {
    process.env.DISCORD_PUBLIC_KEY = PUBLIC_KEY_HEX_RAW;
    process.env.DISCORD_BOT_TOKEN = "test-token";

    const body = JSON.stringify({ type: 1 });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = signRequest(timestamp, body);

    const res = await POST(
      makeRequest(body, {
        "x-signature-ed25519": signature,
        "x-signature-timestamp": timestamp,
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ type: 1 });
  });

  it("a signed MESSAGE_COMPONENT tap adds an allowlisted role the member lacks", async () => {
    process.env.DISCORD_PUBLIC_KEY = PUBLIC_KEY_HEX_RAW;
    process.env.DISCORD_BOT_TOKEN = "test-token";

    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    const interaction = {
      type: 3,
      guild_id: rolesData.guildId,
      data: { custom_id: `${rolesData.customIdPrefix}${MAGE_ROLE.id}` },
      member: { user: { id: "111222333" }, roles: [] },
    };
    const body = JSON.stringify(interaction);
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = signRequest(timestamp, body);

    const res = await POST(
      makeRequest(body, {
        "x-signature-ed25519": signature,
        "x-signature-timestamp": timestamp,
      }),
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      `https://discord.com/api/v10/guilds/${rolesData.guildId}/members/111222333/roles/${MAGE_ROLE.id}`,
    );
    expect(init.method).toBe("PUT");
    expect(init.headers.Authorization).toBe("Bot test-token");

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.type).toBe(4);
    expect(json.data.flags).toBe(64);
    expect(json.data.content).toContain("Mage");
  });

  it("a request with no signature headers is refused and never calls fetch", async () => {
    process.env.DISCORD_PUBLIC_KEY = PUBLIC_KEY_HEX_RAW;
    process.env.DISCORD_BOT_TOKEN = "test-token";

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const res = await POST(makeRequest(JSON.stringify({ type: 1 })));

    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
