/** Who ran a command, as the site needs to know it. */
export interface Caller {
  /** Their Discord user id. */
  id: string;
  /** Whether they hold the role Patreon gives a supporter. */
  supporter: boolean;
}

/** The parts of an interaction this reads, so a test can pass a plain object. */
interface CallerInteraction {
  user: { id: string };
  member?: unknown;
}

/** A member discord.js has cached has a role manager; one it hasn't has a plain list of ids. */
function roleIds(member: unknown): string[] {
  const roles = (member as { roles?: string[] | { cache: Map<string, unknown> } } | null | undefined)?.roles;
  if (!roles) return [];
  return Array.isArray(roles) ? roles : [...roles.cache.keys()];
}

export function callerOf(interaction: CallerInteraction): Caller {
  const roleId = process.env.SUPPORTER_ROLE_ID;
  return {
    id: interaction.user.id,
    supporter: Boolean(roleId) && roleIds(interaction.member).includes(roleId!),
  };
}
