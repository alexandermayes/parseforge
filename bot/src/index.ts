import "dotenv/config";
import {
  ActivityType,
  Client,
  Events,
  GatewayIntentBits,
  Partials,
  REST,
  Routes,
  type Interaction,
  type Message,
} from "discord.js";
import { handleChatInput, handleLinkMessage, type LinkMessageLike } from "./commands/dispatch.js";
import { COMMAND_DEFINITIONS } from "./commands/definitions.js";
import {
  handleMessageCreate,
  handleReactionAdd,
  warnFeedbackMissingOnce,
  isFeedbackConfigured,
  type FeedbackMessage,
  type ReactionLike,
  type ReactionUserLike,
} from "./feedback.js";
import { scheduleClosureSweep, type ClosureClient } from "./closures.js";
import { scheduleBootBackfill, scheduleDigest, type DigestClient } from "./digest.js";
import { logEvent } from "./util/log.js";
import { handleRoleButton, type RoleButtonInteraction } from "./roles.js";
import { seedHelpArticles } from "./help-kb.js";
import { isStoreConfigured } from "./util/store.js";
import {
  handleHelpReviewReaction,
  type HelpReviewReactionLike,
  type HelpReviewUserLike,
} from "./help-review.js";

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.DISCORD_CLIENT_ID;
// D-05: commands and passive link replies stay off until the developer's
// explicit cutover (plan 05.1-09) — parseforge.gg's interactions route still
// answers every interaction until then.
const commandsEnabled = process.env.COMMANDS_ENABLED === "true";

if (!token) {
  console.error("Missing DISCORD_TOKEN in environment");
  process.exit(1);
}
if (commandsEnabled && !clientId) {
  console.error("Missing DISCORD_CLIENT_ID in environment (required when COMMANDS_ENABLED=true)");
  process.exit(1);
}

async function registerCommands(): Promise<void> {
  const rest = new REST().setToken(token!);
  const guildId = process.env.DISCORD_GUILD_ID;

  const route = guildId
    ? Routes.applicationGuildCommands(clientId!, guildId)
    : Routes.applicationCommands(clientId!);

  const data = await rest.put(route, {
    body: COMMAND_DEFINITIONS.map((c) => c.toJSON()),
  });

  const count = Array.isArray(data) ? data.length : 0;
  logEvent("commands_registered", { count });
  console.log(
    `Registered ${count} commands${guildId ? ` in guild ${guildId}` : " globally"}`,
  );
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMessageReactions,
  ],
  partials: [Partials.Message, Partials.Reaction, Partials.User],
});

client.once(Events.ClientReady, (c) => {
  console.log(`Logged in as ${c.user.tag}`);
  c.user.setActivity("parseforge.gg", { type: ActivityType.Playing });
  logEvent("bot_ready", { guild_count: c.guilds.cache.size });

  if (!isFeedbackConfigured()) {
    warnFeedbackMissingOnce();
  }
  scheduleClosureSweep(c as unknown as ClosureClient);
  scheduleDigest(c as unknown as DigestClient);
  scheduleBootBackfill(c as unknown as DigestClient);

  // D-15: refresh the /help knowledge base from ParseForge's own content on
  // every start. Its own try/catch so a seeding hiccup can never block the
  // rest of ready-time wiring above or crash the process on Node 20.
  if (isStoreConfigured()) {
    seedHelpArticles().catch((err) => {
      console.error("Help KB seeding failed:", err);
    });
  }
});

// ─── Link-reply cooldown (in-memory, best-effort) ──────────────────────
// Blunts spam on passive fight-link replies, not an authoritative rate
// limit — a bot restart resets it, which is fine. Slash-command spend
// guarding (D-16) now lives in util/limits.ts (Redis-backed, durable),
// checked inside handleChatInput.
const channelCooldowns = new Map<string, number>();

client.on("interactionCreate", async (interaction: Interaction) => {
  // D-05: the #welcome picker buttons answer here, independent of (and
  // before) the chat-input command path below. handleRoleButton never
  // throws, but it gets its own try/catch regardless, matching every other
  // event handler in this file's crash-hardening contract on Node 20.
  if (interaction.isButton()) {
    try {
      await handleRoleButton(interaction as unknown as RoleButtonInteraction);
    } catch (err) {
      console.error("Role button handler failed:", err);
    }
    return;
  }

  if (!interaction.isChatInputCommand()) return;

  // handleChatInput runs the D-16 spend guard first, dispatches by command
  // name, and already carries its own try/catch for handler failures — a
  // rejecting handler would otherwise surface as an unhandled rejection and
  // crash the process on Node 20.
  await handleChatInput(interaction);
});

client.on("messageReactionAdd", async (reaction, user) => {
  // Its own try/catch so a failure here can never crash the gateway process
  // on Node 20 (unhandled rejection).
  try {
    await handleReactionAdd(
      reaction as unknown as ReactionLike,
      user as unknown as ReactionUserLike,
    );
  } catch (err) {
    console.error("Reaction feedback listener failed:", err);
  }

  // A separate listener (and try/catch) for Zev's ✅/🗑️ on a drafted /help
  // article in #ops (D-15) — distinct from the 🐛/💡 feedback intake above,
  // never interferes with it (different emoji, different message mapping).
  try {
    await handleHelpReviewReaction(
      reaction as unknown as HelpReviewReactionLike,
      user as unknown as HelpReviewUserLike,
    );
  } catch (err) {
    console.error("Help review listener failed:", err);
  }
});

client.on("messageCreate", async (message: Message) => {
  // The feedback listener gets its own try/catch so a failure there can
  // never stop the (separately gated) link-reply handler below, or crash
  // the process on Node 20.
  try {
    await handleMessageCreate(message as unknown as FeedbackMessage);
  } catch (err) {
    console.error("Feedback listener failed:", err);
  }

  // handleLinkMessage never throws (it catches its own Discord reply
  // failures), but it gets its own try/catch regardless, matching every
  // other event handler in this file's crash-hardening contract on Node 20.
  try {
    await handleLinkMessage(message as unknown as LinkMessageLike, commandsEnabled, {
      cooldowns: channelCooldowns,
    });
  } catch (err) {
    console.warn("Link reply handler failed:", err);
  }
});

async function main(): Promise<void> {
  // D-05: registration (and thus the /raid, /analyze and future /help
  // commands) stays off until the developer's explicit cutover — the
  // gateway must not compete with parseforge.gg's still-live interactions
  // route until then.
  if (commandsEnabled) {
    await registerCommands();
  } else {
    console.log("COMMANDS_ENABLED is not \"true\" — skipping slash command registration");
  }
  await client.login(token);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
