import { fitWinners } from "@/lib/awards-engine";
import { CLASS_COLORS_HEX, percentileColor, type PerformanceGrade } from "@/lib/constants";
import { getGameVersion } from "@/lib/game-versions";
import { outcomeText } from "@/lib/pull-label";
import { reportHeadline } from "@/lib/report-title";
import { formatFightTime, formatOrdinal, spacedName } from "@/lib/utils";
import type { AnalysisResult, AwardRow, AwardsResult, ReportMeta } from "@/lib/wcl-types";
import {
  Brand,
  Coin,
  CONTENT_WIDTH,
  classIcon,
  emWidth,
  fitSize,
  ForgeHammer,
  Frame,
  PANEL,
  Poster,
  Slot,
  Stat,
  TOKENS_HEX as INK,
} from "./kit";

type Icons = ReadonlyMap<string, string>;
type Outcome = { kill: boolean; bossPercentage: number } | null;

const classHex = (className: string) => CLASS_COLORS_HEX[className] ?? INK["stage-foreground"];

/** The same strings as the awards and the raid view. */
function formatNumber(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return Math.round(n).toString();
}

/** "Kill in 5:46", "Wipe at 26.1% in 7:12", or just the length when the log didn't say. */
function Outcome({ outcome, duration, size }: { outcome: Outcome; duration: number; size: number }) {
  if (!outcome && !(duration > 0)) return null;
  const color = outcome?.kill ? INK["status-good"] : INK["status-bad"];
  return (
    <div style={{ display: "flex", alignItems: "center", gap: size * 0.5, fontSize: size, lineHeight: 1 }}>
      {outcome && (
        <div
          style={{
            display: "flex",
            padding: `${size * 0.26}px ${size * 0.6}px`,
            borderRadius: size,
            fontWeight: 600,
            color,
            background: `${color}26`,
          }}
        >
          {outcomeText(outcome)}
        </div>
      )}
      {duration > 0 && <div style={{ display: "flex" }}>{formatFightTime(duration)}</div>}
    </div>
  );
}

// ─── Raid awards ───────────────────────────────────────────────────────

const GAP = 16;
const TILE_PAD = 18;

/** What each part of Best Prepared's stat is, as the slots on the card. */
const PREP_ICONS: [part: string, icon: string][] = [
  ["flask", "inv_alchemy_endlessflask_06"],
  ["food", "inv_misc_food_15"],
  ["weapon", "inv_stone_sharpeningstone_01"],
  ["enchants", "inv_enchant_formulasuperior_01"],
];

const prepIcons = (stat: string) => PREP_ICONS.filter(([part]) => stat.includes(part)).map(([, icon]) => icon);

export function awardIcons({ awards }: AwardsResult): string[] {
  return awards.flatMap((a) => [a.gameIcon, ...(a.id === "best-prepared" ? prepIcons(a.stat) : [])]);
}

/** Units that read well in a row of the raid view and too short under a number this size. */
const UNITS: Record<string, string> = {
  dps: "DPS",
  hps: "HPS",
  in: "into the pull",
  active: "of the pull active",
  taken: "damage taken",
  "no weapon enhancement": "no weapon buff",
};

/**
 * The number in an award's stat, and what it counts. "2:31 in" has one already. "no flask"
 * doesn't, so the raiders are counted: 9 with no flask.
 */
export function awardNumber({
  stat,
  winners,
  extraWinnerCount,
}: Pick<AwardRow, "stat" | "winners" | "extraWinnerCount">): { value: string; unit: string } {
  // "ilvl 110 · 899 dps" leads with what it was done in. The number goes first here.
  const [first, second] = stat.split(" · ");
  const parts = second && !/^\d/.test(first) ? [second, first] : [first, second];
  const match = /^(\d[\d.,:]*[KM%]?) (.+)$/.exec(parts[0]);
  if (!match) {
    return { value: String(winners.length + extraWinnerCount), unit: `with ${UNITS[stat] ?? stat}` };
  }
  return { value: match[1], unit: [UNITS[match[2]] ?? match[2], parts[1]].filter(Boolean).join(", ") };
}

function AwardStat({ award, icons, width }: { award: AwardRow; icons: Icons; width: number }) {
  if (award.id !== "best-prepared") return <Stat {...awardNumber(award)} size={66} width={width} />;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 12 }}>
      <div style={{ display: "flex", gap: 6 }}>
        {prepIcons(award.stat).map((icon) => (
          <Slot key={icon} src={icons.get(icon)} size={46} lit />
        ))}
      </div>
      <div style={{ display: "flex", fontSize: 24, lineHeight: 1 }}>nothing missing</div>
    </div>
  );
}

