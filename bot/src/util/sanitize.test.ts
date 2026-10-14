// D-10: nothing that can ping a person (Discord or GitHub) may reach a public
// issue. Direct behavioral tests of the sanitiser, independent of fileFeedback.

import { describe, expect, it } from "vitest";
import { sanitizeForPublic } from "./sanitize.js";

const ZWSP = "​";

describe("sanitizeForPublic (D-10)", () => {
  it("turns user, nickname-user, role and channel mention tokens into plain text with no ids left", () => {
    const out = sanitizeForPublic("hi <@123456789012345678> <@!123456789012345678> <@&223456789012345678> in <#323456789012345678>");
    expect(out).toBe("hi @member @member @role in #channel");
    expect(out).not.toMatch(/\d{17,}/);
  });

  it("neutralises @everyone and @here so neither platform sees a mention", () => {
    const out = sanitizeForPublic("@everyone and @here look");
    expect(out).not.toContain("@everyone");
    expect(out).not.toContain("@here");
    expect(out).toContain(`@${ZWSP}everyone`);
    expect(out).toContain(`@${ZWSP}here`);
  });

  it("neutralises a GitHub @handle (including hyphenated) but leaves the visible text intact", () => {
    const out = sanitizeForPublic("cc @alexandermayes and @some-user please");
    expect(out).not.toMatch(/@[A-Za-z0-9]/);
    expect(out.replaceAll(ZWSP, "")).toBe("cc @alexandermayes and @some-user please");
  });

  it("does not re-expose a mention hidden behind the placeholder rewrite (@member stays a single safe token)", () => {
    const out = sanitizeForPublic("<@123456789012345678>@everyone");
    expect(out.startsWith("@member")).toBe(true);
    expect(out).not.toContain("@everyone");
  });

  it("leaves plain text, emails-free prose and urls unchanged apart from trimming", () => {
    expect(sanitizeForPublic("  Healer tab shows 0 HPS  ")).toBe("Healer tab shows 0 HPS");
    expect(sanitizeForPublic("see https://parseforge.gg/analyze/abc#fight=3")).toBe(
      "see https://parseforge.gg/analyze/abc#fight=3",
    );
  });

  it("is safe on the empty string and stays mention-free (visually identical) when applied twice", () => {
    expect(sanitizeForPublic("")).toBe("");
    const twice = sanitizeForPublic(sanitizeForPublic("@everyone <@123456789012345678>"));
    expect(twice).not.toContain("@everyone");
    expect(twice.replaceAll(ZWSP, "")).toBe("@everyone @member");
  });
});
