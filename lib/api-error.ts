import { jsonPost, takeEarlyRequest } from "./early-request";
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
  /** Whether a supporter's request would have gone through. */
  readonly supportersPass: boolean;
  /** Whether it was turned away as a crawler, which waiting does not change. */
  readonly crawler: boolean;

  constructor(
    message: string,
    {
      status,
      kind,
      retryAfter = null,
      supportersPass = false,
      crawler = false,
    }: {
      status: number;
      kind: LoadErrorKind;
      retryAfter?: number | null;
      supportersPass?: boolean;
      crawler?: boolean;
    },
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.kind = kind;
    this.retryAfter = retryAfter;
    this.supportersPass = supportersPass;
    this.crawler = crawler;
  }
}

/** Fetches JSON from our API, keeping what it said about a failure. */
export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await (takeEarlyRequest(url, init) ?? fetch(url, init));
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError("Couldn't reach ParseForge.", { status: 0, kind: "offline" });
  }

  const body = (await res.json().catch(() => null)) as {
    error?: string;
    kind?: string;
    supportersPass?: boolean;
    crawler?: boolean;
  } | null;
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
    supportersPass: body?.supportersPass === true,
    crawler: body?.crawler === true,
  });
}

/** POSTs JSON to our API. */
export function postJson<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  return fetchJson<T>(url, { ...jsonPost(body), signal });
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

/**
 * How long to wait. ParseForge's own limit always says. Warcraft Logs often
 * doesn't, and then it is the hour's quota that has run out.
 */
function describeWait(error: unknown): string {
  const seconds = error instanceof ApiError ? error.retryAfter : null;
  if (!seconds) {
    return "ParseForge has used up its Warcraft Logs lookups for now. They come back every hour, so try again in a few minutes.";
  }
  const [count, unit] = seconds < 90 ? [seconds, "second"] : [Math.ceil(seconds / 60), "minute"];
  return `Wait ${count} ${unit}${count === 1 ? "" : "s"}, then try again.`;
}

/** What to tell someone whose report, player or audit didn't load. */
export function describeReportError(error: unknown): LoadErrorCopy {
  const kind = error instanceof ApiError ? error.kind : "unknown";
  switch (kind) {
    case "private":
      return {
        title: "This log is private",
        body: "The uploader can set it to Public or Unlisted on Warcraft Logs.",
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
        body: "It may have been deleted, or part of the link is missing.",
        action: "edit",
      };
    case "rate_limited":
      return {
        title: "Too many requests right now",
        body: `Your log is fine. ${describeWait(error)}`,
        action: "retry",
      };
    case "timeout":
      return {
        title: "Warcraft Logs took too long to answer",
        body: "Long raids load slowly. Trying again often works.",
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
        body: "Trying again usually fixes it.",
        action: "retry",
      };
  }
}

/** What to tell someone whose guild page didn't load. */
export function describeGuildError(error: unknown): LoadErrorCopy {
  const kind = error instanceof ApiError ? error.kind : "unknown";
  switch (kind) {
    case "not_found":
      return {
        title: "No guild by that name",
        body: "Check the realm and the region, or paste a link to one of the guild's logs.",
        action: "edit",
      };
    case "rate_limited":
      return {
        title: "Too many requests right now",
        body: describeWait(error),
        action: "retry",
      };
    case "timeout":
      return {
        title: "Warcraft Logs took too long to answer",
        body: "Trying again often works.",
        action: "retry",
      };
    default:
      return describeReportError(error);
  }
}

/** A short cause for analytics. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "unknown";
}
