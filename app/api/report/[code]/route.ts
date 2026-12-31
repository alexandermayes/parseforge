import { NextRequest, NextResponse } from "next/server";
import { errorResponse, isValidReportCode } from "@/lib/api-utils";
import { checkCallerRateLimit } from "@/lib/rate-limit";
import { loadReport, mapReportMeta } from "@/lib/report-meta";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;

  if (!isValidReportCode(code)) {
    return NextResponse.json({ error: "Invalid report code" }, { status: 400 });
  }

  const limited = await checkCallerRateLimit(request, "report");
  if (limited) return limited;

  try {
    const { report } = await loadReport(code);
    return NextResponse.json(mapReportMeta(report));
  } catch (error) {
    return errorResponse(error, `report-${code}`);
  }
}
