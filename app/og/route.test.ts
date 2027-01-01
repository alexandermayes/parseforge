import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

// Drawing the image needs fonts and icons from disk and the network.
vi.mock("./kit", () => ({
  loadIcons: async () => ({}),
  renderCard: () => new Response("image"),
}));
vi.mock("./cards", () => ({
  AwardsCard: () => null,
  PlayerCard: () => null,
  ReportCard: () => null,
  SiteCard: () => null,
  SITE_ICONS: [],
  awardIcons: () => [],
  playerIcons: () => [],
  reportIcons: () => [],
}));

import { GET } from "./route";

const CODE = "ZjKgNYxVcAqR8pGJ";
const DISCORDBOT = "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)";
const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36";

afterEach(() => vi.unstubAllGlobals());

/** Asks for a share image, and returns who each request to our own API said it was for. */
async function askedAs(query: string, userAgent?: string) {
  const api = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () =>
    Response.json({ playerName: "Ninthjin", fights: [] }),
  );
  vi.stubGlobal("fetch", api);
  const headers = new Headers(userAgent === undefined ? {} : { "user-agent": userAgent });
  await GET(new Request(`http://localhost/og?${query}`, { headers }) as NextRequest);
  return api.mock.calls.map(([url, init]) => [new URL(url).pathname, new Headers(init?.headers).get("user-agent")]);
}

describe("the share image's own requests", () => {
  it("say a link preview is asking, so it is never counted as a visitor", async () => {
    expect(await askedAs(`report=${CODE}&fight=23&source=12`, DISCORDBOT)).toEqual([
      ["/api/analyze", DISCORDBOT],
      [`/api/report/${CODE}`, DISCORDBOT],
    ]);
    expect(await askedAs(`report=${CODE}`, DISCORDBOT)).toEqual([[`/api/report/${CODE}`, DISCORDBOT]]);
  });

  it("say a person is asking when the raid view shows its own card", async () => {
    const asked = await askedAs(`report=${CODE}&fight=23&view=awards`, CHROME);
    expect(asked.map(([path]) => path)).toContain("/api/raid-overview");
    expect(new Set(asked.map(([, who]) => who))).toEqual(new Set([CHROME]));
  });

  it("say nobody in particular when the request doesn't, which the API takes for a crawler", async () => {
    const asked = await askedAs(`report=${CODE}&fight=23&source=12`);
    expect(asked).toHaveLength(2);
    expect(new Set(asked.map(([, who]) => who))).toEqual(new Set([""]));
  });
});