function AwardNames({ award, width, size }: { award: AwardRow; width: number; size: number }) {
  // fitWinners counts letters, and a letter of a name is a little over half as wide as it's tall.
  const { winners, extraWinnerCount } = fitWinners(award, Math.floor(width / (size * 0.58)));
  const extra = extraWinnerCount > 0 ? `+${extraWinnerCount}` : "";
  const line = `${winners.map((w) => w.name).join(", ")} ${extra}`;
  return (
    <div
      style={{
        display: "flex",
        fontSize: fitSize(line, size, width, 20),
        fontWeight: 600,
        lineHeight: 1.25,
        whiteSpace: "nowrap",
        overflow: "hidden",
      }}
    >
      {winners.map((w, i) => (
        <div key={w.sourceId} style={{ display: "flex", color: classHex(w.className) }}>
          {w.name}
          {i < winners.length - 1 && <div style={{ color: INK["stage-muted"], marginRight: 8 }}>,</div>}
        </div>
      ))}
      {extra && <div style={{ marginLeft: 10, color: INK["stage-muted"] }}>{extra}</div>}
    </div>
  );
}

/** One award. With a row to itself it's laid out along the row. */
function AwardTile({ award, icons, width }: { award: AwardRow; icons: Icons; width: number }) {
  const along = width === CONTENT_WIDTH;
  const slot = along ? 96 : 82;
  const inner = width - TILE_PAD * 2;
  const statWidth = along ? 330 : inner - slot - 14;
  const textWidth = along ? inner - slot - statWidth - 48 : inner;
  // One winner lights their tile, as one raider lights the stage.
  const glow = award.winners.length === 1 ? classHex(award.winners[0].className) : null;

  const icon = <Slot src={icons.get(award.gameIcon)} size={slot} lit={award.tone === "praise"} />;
  const stat = <AwardStat award={award} icons={icons} width={statWidth} />;
  const words = (
    <div style={{ display: "flex", flexDirection: "column", width: textWidth }}>
      <Poster max={along ? 42 : 32} width={textWidth}>
        {award.title}
      </Poster>
      <AwardNames award={award} width={textWidth} size={along ? 36 : 30} />
    </div>
  );

  return (
    <div
      style={{
        display: "flex",
        flexDirection: along ? "row" : "column",
        alignItems: along ? "center" : "stretch",
        justifyContent: "space-between",
        flexGrow: 1,
        width,
        padding: TILE_PAD,
        borderRadius: 24,
        backgroundColor: PANEL,
        ...(glow && { backgroundImage: `radial-gradient(circle at 100% 0%, ${glow}40, ${glow}00 65%)` }),
      }}
    >
      {/* No fragments: the renderer draws one as a box of its own. */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: along ? "center" : "flex-start", gap: 24 }}>
        {icon}
        {along ? words : stat}
      </div>
      {along ? stat : words}
    </div>
  );
}

/** Three get a row each. Four or more share two rows, and the fewer, wider ones go on top. */
export function awardRows<T>(awards: readonly T[]): T[][] {
  if (awards.length <= 3) return awards.map((award) => [award]);
  const top = Math.floor(awards.length / 2);
  return [awards.slice(0, top), awards.slice(top)];
}

export function AwardsCard({ awards, duration, icons }: { awards: AwardsResult; duration: number; icons: Icons }) {
  return (
    <Frame>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: -6 }}>
        <Poster max={92} width={awards.outcome && !awards.outcome.kill ? 630 : 740}>
          {awards.encounterName || "Raid awards"}
        </Poster>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 14 }}>
          <Brand />
          <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 26, lineHeight: 1 }}>
            {awards.encounterName && <div style={{ display: "flex", color: INK["stage-muted"] }}>Raid awards</div>}
            <Outcome outcome={awards.outcome} duration={duration} size={26} />
          </div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, gap: GAP, marginTop: 18 }}>
        {awardRows(awards.awards).map((row, i) => (
          <div key={i} style={{ display: "flex", flexGrow: 1, gap: GAP }}>
            {row.map((award) => (
              <AwardTile
                key={award.id}
                award={award}
                icons={icons}
                width={(CONTENT_WIDTH - GAP * (row.length - 1)) / row.length}
              />
            ))}
          </div>
        ))}
      </div>
    </Frame>
  );
}

// ─── One raider ────────────────────────────────────────────────────────

/** You against them: blue and grey, as everywhere on the site. */
function Bar({ label, value, share, you = false }: { label: string; value: string; share: number; you?: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, lineHeight: 1 }}>
        <div style={{ display: "flex", color: you ? INK["stage-foreground"] : INK["stage-muted"] }}>{label}</div>
        <div style={{ display: "flex", fontWeight: 600 }}>{value}</div>
      </div>
      <div style={{ display: "flex", height: 20, borderRadius: 10, background: "rgba(255, 255, 255, 0.1)" }}>
        <div
          style={{
            width: `${Math.max(3, Math.min(100, share * 100))}%`,
            height: 20,
            borderRadius: 10,
            background: you ? INK["status-info"] : INK["muted-foreground"],
          }}
        />
      </div>
    </div>
  );
}

