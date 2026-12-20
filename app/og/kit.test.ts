import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CLASS_COLORS, CLASS_COLORS_HEX, percentileColor } from "@/lib/constants";
import { emWidth, fitSize, TOKENS_HEX } from "./kit";

const css = readFileSync("app/globals.css", "utf8");
const block = (selector: string) => css.slice(css.indexOf(`\n${selector} {`)).split("\n}")[0];
const root = block(":root");
const dark = block(".dark");

/** A token as the dark theme has it, which is the light theme's value where the two agree. */
function token(name: string): string {
  const find = (from: string) => new RegExp(`--${name}:\\s*([^;]+);`).exec(from)?.[1];
  const value = find(dark) ?? find(root);
  if (!value) throw new Error(`--${name} is not in globals.css`);
  return value;
}

function oklchToRgb(value: string): number[] {
  const [l, c, h] = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/.exec(value)!.slice(1).map(Number);
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ].map((x) => {
    const clipped = Math.min(1, Math.max(0, x));
    return 255 * (clipped <= 0.0031308 ? 12.92 * clipped : 1.055 * clipped ** (1 / 2.4) - 0.055);
  });
}

const hexToRgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

describe("the share images' colours", () => {
  it.each(Object.entries(TOKENS_HEX))("%s is the dark theme's", (name, hex) => {
    const [want, got] = [oklchToRgb(token(name)), hexToRgb(hex)];
    want.forEach((channel, i) => expect(Math.abs(channel - got[i]), `${name} ${hex}`).toBeLessThanOrEqual(2));
  });

  it.each(Object.entries(CLASS_COLORS_HEX))("%s is the dark theme's", (className, hex) => {
    const name = /--([\w-]+)/.exec(CLASS_COLORS[className])![1];
    expect(hex.toLowerCase()).toBe(token(name));
  });

  it("has every colour a percentile can be", () => {
    for (let p = 0; p <= 100; p++) expect(TOKENS_HEX).toHaveProperty(percentileColor(p).replace("text-", ""));
  });
});

describe("fitSize", () => {
  it("shrinks a long line until it fits, and leaves a short one alone", () => {
    expect(fitSize("Onyxia", 92, 740)).toBe(92);
    const size = fitSize("Kael'thas Sunstrider the Third", 92, 600);
    expect(size).toBeLessThan(92);
    expect(size * emWidth("Kael'thas Sunstrider the Third")).toBeLessThanOrEqual(600);
  });

  it("stops at the smallest size that can be read", () => {
    expect(fitSize("x".repeat(400), 92, 300)).toBe(24);
  });
});
