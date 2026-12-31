import type { ReportMeta, RaidOverviewResult, AnalysisResult } from "./types.js";
import type { Caller } from "./util/caller.js";

const API_URL = process.env.PARSEFORGE_API_URL || "https://parseforge.gg";
const REQUEST_TIMEOUT_MS = 30_000;
const BOT_KEY_HEADER = "x-parseforge-bot-key";
const BOT_CALLER_HEADER = "x-discord-user-id";
const BOT_SUPPORTER_HEADER = "x-parseforge-supporter";

export type FetchLike = typeof fetch;

/** A failed ParseForge API call, carrying the status and a clean, postable message. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function apiFetch<T>(
  path: string,
  caller: Caller,
  options?: RequestInit,
  fetchImpl: FetchLike = fetch,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options?.headers as Record<string, string> | undefined),
  };

  // Read at call time (never captured at module load) — plan 05.1-02's
  // authenticated bot lane. Sent only when the key is configured; an unset
  // key sends neither header and the request falls back to the per-IP
  // limits on parseforge.gg. Never logged, echoed in a reply, or included
  // in a thrown error message (T-05.1-33).
  const botKey = process.env.BOT_INTERNAL_API_KEY;
  if (botKey) {
    headers[BOT_KEY_HEADER] = botKey;
    headers[BOT_CALLER_HEADER] = caller.id;
    if (caller.supporter) headers[BOT_SUPPORTER_HEADER] = "1";
  }

  let res: Response;
  try {
    res = await fetchImpl(`${API_URL}${path}`, {
      ...options,
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    // A timeout (AbortSignal) or any network failure — both become one
    // clean, postable 504 (T-05.1-35).
    throw new ApiError(504, "ParseForge took too long to answer — try again in a minute.");
  }

  if (!res.ok) {
    // Never echo raw upstream bodies into Discord. Surface only the API's
    // `error` field when the body is JSON, otherwise a generic message.
    let message = "Something went wrong. Please try again.";
    const text = await res.text().catch(() => "");
    if (text) {
      try {
        const parsed = JSON.parse(text) as { error?: unknown };
        if (typeof parsed.error === "string" && parsed.error) message = parsed.error;
      } catch {
        // Non-JSON body — keep the generic message.
      }
    }
    throw new ApiError(res.status, message);
  }

  return res.json() as Promise<T>;
}

/** User-facing text for an API failure, always safe to post in a Discord reply. */
export function describeApiError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 429) {
      return "ParseForge is handling a lot of requests right now — give it a few seconds and try again.";
    }
    return err.message;
  }
  return "Something went wrong. Please try again.";
}

export function fetchReportMeta(
  reportCode: string,
  caller: Caller,
  fetchImpl?: FetchLike,
): Promise<ReportMeta> {
  return apiFetch<ReportMeta>(`/api/report/${reportCode}`, caller, undefined, fetchImpl);
}

export function fetchRaidOverview(
  reportCode: string,
  fightId: number,
  caller: Caller,
  fetchImpl?: FetchLike,
): Promise<RaidOverviewResult> {
  return apiFetch<RaidOverviewResult>(
    "/api/raid-overview",
    caller,
    {
      method: "POST",
      body: JSON.stringify({ reportCode, fightId }),
    },
    fetchImpl,
  );
}

export function fetchAnalysis(
  reportCode: string,
  fightId: number,
  sourceId: number,
  caller: Caller,
  fetchImpl?: FetchLike,
): Promise<AnalysisResult> {
  return apiFetch<AnalysisResult>(
    "/api/analyze",
    caller,
    {
      method: "POST",
      body: JSON.stringify({ reportCode, fightId, sourceId }),
    },
    fetchImpl,
  );
}