export function playerIcons(data: AnalysisResult): string[] {
  return [classIcon(data.playerClass)];
}

export function PlayerCard({ data, outcome, icons }: { data: AnalysisResult; outcome: Outcome; icons: Icons }) {
  const color = classHex(data.playerClass);
  const who = `${spacedName(data.playerSpec)} ${spacedName(data.playerClass)}`;
  const healer = data.playerRole === "healer";
  const dps = data.dps?.playerDps ?? 0;
  const value = formatNumber(dps);
  // Null when Warcraft Logs has not ranked the parse. Never shown as a zero.
  const percentile = data.dps?.percentile ?? null;
  const tier = percentileColor(percentile ?? 0).replace("text-", "") as keyof typeof INK;
  const { overallGrade: grade, overallScore: score } = data.metricPercentiles ?? {};
  const median = data.dps?.sampleSize > 0 ? data.dps.medianDps : 0;
  const scale = Math.max(dps, median);

  // D-10 receipts: who the raider is compared with, and one line of proof. Both come from
  // the engine's own numbers (data.healer, metricPercentiles), never a second sum.
  const compared =
    data.topPlayersCount > 1
      ? `vs top ${data.topPlayersCount} ${who}s`
      : data.topPlayersCount === 1
        ? `vs #1 ${data.topPlayerName}`
        : getGameVersion(data.gameVersion).label;
  const activeTime = data.metricPercentiles?.metrics?.find((m) => m.metric === "activeTime");
  const proof = healer
    ? data.healer?.hasHealing
      ? `${formatNumber(data.healer.effectiveHps)} effective HPS, ${Math.round(data.healer.overhealPercent)}% overheal`
      : null
    : activeTime
      ? `Active time ${activeTime.percentile}%, ${activeTime.playerValue} casts a minute`
      : null;

  return (
    <Frame glow={color}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 28 }}>
          <div style={{ display: "flex", maxWidth: 420, whiteSpace: "nowrap", overflow: "hidden" }}>{data.encounterName}</div>
          <Outcome outcome={outcome} duration={data.fightDuration} size={26} />
        </div>
        <Brand />
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 24, marginTop: 24 }}>
        <Slot src={icons.get(classIcon(data.playerClass))} size={112} lit />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <Poster max={88} width={CONTENT_WIDTH - 136} color={color}>
            {data.playerName}
          </Poster>
          <div style={{ display: "flex", fontSize: 32, lineHeight: 1.1, color: INK["stage-muted"] }}>{who}</div>
        </div>
      </div>

      <div style={{ display: "flex", flexGrow: 1, alignItems: "center", justifyContent: "space-between", gap: 44 }}>
        <Stat value={value} unit={healer ? "HPS" : "DPS"} size={196} width={385} />
        {grade && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
            <Coin grade={grade as PerformanceGrade} size={178} />
            <div style={{ display: "flex", fontSize: 24, lineHeight: 1, color: INK["stage-muted"] }}>
              {`Prep and play: ${score ?? 0}%`}
            </div>
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", flexShrink: 0, width: 420, gap: 24 }}>
          {percentile === null ? (
            <div style={{ display: "flex", fontSize: 32, lineHeight: 1, color: INK["stage-muted"] }}>Not ranked</div>
          ) : (
            <div style={{ display: "flex", fontSize: 38, fontWeight: 600, lineHeight: 1, color: INK[tier] }}>
              {`${formatOrdinal(percentile)} percentile`}
            </div>
          )}
          {median > 0 && <Bar you label="You" value={value} share={dps / scale} />}
          {median > 0 && (
            <Bar label={`Top ${data.dps.sampleSize} median`} value={formatNumber(median)} share={median / scale} />
          )}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 32,
          fontSize: fitSize([compared, proof].join("   "), 26, CONTENT_WIDTH - 32, 20),
          lineHeight: 1,
          whiteSpace: "nowrap",
          color: INK["stage-muted"],
        }}
      >
        <div style={{ display: "flex" }}>{compared}</div>
        {proof && <div style={{ display: "flex" }}>{proof}</div>}
      </div>
    </Frame>
  );
}

// ─── A whole report ────────────────────────────────────────────────────

/** The raid frames, for a raid of up to `raid`. 40 is the biggest there is. */
const FRAMES = [
  { raid: 10, columns: 5, slot: 88 },
  { raid: 25, columns: 5, slot: 76 },
  { raid: 30, columns: 6, slot: 70 },
  { raid: 40, columns: 8, slot: 54 },
];

function raidClasses(meta: ReportMeta): string[] {
  return meta.players
    .map((p) => p.type)
    .filter((type) => type in CLASS_COLORS_HEX)
    .sort();
}

