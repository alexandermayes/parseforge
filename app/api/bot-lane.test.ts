// 05.1-02 (D-16): the three routes the Discord bot calls (/api/analyze,
// /api/raid-overview, /api/report/[code]) must run the caller-aware limiter
// BEFORE any Warcraft Logs work. Driven through the real route handlers and
// the real limiter: a request that presents the valid bot key but no caller id
// is refused with 400 and never reaches wclQuery.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/wcl-client", () => ({
  wclQuery: vi.fn(async () => {
    throw new Error("wclQuery must not be reached");
  }),
  WCLError: class WCLError extends Error {},
}));

import { wclQuery } from "@/lib/wcl-client";
import { POST as analyzePost } from "@/app/api/analyze/route";
import { POST as raidPost } from "@/app/api/raid-overview/route";
import { GET as reportGet } from "@/app/api/report/[code]/route";
import { BOT_KEY_HEADER, BOT_CALLER_HEADER } from "@/lib/rate-limit";

const KEY = "k".repeat(40);
const CODE = "ZjKgNYxVcAqR8pGJ";

function post(path: string, body: unknown, headers: Record<string, string>) {
  return new NextRequest(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.stubEnv("BOT_INTERNAL_API_KEY", KEY);
  vi.mocked(wclQuery).mockClear();
});
afterEach(() => vi.unstubAllEnvs());

describe("bot lane is enforced on every route the bot calls (D-16)", () => {
  it("/api/analyze refuses a valid bot key with no caller id (400) before touching WCL", async () => {
    const res = await analyzePost(
      post("/api/analyze", { reportCode: CODE, fightId: 1, sourceId: 2 }, { [BOT_KEY_HEADER]: KEY }),
    );
    expect(res.status).toBe(400);
    expect(JSON.stringify(await res.json())).toMatch(/caller id/i);
    expect(wclQuery).not.toHaveBeenCalled();
  });

  it("/api/raid-overview refuses a valid bot key with no caller id (400) before touching WCL", async () => {
    const res = await raidPost(
      post("/api/raid-overview", { reportCode: CODE, fightId: 1 }, { [BOT_KEY_HEADER]: KEY }),
    );
    expect(res.status).toBe(400);
    expect(wclQuery).not.toHaveBeenCalled();
  });

  it("/api/report/[code] refuses a valid bot key with no caller id (400) before touching WCL", async () => {
    const res = await reportGet(
      new NextRequest(`http://localhost/api/report/${CODE}`, { headers: { [BOT_KEY_HEADER]: KEY } }),
      { params: Promise.resolve({ code: CODE }) },
    );
    expect(res.status).toBe(400);
    expect(wclQuery).not.toHaveBeenCalled();
  });

  it("a non-snowflake caller id is also refused on all three routes", async () => {
    const h = { [BOT_KEY_HEADER]: KEY, [BOT_CALLER_HEADER]: "not-a-snowflake" };
    const a = await analyzePost(post("/api/analyze", { reportCode: CODE, fightId: 1, sourceId: 2 }, h));
    const r = await raidPost(post("/api/raid-overview", { reportCode: CODE, fightId: 1 }, h));
    const p = await reportGet(new NextRequest(`http://localhost/api/report/${CODE}`, { headers: h }), {
      params: Promise.resolve({ code: CODE }),
    });
    expect([a.status, r.status, p.status]).toEqual([400, 400, 400]);
    expect(wclQuery).not.toHaveBeenCalled();
  });
});
