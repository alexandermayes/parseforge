import { NextRequest, NextResponse } from "next/server";
import { wclQuery, WCLError } from "@/lib/wcl-client";
import { REPORT_META_QUERY, reportMetaVariables } from "@/lib/wcl-queries";
import { errorResponse, isValidReportCode } from "@/lib/api-utils";
import { checkCallerRateLimit } from "@/lib/rate-limit";
import { mapReportMeta } from "@/lib/report-meta";
import { WCLReportData } from "@/lib/wcl-types";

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
    const data = await wclQuery<{ reportData: { report: WCLReportData } }>(
      REPORT_META_QUERY,
      reportMetaVariables(code),
    );

    const report = data.reportData.report;
    if (!report) {
      // Defensive: WCL normally returns a GraphQL error (thrown in wclQuery)
      // rather than a null report, but handle it cleanly just in case.
      throw new WCLError("not_found");
    }

    return NextResponse.json(mapReportMeta(report));
  } catch (error) {
    return errorResponse(error, `report-${code}`);
  }
}
