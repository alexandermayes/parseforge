// fetch-based GitHub REST client scoped to GITHUB_REPO (owner/repo). Ported
// from LootList+'s discord-bot/feedback.js `createGithubIssue` and
// closures.js `fetchRecentIssues` — see 05.1-PATTERNS.md.
//
// The token is read at call time (never captured in a closure at module
// load), and any thrown error carries only the HTTP status and GitHub's own
// `message` field — never the token, a request header, or the request body.

const GITHUB_API_BASE = "https://api.github.com";
const REQUEST_TIMEOUT_MS = 10_000;

export type FetchLike = typeof fetch;

export class GitHubError extends Error {
  readonly status: number;

  constructor(status: number, githubMessage: string) {
    super(`GitHub API error (${status}): ${githubMessage}`);
    this.name = "GitHubError";
    this.status = status;
  }
}

/** True when both GITHUB_TOKEN and GITHUB_REPO are set. */
export function isGithubConfigured(): boolean {
  return Boolean(process.env.GITHUB_TOKEN && process.env.GITHUB_REPO);
}

/**
 * Counts open issues carrying `label` via the Search API's cheap
 * `total_count` — never paginates the full result set. Returns null on any
 * failure (not configured, network error, non-2xx).
 */
export async function countOpenIssues(
  label: string,
  fetchImpl: FetchLike = fetch,
): Promise<number | null> {
  const repo = process.env.GITHUB_REPO;
  if (!repo) return null;
  const q = encodeURIComponent(`repo:${repo} is:issue is:open label:${label}`);
  try {
    const res = await fetchImpl(`${GITHUB_API_BASE}/search/issues?q=${q}&per_page=1`, {
      headers: headers(),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { total_count?: number };
    return typeof json.total_count === "number" ? json.total_count : null;
  } catch {
    return null;
  }
}

function headers(): Record<string, string> {
  const token = process.env.GITHUB_TOKEN ?? "";
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

async function request(
  path: string,
  init: RequestInit,
  fetchImpl: FetchLike = fetch,
): Promise<unknown> {
  const repo = process.env.GITHUB_REPO ?? "";
  const res = await fetchImpl(`${GITHUB_API_BASE}/repos/${repo}${path}`, {
    ...init,
    headers: { ...headers(), ...(init.headers as Record<string, string> | undefined) },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = (await res.json()) as { message?: string };
      if (body?.message) message = body.message;
    } catch {
      // Non-JSON error body — fall back to statusText, never the raw text
      // (which could theoretically echo request content back).
    }
    throw new GitHubError(res.status, message);
  }

  return res.json();
}

export interface CreateIssueInput {
  title: string;
  body: string;
  labels: string[];
}

export interface CreatedIssue {
  number: number;
  html_url: string;
}

/** POSTs a new issue to GITHUB_REPO. */
export async function createIssue(
  input: CreateIssueInput,
  fetchImpl?: FetchLike,
): Promise<CreatedIssue> {
  const result = await request(
    "/issues",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
    fetchImpl,
  );
  const issue = result as CreatedIssue;
  return { number: issue.number, html_url: issue.html_url };
}

export interface OpenIssue {
  number: number;
  html_url: string;
  title: string;
  body: string;
}

interface RawOpenIssue {
  number: number;
  html_url: string;
  title: string;
  body: string | null;
  pull_request?: unknown;
}

/**
 * Lists up to 50 open issues matching every label in `labels` (GitHub ANDs a
 * comma-joined `labels` param), filtered to drop pull requests. Used by
 * `findDuplicate` — never called directly to file anything.
 */
export async function listOpenIssues(
  labels: string[],
  fetchImpl?: FetchLike,
): Promise<OpenIssue[]> {
  const params = new URLSearchParams({
    state: "open",
    labels: labels.join(","),
    per_page: "50",
  });
  const result = (await request(`/issues?${params.toString()}`, { method: "GET" }, fetchImpl)) as
    | RawOpenIssue[]
    | undefined;
  if (!Array.isArray(result)) return [];
  return result
    .filter((issue) => !issue.pull_request)
    .map((issue) => ({
      number: issue.number,
      html_url: issue.html_url,
      title: issue.title,
      body: issue.body ?? "",
    }));
}

export interface DiscordIssue {
  number: number;
  html_url: string;
  body: string;
  labels: string[];
}

export const DISCORD_ISSUES_PER_PAGE = 100;

/**
 * One page of every issue the bot has filed, open or closed, newest first.
 * Only someone with triage rights on the repo can add the `discord-source`
 * label, so a stranger's issue can't pass for one of these.
 */
export async function listDiscordIssues(
  page: number,
  fetchImpl?: FetchLike,
): Promise<DiscordIssue[]> {
  const params = new URLSearchParams({
    state: "all",
    labels: "discord-source",
    per_page: String(DISCORD_ISSUES_PER_PAGE),
    page: String(page),
  });
  const result = (await request(`/issues?${params.toString()}`, { method: "GET" }, fetchImpl)) as
    | RawIssue[]
    | undefined;
  if (!Array.isArray(result)) return [];
  return result.map((issue) => ({
    number: issue.number,
    html_url: issue.html_url,
    body: issue.body ?? "",
    labels: labelNames(issue),
  }));
}

/** Posts a comment on an existing issue. */
export async function addIssueComment(
  issueNumber: number,
  body: string,
  fetchImpl?: FetchLike,
): Promise<void> {
  await request(
    `/issues/${issueNumber}/comments`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    },
    fetchImpl,
  );
}

/** Replaces an issue's full label set (not additive — matches the labels param of this call). */
export async function replaceIssueLabels(
  issueNumber: number,
  labels: string[],
  fetchImpl?: FetchLike,
): Promise<void> {
  await request(
    `/issues/${issueNumber}/labels`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ labels }),
    },
    fetchImpl,
  );
}

