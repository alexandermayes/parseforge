import type { WCLErrorKind } from "./wcl-client";

/** The API's own kinds, plus the two only the browser can tell. */
export type LoadErrorKind = WCLErrorKind | "offline" | "unknown";

const API_KINDS: readonly string[] = [
  "not_found",
  "private",
  "archived",
  "rate_limited",
  "timeout",
  "upstream",
] satisfies WCLErrorKind[];

export class ApiError extends Error {
  /** 0 when the request never got an answer. */
  readonly status: number;
  readonly kind: LoadErrorKind;
  /** Seconds, only when the server said so. */
  readonly retryAfter: number | null;

  constructor(
    message: string,
    { status, kind, retryAfter = null }: { status: number; kind: LoadErrorKind; retryAfter?: number | null },
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.kind = kind;
    this.retryAfter = retryAfter;
  }
}

/** Fetches JSON from our API, keeping what it said about a failure. */
export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError("Couldn't reach ParseForge.", { status: 0, kind: "offline" });
  }

  const body = (await res.json().catch(() => null)) as { error?: string; kind?: string } | null;
  if (res.ok && body !== null) return body as T;

  // Our own limiter answers 429 without a kind.
  const kind =
    body?.kind && API_KINDS.includes(body.kind)
      ? (body.kind as WCLErrorKind)
      : res.status === 429
        ? "rate_limited"
        : "unknown";
  const retryAfter = Number(res.headers.get("Retry-After"));
  throw new ApiError(body?.error ?? `Request failed (${res.status})`, {
    status: res.status,
    kind,
    retryAfter: Number.isInteger(retryAfter) && retryAfter > 0 ? retryAfter : null,
  });
}

/** POSTs JSON to our API. */
export function postJson<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  return fetchJson<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
}

/** The analysis answers 404, without a kind, for a raider who sat the pull out. */
export function isRaiderAbsent(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404 && error.kind === "unknown";
}

/** Loading it again won't help, and neither will another tab. */
export function isArchived(error: unknown): boolean {
  return error instanceof ApiError && error.kind === "archived";
}

export interface LoadErrorCopy {
  title: string;
  body: string;
  /** The one thing worth doing next. */
  action: "retry" | "edit" | "open-log";
}

/** What to tell someone whose report, player or audit didn't load. */
export function describeReportError(error: unknown): LoadErrorCopy {
  const kind = error instanceof ApiError ? error.kind : "unknown";
  switch (kind) {
    case "private":
      return {
        title: "This log is private",
        body: "Whoever uploaded it can set it to Public or Unlisted on Warcraft Logs. Then load it again here.",
        action: "open-log",
      };
    case "archived":
      return {
        title: "This log is archived",
        body: "Warcraft Logs archives old logs, and ParseForge can't read them after that. Paste a newer log below.",
        action: "edit",
      };
    case "not_found":
      return {
        title: "No log with that code",
        body: "It may have been deleted, or part of the link may be missing. Check it and paste it again.",
        action: "edit",
      };
    case "rate_limited": {
      const seconds = error instanceof ApiError ? error.retryAfter : null;
      return {
        title: "Too many requests right now",
        body: seconds
          ? `Nothing is wrong with your log. Wait ${seconds} ${seconds === 1 ? "second" : "seconds"}, then try again.`
          : "Nothing is wrong with your log. Wait a moment, then try again.",
        action: "retry",
      };
    }
    case "timeout":
      return {
        title: "Warcraft Logs took too long to answer",
        body: "Long raid nights can be slow to load. Trying again often works.",
        action: "retry",
      };
    case "upstream":
      return {
        title: "Warcraft Logs isn't answering",
        body: "The problem is on their side. Try again in a few minutes.",
        action: "retry",
      };
    case "offline":
      return {
        title: "Couldn't connect",
        body: "Check your internet connection, then try again.",
        action: "retry",
      };
    default:
      return {
        title: "Something went wrong",
        body: "ParseForge hit an error loading this. Try again.",
        action: "retry",
      };
  }
}

/** A short cause for analytics. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "unknown";
}
