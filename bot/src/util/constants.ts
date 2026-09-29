export const PARSEFORGE_GOLD = 0xf5a623;

export const CLASS_COLORS: Record<string, number> = {
  "Death Knight": 0xc41e3a,
  "Demon Hunter": 0xa330c9,
  Druid: 0xff7c0a,
  Evoker: 0x33937f,
  Hunter: 0xaad372,
  Mage: 0x3fc7eb,
  Monk: 0x00ff98,
  Paladin: 0xf48cba,
  Priest: 0xffffff,
  Rogue: 0xfff468,
  Shaman: 0x0070dd,
  Warlock: 0x8788ee,
  Warrior: 0xc69b6d,
};

export const ROLE_EMOJI: Record<string, string> = {
  Tank: "\u{1F6E1}\u{FE0F}",
  Healer: "\u{1F49A}",
  Caster: "\u{1F525}",
  Physical: "\u{2694}\u{FE0F}",
};

// ─── Discord feedback → GitHub loop (D-01/D-03/D-09/D-11) ────────────

/** ParseForge's Discord guild (public id, not a secret). */
export const PARSEFORGE_GUILD_ID = "1552413469301678122";

/** The one role allowed to trigger reaction-based filing (D-09). */
export const DEVELOPER_ROLE_ID = "1553974788224192533";

/** Labels applied to a GitHub issue filed from a bug report. */
export const BUG_LABELS = ["bug", "user-feedback", "discord-source"];

/** Labels applied to a GitHub issue filed from a feature request. */
export const FEATURE_LABELS = ["enhancement", "user-feedback", "discord-source"];
