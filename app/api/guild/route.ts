import { NextRequest, NextResponse } from "next/server";
import { errorResponse } from "@/lib/api-utils";
import { checkCallerRateLimit } from "@/lib/rate-limit";
import { findGuildById, findReportGuild, getGuildPage } from "@/lib/guild";
import { guildPath, isLogsSite, makeGuildRef } from "@/lib/guild-links";
import { inLane, laneFor } from "@/lib/quota";

function notFound(error: string) {
  return NextResponse.json({ error, kind: "not_found" }, { status: 404 });
}

/**
 * Three questions, one route:
 *   ?region=us&server=old-blanchy&name=Big%20Yikes[&site=forever] -> the guild page's data
 *   ?report=CODE                                                    -> { path } of the report's guild page
 *   ?id=123[&site=forever]                                          -> { path } of guild 123's page
 */
export async function GET(request: NextRequest) {
  const limited = await checkCallerRateLimit(request, "guild");
  if (limited) return limited;

  return inLane(laneFor(request.headers), () =>
    answer(request.nextUrl.searchParams).catch((error: unknown) => errorResponse(error, "guild")),
  );
}

async function answer(params: URLSearchParams): Promise<NextResponse> {
  const site = params.get("site");
  const preferred = isLogsSite(site) ? site : null;

  const report = params.get("report");
  if (report !== null) {
    const found = await findReportGuild(report);
    if (!found) return notFound("That log wasn't logged for a guild.");
    return NextResponse.json({ path: guildPath(found.ref, found.site) });
  }

  const id = params.get("id");
  if (id !== null) {
    const guild = await findGuildById(Number(id), preferred);
    const ref = guild && makeGuildRef(guild.region, guild.server, guild.name);
    if (!ref) return notFound("No guild with that link on Warcraft Logs.");
    return NextResponse.json({ path: guildPath(ref, guild.site) });
  }

  const ref = makeGuildRef(params.get("region"), params.get("server"), params.get("name"));
  if (!ref) return NextResponse.json({ error: "Give a guild name, realm and region." }, { status: 400 });

  const page = await getGuildPage(ref, preferred);
  if (!page) return notFound("No guild by that name on that realm.");
  return NextResponse.json(page);
}
