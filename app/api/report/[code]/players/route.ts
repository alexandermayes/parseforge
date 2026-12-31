import { NextRequest, NextResponse } from "next/server";
import { errorResponse, isValidReportCode } from "@/lib/api-utils";
import { checkRateLimit } from "@/lib/rate-limit";
import { inLane, laneFor } from "@/lib/quota";
import { loadReport } from "@/lib/report-meta";
import { savedWclQuery } from "@/lib/saved-query";
import type { WCLPlayerDetails } from "@/lib/wcl-types";

interface PlayerDetailsResponse {
  reportData: {
    report: {
      playerDetails: {
        data: {
          playerDetails: Record<string, WCLPlayerDetails[]>;
        };
      };
    };
  };
}

const QUERY = `
  query FightPlayers($code: String!, $fightIDs: [Int!]!) {
    reportData {
      report(code: $code) {
        playerDetails(fightIDs: $fightIDs)
      }
    }
  }
`;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const fightId = request.nextUrl.searchParams.get("fightId");

  if (!isValidReportCode(code)) {
    return NextResponse.json({ error: "Invalid report code" }, { status: 400 });
  }
  if (!fightId) {
    return NextResponse.json({ error: "Missing fightId" }, { status: 400 });
  }

  const limited = await checkRateLimit(request, "report-players");
  if (limited) return limited;

  return inLane(laneFor(request.headers), async () => {
    try {
      const { settled } = await loadReport(code);
      const data = await savedWclQuery<PlayerDetailsResponse>(
        QUERY,
        { code, fightIDs: [parseInt(fightId, 10)] },
        { settled },
      );

      const allPlayers = Object.values(
        data.reportData.report.playerDetails.data.playerDetails
      ).flat();

      const players = allPlayers.map((p) => ({
        id: p.id,
        name: p.name,
        type: p.type,
        icon: p.icon,
      }));

      return NextResponse.json({ players });
    } catch (error) {
      return errorResponse(error, `players-${code}`);
    }
  });
}