export interface IssueComment {
  body: string;
  author_association: string;
  created_at: string;
}

interface RawIssueComment {
  body: string | null;
  author_association: string;
  created_at: string;
}

/** Lists up to 30 comments on an issue, oldest-first (GitHub's default order). */
export async function listIssueComments(
  issueNumber: number,
  fetchImpl?: FetchLike,
): Promise<IssueComment[]> {
  const result = (await request(
    `/issues/${issueNumber}/comments?per_page=30`,
    { method: "GET" },
    fetchImpl,
  )) as RawIssueComment[] | undefined;
  if (!Array.isArray(result)) return [];
  return result.map((c) => ({
    body: c.body ?? "",
    author_association: c.author_association,
    created_at: c.created_at,
  }));
}

export interface SearchedIssue {
  number: number;
  title: string;
  state: string;
  state_reason: string | null;
  html_url: string;
}

interface RawSearchedIssue {
  number: number;
  title: string;
  state: string;
  state_reason: string | null;
  html_url: string;
  pull_request?: unknown;
}

/**
 * Searches `GITHUB_REPO`'s `discord-source`-labelled issues for `terms` via
 * the Search API, at most 5 results (`/help`'s GitHub-issue context). Soft
 * -fails to `[]` on any failure — not configured, network error, non-2xx —
 * so a GitHub hiccup just means "answer from articles alone".
 */
export async function searchIssues(
  terms: string,
  fetchImpl: FetchLike = fetch,
): Promise<SearchedIssue[]> {
  const repo = process.env.GITHUB_REPO;
  if (!repo || !terms.trim()) return [];
  const q = encodeURIComponent(`repo:${repo} is:issue label:discord-source ${terms}`);
  try {
    const res = await fetchImpl(`${GITHUB_API_BASE}/search/issues?q=${q}&per_page=5`, {
      headers: headers(),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { items?: RawSearchedIssue[] };
    const items = Array.isArray(json.items) ? json.items : [];
    return items
      .filter((issue) => !issue.pull_request)
      .map((issue) => ({
        number: issue.number,
        title: issue.title,
        state: issue.state,
        state_reason: issue.state_reason,
        html_url: issue.html_url,
      }));
  } catch {
    return [];
  }
}

export interface RecentIssue {
  number: number;
  html_url: string;
  state: string;
  state_reason: string | null;
  /** When it was last closed. Tells this close from an earlier one of the same issue. */
  closed_at?: string | null;
  labels: string[];
  body?: string;
}

interface RawIssue {
  number: number;
  html_url: string;
  state: string;
  state_reason: string | null;
  closed_at?: string | null;
  labels: Array<{ name: string } | string>;
  body?: string | null;
  pull_request?: unknown;
}

function labelNames(issue: RawIssue): string[] {
  return issue.labels.map((label) => (typeof label === "string" ? label : label.name));
}

/**
 * Lists issues in `GITHUB_REPO` matching `state` and updated since `sinceIso`,
 * filtered to `discord-source` and with pull requests removed (the `/issues`
 * endpoint also returns PRs).
 */
export async function listRecentIssues(
  state: "open" | "closed",
  sinceIso: string,
  fetchImpl?: FetchLike,
): Promise<RecentIssue[]> {
  const params = new URLSearchParams({
    state,
    labels: "discord-source",
    since: sinceIso,
    per_page: "100",
  });
  const result = (await request(`/issues?${params.toString()}`, { method: "GET" }, fetchImpl)) as
    | RawIssue[]
    | undefined;
  if (!Array.isArray(result)) return [];
  return result
    .filter((issue) => !issue.pull_request)
    .map((issue) => ({
      number: issue.number,
      html_url: issue.html_url,
      state: issue.state,
      state_reason: issue.state_reason,
      closed_at: issue.closed_at ?? null,
      labels: labelNames(issue),
      body: issue.body ?? "",
    }));
}
