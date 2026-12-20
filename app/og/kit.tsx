import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { CSSProperties, ReactElement, ReactNode } from "react";
import { gameIconUrl } from "@/app/components/GameIcon";
import type { PerformanceGrade } from "@/lib/constants";
import { GOLD_WORDMARK_SRC, WORDMARK } from "@/lib/wordmark";

// What the share images are drawn with. Their renderer (Satori) has no CSS engine: it
// can't read a custom property, load a stylesheet or measure text. So the tokens are
// repeated here as hex, the forged marks are redrawn from GradeStamp and ForgeHammer, and
// type is sized from a table of letter widths. kit.test.ts checks the hex against
// globals.css.

export const OG_SIZE = { width: 1200, height: 630 } as const;

/** The space around a card, and what is left inside it. */
export const PAD = 48;
export const CONTENT_WIDTH = OG_SIZE.width - PAD * 2;

/** The dark theme's tokens, by name. */
export const TOKENS_HEX = {
  stage: "#0b0c10",
  "stage-foreground": "#f5f4f0",
  "stage-muted": "#cfcfd6",
  "muted-foreground": "#8b8f99",
  primary: "#f3ba25",
  "status-good": "#43c251",
  "status-bad": "#f14d4c",
  "status-info": "#4ba3f7",
  "tier-artifact": "#ffb900",
  "tier-legendary": "#ff8904",
  "tier-epic": "#c27aff",
  "tier-rare": "#51a2ff",
  "tier-uncommon": "#05df72",
  "tier-common": "#99a1af",
  "forge-hi": "#fff6cf",
  "forge-mid": "#efb428",
  "forge-lo": "#7a4d0c",
  "silver-hi": "#ffffff",
  "silver-mid": "#b9bcc8",
  "silver-lo": "#555866",
  "bronze-hi": "#ffe2c4",
  "bronze-mid": "#c9792f",
  "bronze-lo": "#5a2f0c",
  "iron-hi": "#b4b4bd",
  "iron-mid": "#6a6a75",
  "iron-lo": "#2c2c33",
} as const;

const INK = TOKENS_HEX;

/** One step up from the stage, and see-through, so the glow behind it still shows. */
export const PANEL = "rgba(255, 255, 255, 0.055)";

type Metal = "forge" | "silver" | "bronze" | "iron";

// ─── Type ──────────────────────────────────────────────────────────────

const DISPLAY = { fontFamily: "Archivo", fontWeight: 800, fontStyle: "italic" } as const;

const FONT_FILES = [
  { name: "Archivo", file: "Archivo-ExtraBoldItalic.ttf", weight: 800, style: "italic" },
  { name: "Geist", file: "Geist-Medium.ttf", weight: 500, style: "normal" },
  { name: "Geist", file: "Geist-SemiBold.ttf", weight: 600, style: "normal" },
] as const;

type Fonts = NonNullable<ConstructorParameters<typeof ImageResponse>[1]>["fonts"];

let fonts: Promise<Fonts> | undefined;

/** Read once. If they can't be read the card is drawn in the renderer's own font. */
function loadFonts(): Promise<Fonts> {
  fonts ??= Promise.all(
    FONT_FILES.map(async ({ name, file, weight, style }) => ({
      name,
      weight,
      style,
      data: await readFile(join(process.cwd(), "app/og/fonts", file)),
    })),
  ).catch(() => {
    fonts = undefined;
    return undefined;
  });
  return fonts;
}

