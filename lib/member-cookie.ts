// The page's own code can't read the signed session, so this cookie beside it
// says what to draw. Faking it hides ads in that browser and nothing else: the
// server only trusts the session (lib/session.ts).

export const MEMBER_COOKIE = "pf_member";
export type MemberState = "supporter" | "member";

export function memberState(cookies: string): MemberState | null {
  const value = new RegExp(`(?:^|;\\s*)${MEMBER_COOKIE}=(\\w+)`).exec(cookies)?.[1];
  return value === "supporter" || value === "member" ? value : null;
}
