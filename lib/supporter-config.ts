import discordRoles from "./discord-roles.json";

/** Where people pay. Empty until there is a Patreon page, and until then nothing links to one. */
export function patreonUrl(): string {
  return process.env.NEXT_PUBLIC_PATREON_URL ?? "";
}

export interface SupporterConfig {
  clientId: string;
  clientSecret: string;
  botToken: string;
  guildId: string;
  /** The Discord role Patreon gives a member and takes away again. */
  roleId: string;
}

/**
 * What signing in needs. Null until all of it is set, and then there are no
 * supporters: no sign-in, no share of the quota kept back, and nothing on the
 * site that offers either.
 */
export function supporterConfig(): SupporterConfig | null {
  const clientId = process.env.DISCORD_CLIENT_ID;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;
  const botToken = process.env.DISCORD_BOT_TOKEN;
  const roleId = process.env.SUPPORTER_ROLE_ID;
  if (!patreonUrl() || !clientId || !clientSecret || !botToken || !roleId) return null;
  return { clientId, clientSecret, botToken, roleId, guildId: discordRoles.guildId };
}

export function supporterTierOn(): boolean {
  return supporterConfig() !== null;
}
