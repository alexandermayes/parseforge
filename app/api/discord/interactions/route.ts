import { NextRequest, NextResponse } from "next/server";
import {
  verifyDiscordSignature,
  handleInteraction,
  defaultInteractionDeps,
  type DiscordInteractionPayload,
} from "@/lib/discord-interactions";
import { logEvent } from "@/lib/observability";

// The Ed25519 signature check below needs node:crypto, so this route must
// not run on the Edge runtime.
export const runtime = "nodejs";

/**
 * Discord's HTTP interactions endpoint (D-12) — every button tap under the
 * `#welcome` role picker, plus Discord's own PING validation of this URL,
 * lands here. The raw request body is verified against
 * `X-Signature-Ed25519` / `X-Signature-Timestamp` BEFORE it is parsed as
 * JSON — see lib/discord-interactions.ts for why. POST is the only exported
 * method handler; Next.js answers a GET with its own 405.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const rawBody = await request.text();
  const signature = request.headers.get("x-signature-ed25519");
  const timestamp = request.headers.get("x-signature-timestamp");

  const isValid = verifyDiscordSignature({
    rawBody,
    signature,
    timestamp,
    publicKeyHex: process.env.DISCORD_PUBLIC_KEY,
    nowSeconds: Math.floor(Date.now() / 1000),
  });

  if (!isValid) {
    logEvent("discord_interaction", { kind: "other", outcome: "bad_signature" });
    return NextResponse.json({ error: "invalid request signature" }, { status: 401 });
  }

  let interaction: DiscordInteractionPayload;
  try {
    interaction = JSON.parse(rawBody) as DiscordInteractionPayload;
  } catch {
    return NextResponse.json({ error: "invalid request body" }, { status: 400 });
  }

  const { status, body } = await handleInteraction(interaction, defaultInteractionDeps);
  return NextResponse.json(body, { status });
}
