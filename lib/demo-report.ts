// The report featured by the landing-page "See a live example" button.
//
// This must always point at a PUBLIC Warcraft Logs report so the button never
// dead-ends a first-time visitor. To feature a different parse, swap the values
// below and confirm it loads publicly (e.g. open /og?report=<code>&fight=<f>&source=<s>
// and check it returns an image).
export const DEMO_REPORT = {
  code: "ZjKgNYxVcAqR8pGJ",
  fight: 23,
  source: 12,
} as const;

/** Deep link into the demo report's pull: one of its raiders, the raid, or the audit. */
export function demoReportPath(tab: "player" | "raid" | "cla" = "player", source: number = DEMO_REPORT.source): string {
  const { code, fight } = DEMO_REPORT;
  if (tab !== "player") return `/analyze/${code}?fight=${fight}&tab=${tab}`;
  return `/analyze/${code}?fight=${fight}&source=${source}&tab=player`;
}
