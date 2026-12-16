// Claude client for feedback titles and duplicate-hint checks (D-01, LootList+
// parity). Built per the `claude-api` skill's TypeScript README: a plain
// `messages.create` for Haiku-tier models, the beta Messages API with
// `fallbacks: "default"` (header `server-side-fallback-2026-07-01`) and
// `output_config.effort` for everything else, `stop_reason` checked before
// reading `content`, and the SDK's own typed client (never hand-rolled HTTP).
//
// Never logs the prompt or the answer — only `purpose` and `outcome`
// (OPS-01). Returns null on any failure instead of throwing, so a Claude
// outage never takes down feedback filing.

import Anthropic from "@anthropic-ai/sdk";
import { logEvent } from "./log.js";

/**
 * Current-generation default, picked via the `claude-api` skill — never
 * LootList+'s prior-generation Haiku default (see 05.1-04-PLAN.md).
 */
export const CLAUDE_MODEL_DEFAULT = "claude-opus-5";

const FALLBACK_BETA_HEADER = "server-side-fallback-2026-07-01";
const REQUEST_TIMEOUT_MS = 30_000;

/** True when `ANTHROPIC_API_KEY` is set. */
export function isClaudeConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

function currentModel(): string {
  return process.env.CLAUDE_MODEL || CLAUDE_MODEL_DEFAULT;
}

function isHaikuModel(model: string): boolean {
  return model.startsWith("claude-haiku-");
}

export type ClaudePurpose = "title" | "duplicate_check" | "help";
export type ClaudeEffort = "low" | "medium" | "high" | "xhigh" | "max";
export type ClaudeCallOutcome = "ok" | "refusal" | "max_tokens" | "error" | "not_configured";

export interface AskClaudeInput {
  purpose: ClaudePurpose;
  prompt: string;
  maxTokens: number;
  effort?: ClaudeEffort;
  /** Optional system prompt (plan 05.1-07's /help: frames ParseForge + the marker format). */
  system?: string;
}

interface ClaudeContentBlock {
  type: string;
  text?: string;
}

interface ClaudeResponse {
  stop_reason: string | null;
  content: ClaudeContentBlock[];
}

/**
 * The subset of the Anthropic SDK client this module calls. Kept as its own
 * interface (rather than the SDK's own client type) so tests can inject a
 * plain fake without constructing a real `Anthropic` instance.
 */
export interface AnthropicClientLike {
  messages: {
    create(params: Record<string, unknown>): Promise<ClaudeResponse>;
  };
  beta: {
    messages: {
      create(params: Record<string, unknown>): Promise<ClaudeResponse>;
    };
  };
}

let cachedClient: AnthropicClientLike | null | undefined;

function buildClient(): AnthropicClientLike | null {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  return new Anthropic({ apiKey, timeout: REQUEST_TIMEOUT_MS }) as unknown as AnthropicClientLike;
}

function getClient(): AnthropicClientLike | null {
  if (cachedClient === undefined) {
    cachedClient = buildClient();
  }
  return cachedClient;
}

function firstText(content: ClaudeContentBlock[]): string | null {
  for (const block of content) {
    if (block.type === "text" && block.text) return block.text;
  }
  return null;
}

export interface AskClaudeDeps {
  client?: AnthropicClientLike | null;
}

/**
 * Asks Claude a short question and returns the answer text, or null on any
 * failure: not configured, a `refusal`/`max_tokens` stop reason, a typed SDK
 * error, or a timeout. Never throws.
 */
export async function askClaude(
  input: AskClaudeInput,
  deps: AskClaudeDeps = {},
): Promise<string | null> {
  const client = deps.client ?? getClient();
  if (!client) {
    logEvent("claude_call", { purpose: input.purpose, outcome: "not_configured" satisfies ClaudeCallOutcome });
    return null;
  }

  const model = currentModel();
  const effort: ClaudeEffort = input.effort ?? "low";

  let response: ClaudeResponse;
  try {
    if (isHaikuModel(model)) {
      response = await client.messages.create({
        model,
        max_tokens: input.maxTokens,
        ...(input.system ? { system: input.system } : {}),
        messages: [{ role: "user", content: input.prompt }],
      });
    } else {
      response = await client.beta.messages.create({
        model,
        max_tokens: input.maxTokens,
        betas: [FALLBACK_BETA_HEADER],
        fallbacks: "default",
        output_config: { effort },
        ...(input.system ? { system: input.system } : {}),
        messages: [{ role: "user", content: input.prompt }],
      });
    }
  } catch {
    logEvent("claude_call", { purpose: input.purpose, outcome: "error" satisfies ClaudeCallOutcome });
    return null;
  }

  if (response.stop_reason === "refusal") {
    logEvent("claude_call", { purpose: input.purpose, outcome: "refusal" satisfies ClaudeCallOutcome });
    return null;
  }
  if (response.stop_reason === "max_tokens") {
    logEvent("claude_call", { purpose: input.purpose, outcome: "max_tokens" satisfies ClaudeCallOutcome });
    return null;
  }

  const text = firstText(response.content);
  if (!text) {
    logEvent("claude_call", { purpose: input.purpose, outcome: "error" satisfies ClaudeCallOutcome });
    return null;
  }

  logEvent("claude_call", { purpose: input.purpose, outcome: "ok" satisfies ClaudeCallOutcome });
  return text;
}
