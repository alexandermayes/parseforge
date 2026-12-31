import { NextResponse } from "next/server";
import { clearSession } from "@/lib/session";
import type { Me } from "@/app/api/me/route";

export async function POST() {
  const response = NextResponse.json({ signedIn: false } satisfies Me);
  clearSession(response);
  return response;
}
