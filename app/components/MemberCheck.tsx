"use client";

import { useMe } from "@/lib/use-member";

/** Draws nothing. Once a visit, it has the server look again at whether someone signed in is still a supporter. */
export default function MemberCheck() {
  useMe();
  return null;
}