export function reportIcons(meta: ReportMeta | null): string[] {
  return meta ? raidClasses(meta).map(classIcon) : [];
}

/** "2 bosses down, 8 wipes" */
export function reportScore({ fights }: Pick<ReportMeta, "fights">): string {
  const down = new Set(fights.filter((f) => f.kill).map((f) => f.encounterID)).size;
  const wipes = fights.filter((f) => !f.kill).length;
  const count = (n: number, one: string, many: string) => (n > 0 ? `${n} ${n === 1 ? one : many}` : null);
  return [count(down, "boss down", "bosses down"), count(wipes, "wipe", "wipes")].filter(Boolean).join(", ");
}

/** The headline on up to three lines, as large as its longest word and its length allow. */
function Headline({ children, width }: { children: string; width: number }) {
  const longest = children.split(/\s+/).reduce((a, b) => (emWidth(b) > emWidth(a) ? b : a), "");
  const fontSize = Math.min(fitSize(longest, 128, width, 40), Math.floor((width * 2.5) / Math.max(1, emWidth(children))));
  return (
    <div
      style={{
        display: "block",
        width,
        fontFamily: "Archivo",
        fontWeight: 800,
        fontStyle: "italic",
        fontSize: Math.max(40, fontSize),
        lineHeight: 0.98,
        letterSpacing: "-0.035em",
        lineClamp: 3,
      }}
    >
      {children}
    </div>
  );
}

export function ReportCard({ meta, icons }: { meta: ReportMeta; icons: Icons }) {
  const headline = reportHeadline(meta);
  const where = [meta.zone, getGameVersion(meta.gameVersion).label]
    .filter((part, i, all) => part && part !== headline && all.indexOf(part) === i)
    .join(", ");
  const raid = raidClasses(meta);
  const { raid: most, columns, slot } = FRAMES.find((f) => raid.length <= f.raid) ?? FRAMES[FRAMES.length - 1];
  const shown = raid.slice(0, most);
  const gap = 12;
  const framesWidth = shown.length > 0 ? columns * slot + (columns - 1) * gap : 0;
  const textWidth = CONTENT_WIDTH - (framesWidth ? framesWidth + 56 : 0);
  const score = reportScore(meta);

  return (
    <Frame>
      <div style={{ display: "flex", flexGrow: 1, justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: textWidth }}>
          <Brand height={34} />
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <Headline width={textWidth}>{headline}</Headline>
            {where && <div style={{ display: "flex", fontSize: 32, lineHeight: 1.1, color: INK["stage-muted"] }}>{where}</div>}
          </div>
          <div style={{ display: "flex", fontSize: 32, fontWeight: 600, lineHeight: 1 }}>{score}</div>
        </div>
        {shown.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 20 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap, width: framesWidth }}>
              {shown.map((className, i) => (
                <Slot key={i} src={icons.get(classIcon(className))} size={slot} />
              ))}
            </div>
            <div style={{ display: "flex", fontSize: 26, lineHeight: 1, color: INK["stage-muted"] }}>
              {`${meta.players.length} ${meta.players.length === 1 ? "raider" : "raiders"}`}
            </div>
          </div>
        )}
      </div>
    </Frame>
  );
}

// ─── The site itself ───────────────────────────────────────────────────

const GAMES = [
  ["inv_misc_head_dragon_01", "WoW Forever"],
  ["spell_arcane_portalshattrath", "TBC"],
  ["inv_hammer_unique_sulfuras", "Classic"],
] as const;

export const SITE_ICONS = GAMES.map(([icon]) => icon);

/** The top of the home page: for every page without a card of its own, and for a report that can't be read. */
export function SiteCard({ icons }: { icons: Icons }) {
  return (
    <Frame>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Brand height={36} />
        <div style={{ display: "flex", alignItems: "center", gap: 28, fontSize: 28 }}>
          {GAMES.map(([icon, label]) => (
            <div key={icon} style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <Slot src={icons.get(icon)} size={48} />
              {label}
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flexGrow: 1 }}>
        <Poster ours max={138}>Paste a log &</Poster>
        <div style={{ display: "flex", marginTop: -26 }}>
          <Poster ours max={138}>fix your parse.</Poster>
        </div>
      </div>
      {/* In the gutters beside the line, so they never cover a letter. */}
      <Coin grade="S" size={140} tilt={-6} style={{ position: "absolute", left: 24, top: 132 }} />
      <ForgeHammer size={136} style={{ position: "absolute", right: 8, bottom: 104 }} />
      <div style={{ display: "flex", justifyContent: "center", fontSize: 32, lineHeight: 1, color: INK["stage-muted"] }}>
        See your raid next to the top players, and what to change.
      </div>
    </Frame>
  );
}
