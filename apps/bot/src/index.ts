import "dotenv/config";
import { Client, GatewayIntentBits, REST, Routes } from "discord.js";
import { Pool } from "pg";
import { commandDefinitions } from "./commands/definitions.js";
import { CommandHandler } from "./commands/command-handler.js";
import { loadBotConfiguration } from "./config.js";
import { isOfficialGuild } from "./routing.js";
import { OutboxConsumer } from "./services/outbox-consumer.js";
import { errorMessage } from "./utils/text.js";

const config = loadBotConfiguration();
const database = new Pool({
  connectionString: config.databaseUrl,
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 4_000,
  application_name: "discord-tube-bot"
});
const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const commandHandler = new CommandHandler(client, database, config);
const outbox = new OutboxConsumer(client, database, config);
let shuttingDown = false;

async function registerOfficialGuildCommands(): Promise<void> {
  const rest = new REST({ version: "10" }).setToken(config.token);
  await rest.put(
    Routes.applicationGuildCommands(config.clientId, config.officialGuildId),
    { body: commandDefinitions }
  );
  console.log("Registered " + commandDefinitions.length + " guild-scoped commands for the official guild.");
}

client.once("ready", async (readyClient) => {
  console.log("Discord Tube bot online as " + readyClient.user.tag);

  for (const guild of readyClient.guilds.cache.values()) {
    if (isOfficialGuild(guild.id, config.officialGuildId)) continue;
    console.warn("Unexpected guild detected; leaving guild " + guild.id);
    await guild.leave().catch((error: unknown) => {
      console.error("Could not leave unexpected guild", { guildId: guild.id, error: errorMessage(error) });
    });
  }

  try {
    await registerOfficialGuildCommands();
    outbox.start();
  } catch (error) {
    console.error("Could not complete bot startup", { error: errorMessage(error) });
    process.exitCode = 1;
  }
});

client.on("guildCreate", async (guild) => {
  if (isOfficialGuild(guild.id, config.officialGuildId)) {
    console.log("Joined configured official guild " + guild.id);
    return;
  }
  console.warn("Bot was added to a non-official guild; leaving guild " + guild.id);
  await guild.leave().catch((error: unknown) => {
    console.error("Failed to leave non-official guild", { guildId: guild.id, error: errorMessage(error) });
  });
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  await commandHandler.handle(interaction);
});

client.on("error", (error) => {
  console.error("Discord client error", { error: errorMessage(error) });
});

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log("Shutting down Discord Tube bot after " + signal);

  await outbox.stop().catch((error: unknown) => {
    console.error("Outbox consumer shutdown failed", { error: errorMessage(error) });
  });
  client.destroy();
  await database.end();
}

process.once("SIGINT", () => {
  void shutdown("SIGINT").finally(() => { process.exitCode = 0; });
});
process.once("SIGTERM", () => {
  void shutdown("SIGTERM").finally(() => { process.exitCode = 0; });
});

void client.login(config.token).catch(async (error: unknown) => {
  console.error("Discord bot login failed", { error: errorMessage(error) });
  await shutdown("login failure");
  process.exitCode = 1;
});