/** How wide a line is, in ems: a little over the true width in either face. */
export function emWidth(text: string): number {
  let width = 0;
  for (const char of text) {
    if (/[\s.,'’!ijlI:;()|·]/.test(char)) width += 0.31;
    else if (/[frt-]/.test(char)) width += 0.43;
    else if (/[mwMW%]/.test(char)) width += 0.97;
    else if (/[A-ZÀ-ÞА-Я]/.test(char)) width += 0.77;
    else if (char >= "⺀") width += 1;
    else width += 0.63;
  }
  return width;
}

/** The size, up to `max`, at which a line fits. */
export function fitSize(text: string, max: number, width: number, min = 24): number {
  return Math.max(min, Math.min(max, Math.floor(width / Math.max(1, emWidth(text)))));
}

const ONE_LINE = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } as const;

/** A poster line, as large as fits on one line. */
export function Poster({
  children,
  max,
  width = CONTENT_WIDTH,
  color = INK["stage-foreground"],
}: {
  children: string;
  max: number;
  width?: number;
  color?: string;
}) {
  const fontSize = fitSize(children, max, width);
  return (
    <div
      style={{
        ...DISPLAY,
        ...ONE_LINE,
        display: "block",
        maxWidth: width,
        // The slant leans out of the box, and what leans out is cut off.
        paddingRight: fontSize * 0.08,
        color,
        fontSize,
        lineHeight: 1.12,
        letterSpacing: "-0.035em",
      }}
    >
      {children}
    </div>
  );
}

/** A number at full scale with its unit under the right edge, both no wider than `width`. */
export function Stat({ value, unit, size, width }: { value: string; unit: string; size: number; width: number }) {
  const fontSize = fitSize(value, size, width);
  const unitSize = fitSize(unit, Math.max(24, size * 0.17), width, 18);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
      <div style={{ ...DISPLAY, display: "flex", fontSize, lineHeight: 0.86, paddingRight: fontSize * 0.02 }}>
        {value}
      </div>
      <div style={{ display: "flex", marginTop: 8, fontSize: unitSize, lineHeight: 1, whiteSpace: "nowrap" }}>
        {unit}
      </div>
    </div>
  );
}

// ─── Forged marks ──────────────────────────────────────────────────────

function metalStops(metal: Metal): string {
  return (
    `<stop stop-color="${INK[`${metal}-hi`]}"/>` +
    `<stop offset=".45" stop-color="${INK[`${metal}-mid`]}"/>` +
    `<stop offset="1" stop-color="${INK[`${metal}-lo`]}"/>`
  );
}

/** `color-mix(… , black)`, as --metal-side and --metal-ink are made. */
function darker(hex: string, keep: number): string {
  const channel = (at: number) => Math.round(parseInt(hex.slice(at, at + 2), 16) * keep);
  return `rgb(${channel(1)},${channel(3)},${channel(5)})`;
}

function svgSrc(width: number, height: number, body: string): string {
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${body}</svg>`,
  )}`;
}

