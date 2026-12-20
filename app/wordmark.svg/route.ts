import { wordmarkSvg } from "@/lib/wordmark";

export const dynamic = "force-static";

/** The mask behind `.wordmark` in globals.css. */
export function GET() {
  return new Response(wordmarkSvg(), { headers: { "Content-Type": "image/svg+xml" } });
}