const gradient = (id: string, metal: Metal) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${metalStops(metal)}</linearGradient>`;

const GRADE_METAL: Record<PerformanceGrade, Metal> = {
  S: "forge",
  A: "forge",
  B: "silver",
  C: "bronze",
  D: "iron",
};

/** The edge only an S has. Same teeth as GradeStamp. */
function milledEdge(cx: number, cy: number): string {
  const teeth = 28;
  const points = Array.from({ length: teeth * 4 }, (_, i) => {
    const radius = i % 4 < 2 ? 54 : 49;
    const angle = (i / (teeth * 4)) * Math.PI * 2;
    return `${(cx + radius * Math.cos(angle)).toFixed(1)} ${(cy + radius * Math.sin(angle)).toFixed(1)}`;
  });
  return `<path d="M${points.join("L")}Z"/>`;
}

/** GradeStamp. The letter is text on top of the coin, because an SVG image can't use our font. */
export function Coin({ grade, size, tilt = 8, style }: { grade: PerformanceGrade; size: number; tilt?: number; style?: CSSProperties }) {
  const metal = GRADE_METAL[grade];
  const lo = INK[`${metal}-lo`];
  const coin = (cx: number, cy: number) =>
    grade === "S" ? milledEdge(cx, cy) : `<circle cx="${cx}" cy="${cy}" r="50"/>`;
  const src = svgSrc(
    120,
    122,
    `<defs>${gradient("face", metal)}</defs>` +
      `<g fill="${darker(lo, 0.75)}">${coin(63, 65)}</g>` +
      `<g fill="url(#face)" stroke="${INK[`${metal}-hi`]}" stroke-width="2">${coin(56, 56)}</g>` +
      `<circle cx="56" cy="56" r="40" fill="none" stroke="${darker(lo, 0.75)}" stroke-width="2" opacity=".55"/>`,
  );
  const unit = size / 120;
  return (
    <div style={{ display: "flex", position: "relative", width: size, height: unit * 122, transform: `rotate(${tilt}deg)`, ...style }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} width={size} height={unit * 122} alt="" />
      <div
        style={{
          ...DISPLAY,
          position: "absolute",
          left: 0,
          top: 0,
          width: unit * 109,
          height: unit * 111,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: unit * 60,
          lineHeight: 1,
          color: darker(lo, 0.5),
        }}
      >
        {grade}
      </div>
    </div>
  );
}

const HAMMER_SRC = svgSrc(
  140,
  140,
  `<defs>${gradient("head", "forge")}${gradient("shaft", "silver")}</defs>` +
    `<g transform="rotate(-38 70 70)" stroke-width="2">` +
    `<rect x="66" y="56" width="16" height="78" rx="5" fill="${darker(INK["forge-lo"], 0.75)}"/>` +
    `<rect x="60" y="52" width="16" height="78" rx="5" fill="url(#shaft)" stroke="${INK["silver-hi"]}"/>` +
    `<rect x="26" y="20" width="96" height="46" rx="8" fill="${darker(INK["forge-lo"], 0.75)}"/>` +
    `<rect x="18" y="12" width="96" height="46" rx="8" fill="url(#head)" stroke="${INK["forge-hi"]}"/>` +
    `</g>`,
);

/** ForgeHammer. */
export function Hammer({ size, tilt = 0, style }: { size: number; tilt?: number; style?: CSSProperties }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={HAMMER_SRC} width={size} height={size} alt="" style={{ transform: `rotate(${tilt}deg)`, ...style }} />
  );
}

/** The hammer and the name. */
export function Brand({ height = 30 }: { height?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: height * 0.4 }}>
      <Hammer size={height * 1.5} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={GOLD_WORDMARK_SRC} width={(height * WORDMARK.width) / WORDMARK.height} height={height} alt="" />
    </div>
  );
}

// ─── From the game ─────────────────────────────────────────────────────

const iconCache = new Map<string, string>();

/**
 * The icons a card needs, as data the renderer can draw. One that doesn't load in time is
 * left out, and its slot is drawn empty: a missing picture never costs anyone their card.
 */
export async function loadIcons(names: Iterable<string>): Promise<ReadonlyMap<string, string>> {
  await Promise.all(
    [...new Set(names)]
      .filter((name) => !iconCache.has(name))
      .map(async (name) => {
        try {
          const res = await fetch(gameIconUrl(name, "large"), { signal: AbortSignal.timeout(2500) });
          // Kept for as long as the server runs, so only ever a picture.
          if (!res.ok || res.headers.get("content-type") !== "image/jpeg") return;
          const jpeg = Buffer.from(await res.arrayBuffer());
          iconCache.set(name, `data:image/jpeg;base64,${jpeg.toString("base64")}`);
        } catch {
          // Drawn empty.
        }
      }),
  );
  return iconCache;
}

export function classIcon(className: string): string {
  return `classicon_${className.toLowerCase()}`;
}

/** GameSlot: gold when lit, iron at rest. */
export function Slot({ src, size, lit = false, style }: { src: string | undefined; size: number; lit?: boolean; style?: CSSProperties }) {
  const metal = lit ? "forge" : "iron";
  const frame = Math.max(2, Math.round(size * 0.06));
  const inner = size - frame * 2;
  return (
    <div
      style={{
        display: "flex",
        flexShrink: 0,
        width: size,
        height: size,
        padding: frame,
        borderRadius: size * 0.16,
        background: `linear-gradient(145deg, ${INK[`${metal}-hi`]}, ${INK[`${metal}-mid`]} 40%, ${INK[`${metal}-lo`]})`,
        ...style,
      }}
    >
      <div style={{ display: "flex", width: inner, height: inner, borderRadius: size * 0.1, overflow: "hidden", background: INK.stage }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src && <img src={src} width={inner} height={inner} alt="" />}
      </div>
    </div>
  );
}

// ─── The card ──────────────────────────────────────────────────────────

/** The stage, lit from the top right in `glow`, with the coals of the forge along the foot. */
export function Frame({ glow = INK.primary, children }: { glow?: string; children: ReactNode }) {
  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        ...OG_SIZE,
        padding: `40px ${PAD}px`,
        backgroundColor: INK.stage,
        backgroundImage: [
          `radial-gradient(circle at 92% -10%, ${glow}38, ${glow}00 55%)`,
          `radial-gradient(circle at 30% 135%, ${INK.primary}30, ${INK.primary}00 50%)`,
        ].join(", "),
        color: INK["stage-foreground"],
        fontFamily: "Geist",
        fontWeight: 500,
      }}
    >
      {children}
    </div>
  );
}

/**
 * Draws the card to the end before answering. An `ImageResponse` draws as it streams, so
 * something that can't be drawn would otherwise reach Discord as a broken image, after the
 * route's own fallback could have caught it.
 */
export async function renderCard(card: ReactElement, headers?: Record<string, string>): Promise<Response> {
  const image = new ImageResponse(card, { ...OG_SIZE, fonts: await loadFonts(), headers });
  return new Response(await image.arrayBuffer(), { headers: image.headers });
}
