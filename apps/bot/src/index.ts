import "dotenv/config";
import {
  Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, EmbedBuilder,
  PermissionFlagsBits, type ChatInputCommandInteraction, type TextChannel
} from "discord.js";
import { Pool } from "pg";

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.DISCORD_CLIENT_ID;
const officialGuildId = process.env.DISCORD_GUILD_ID;
const databaseUrl = process.env.DATABASE_URL;
const apiBaseUrl = (process.env.API_BASE_URL ?? "http://localhost:4000").replace(/\/$/, "");
const siteBaseUrl = (process.env.PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

if (!token || !clientId || !officialGuildId || !databaseUrl) {
  throw new Error("DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_GUILD_ID and DATABASE_URL are required.");
}

const channelForEvent: Record<string, string | undefined> = {
  "video.published": process.env.DISCORD_CHANNEL_VIDEO_ID,
  "video.reported": process.env.DISCORD_CHANNEL_MODERATION_ID,
  "moderation.review_required": process.env.DISCORD_CHANNEL_MODERATION_ID,
  "moderation.action": process.env.DISCORD_CHANNEL_LOGS_ID,
  "user.registered": process.env.DISCORD_CHANNEL_LOGS_ID,
  "platform.event": process.env.DISCORD_CHANNEL_LOGS_ID,
  "platform.incident": process.env.DISCORD_CHANNEL_LOGS_ID,
  "announcement.published": process.env.DISCORD_CHANNEL_ANNOUNCEMENTS_ID
};

const pool = new Pool({ connectionString: databaseUrl, max: 5, application_name: "discord-tube-bot" });
const client = new Client({ intents: [GatewayIntentBits.Guilds] });
let polling = false;
let shuttingDown = false;

const commandDefinitions = [
  new SlashCommandBuilder().setName("ping").setDescription("Bot bağlantısını ve gecikmeyi kontrol eder."),
  new SlashCommandBuilder().setName("platform-status").setDescription("Discord Tube API durumunu kontrol eder."),
  new SlashCommandBuilder().setName("video-info").setDescription("Herkese açık bir videonun bilgisini getirir.")
    .addStringOption((option) => option.setName("id").setDescription("Video kimliği veya kısa bağlantı adı").setRequired(true).setMaxLength(100)),
  new SlashCommandBuilder().setName("announce").setDescription("Resmî duyuru kanalına bir duyuru gönderir.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption((option) => option.setName("title").setDescription("Duyuru başlığı").setRequired(true).setMaxLength(200))
    .addStringOption((option) => option.setName("message").setDescription("Duyuru metni").setRequired(true).setMaxLength(3500))
].map((command) => command.toJSON());

async function registerGuildCommands(): Promise<void> {
  const rest = new REST({ version: "10" }).setToken(token!);
  await rest.put(Routes.applicationGuildCommands(clientId!, officialGuildId!), { body: commandDefinitions });
  console.log("Registered " + commandDefinitions.length + " guild-scoped commands for the official guild.");
}

function clip(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").slice(0, maxLength);
}

async function hasManagePermission(interaction: ChatInputCommandInteraction): Promise<boolean> {
  if (!interaction.inGuild() || interaction.guildId !== officialGuildId) return false;
  return interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false;
}

async function replyError(interaction: ChatInputCommandInteraction, message: string): Promise<void> {
  if (interaction.deferred || interaction.replied) {
    await interaction.followUp({ content: message, ephemeral: true });
  } else {
    await interaction.reply({ content: message, ephemeral: true });
  }
}

client.once("ready", async (readyClient) => {
  console.log("Discord Tube bot online as " + readyClient.user.tag);
  for (const guild of readyClient.guilds.cache.values()) {
    if (guild.id !== officialGuildId) {
      console.warn("Unexpected guild detected; leaving guild " + guild.id);
      await guild.leave().catch((error: unknown) => console.error("Could not leave unexpected guild", error));
    }
  }
  try {
    await registerGuildCommands();
  } catch (error) {
    console.error("Could not register official guild commands; bot startup is incomplete.", error);
    process.exitCode = 1;
  }
});

client.on("guildCreate", async (guild) => {
  if (guild.id === officialGuildId) {
    console.log("Joined configured official guild " + guild.id);
    return;
  }
  console.warn("Bot was added to a non-official guild; leaving " + guild.id);
  await guild.leave().catch((error: unknown) => console.error("Failed to leave non-official guild", error));
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (!interaction.inGuild() || interaction.guildId !== officialGuildId) {
    await replyError(interaction, "Bu bot yalnızca Discord Tube resmî sunucusunda çalışır.");
    return;
  }

  try {
    if (interaction.commandName === "ping") {
      await interaction.reply({ content: "Pong! Gecikme: " + Math.max(0, Math.round(client.ws.ping)) + " ms.", ephemeral: true });
      return;
    }

    if (interaction.commandName === "platform-status") {
      await interaction.deferReply({ ephemeral: true });
      const response = await fetch(apiBaseUrl + "/api/v1/health/ready", { signal: AbortSignal.timeout(5000) });
      if (!response.ok) {
        await interaction.editReply("API hazır değil (HTTP " + response.status + "). Sistem ekibi bilgilendirilmeli.");
        return;
      }
      await interaction.editReply("Discord Tube API hazır. Bot bağlantısı da aktif.");
      return;
    }

    if (interaction.commandName === "video-info") {
      await interaction.deferReply({ ephemeral: true });
      const id = interaction.options.getString("id", true);
      const response = await fetch(apiBaseUrl + "/api/v1/videos/" + encodeURIComponent(id), { signal: AbortSignal.timeout(7000) });
      if (response.status === 404) {
        await interaction.editReply("Video bulunamadı veya herkese açık değil.");
        return;
      }
      if (!response.ok) {
        await interaction.editReply("Video bilgisi şu anda alınamadı.");
        return;
      }
      const data = await response.json() as { title?: string; slug?: string; channel_name?: string; view_count?: string | number };
      const safeTitle = clip(data.title, 240) || "Başlıksız video";
      const slug = clip(data.slug, 100) || id;
      const embed = new EmbedBuilder().setColor(0xa78bfa).setTitle(safeTitle).setURL(siteBaseUrl + "/watch/" + encodeURIComponent(slug))
        .setDescription("Kanal: " + (clip(data.channel_name, 100) || "Bilinmiyor"))
        .addFields({ name: "İzlenme", value: String(data.view_count ?? "—"), inline: true })
        .setFooter({ text: "Discord Tube · Resmî sunucu" });
      await interaction.editReply({ embeds: [embed] });
      return;
    }

    if (interaction.commandName === "announce") {
      if (!(await hasManagePermission(interaction))) {
        await replyError(interaction, "Bu komut için resmî sunucuda Sunucuyu Yönet izni gerekiyor.");
        return;
      }
      const channelId = process.env.DISCORD_CHANNEL_ANNOUNCEMENTS_ID;
      if (!channelId) {
        await replyError(interaction, "Duyuru kanalı yapılandırılmamış. Yönetici .env ayarını kontrol etmeli.");
        return;
      }
      await interaction.deferReply({ ephemeral: true });
      const title = clip(interaction.options.getString("title", true), 200);
      const message = clip(interaction.options.getString("message", true), 3500);
      const target = await client.channels.fetch(channelId);
      if (!target || !target.isTextBased() || !("send" in target)) {
        await interaction.editReply("Yapılandırılan duyuru kanalı bulunamadı veya mesaj kabul etmiyor.");
        return;
      }
      await (target as TextChannel).send({
        embeds: [new EmbedBuilder().setColor(0xf04458).setTitle(title).setDescription(message)
          .setFooter({ text: "Discord Tube · Resmî duyuru" }).setTimestamp()]
      });
      await pool.query(
        "INSERT INTO audit_logs (actor_discord_id, action, target_type, metadata) VALUES ($1, $2, $3, $4::jsonb)",
        [interaction.user.id, "discord.announcement.sent", "announcement", JSON.stringify({ title, channelId })]
      );
      await interaction.editReply("Duyuru resmî duyuru kanalına gönderildi ve işlem kaydı oluşturuldu.");
    }
  } catch (error) {
    console.error("Command failed: " + interaction.commandName, error);
    await replyError(interaction, "İşlem tamamlanamadı. Teknik hata kayda alındı.");
  }
});

type OutboxEvent = { id: string; event_type: string; payload: Record<string, unknown>; attempts: number };

async function claimEvents(): Promise<OutboxEvent[]> {
  const result = await pool.query(
    `WITH candidates AS (
       SELECT id FROM notification_outbox
        WHERE processed_at IS NULL AND dead_lettered_at IS NULL
          AND available_at <= now()
          AND (locked_until IS NULL OR locked_until < now())
        ORDER BY created_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT 10
     )
     UPDATE notification_outbox AS event
        SET locked_until = now() + interval '2 minutes',
            attempts = event.attempts + 1
       FROM candidates
      WHERE event.id = candidates.id
     RETURNING event.id, event.event_type, event.payload, event.attempts`
  );
  return result.rows as OutboxEvent[];
}

async function deliverEvent(event: OutboxEvent): Promise<void> {
  const channelId = channelForEvent[event.event_type];
  if (!channelId) throw new Error("No Discord channel configured for event type " + event.event_type);
  const channel = await client.channels.fetch(channelId);
  if (!channel || !channel.isTextBased() || !("send" in channel)) {
    throw new Error("Configured Discord target channel is unavailable for " + event.event_type);
  }

  const payload = event.payload ?? {};
  const title = clip(payload.title, 240) || event.event_type.replaceAll(".", " ");
  const description = clip(payload.description ?? payload.message, 3500) || "Discord Tube üzerinde yeni bir platform olayı oluştu.";
  const videoId = clip(payload.slug ?? payload.videoId ?? payload.video_id, 120);
  const severity = clip(payload.severity, 30);
  const url = videoId && event.event_type === "video.published" ? siteBaseUrl + "/watch/" + encodeURIComponent(videoId) : siteBaseUrl;
  const color = event.event_type === "platform.incident" ? 0xf04458 :
    event.event_type.includes("moderation") || event.event_type === "video.reported" ? 0xf6b94a : 0xa78bfa;
  const embed = new EmbedBuilder().setColor(color).setTitle(title).setDescription(description).setURL(url)
    .addFields({ name: "Olay", value: event.event_type, inline: true });
  if (severity) embed.addFields({ name: "Önem", value: severity, inline: true });
  if (videoId) embed.addFields({ name: "Video", value: videoId, inline: true });
  embed.setFooter({ text: "Discord Tube · Olay " + event.id.slice(0, 8) }).setTimestamp();

  await (channel as TextChannel).send({ embeds: [embed] });
  await pool.query("UPDATE notification_outbox SET processed_at = now(), locked_until = NULL, last_error = NULL WHERE id = $1", [event.id]);
}

async function pollOutbox(): Promise<void> {
  if (polling || shuttingDown || !client.isReady()) return;
  polling = true;
  try {
    const events = await claimEvents();
    for (const event of events) {
      try {
        await deliverEvent(event);
      } catch (error) {
        const message = clip(error instanceof Error ? error.message : String(error), 1000);
        if (event.attempts >= 10) {
          await pool.query("UPDATE notification_outbox SET dead_lettered_at = now(), locked_until = NULL, last_error = $2 WHERE id = $1", [event.id, message]);
          console.error("Outbox event dead-lettered: " + event.id + " " + message);
        } else {
          await pool.query(
            `UPDATE notification_outbox
                SET locked_until = NULL,
                    available_at = now() + (LEAST(3600, 15 * power(2, LEAST(attempts, 8)))::text || ' seconds')::interval,
                    last_error = $2
              WHERE id = $1`,
            [event.id, message]
          );
          console.error("Outbox event will retry: " + event.id + " " + message);
        }
      }
    }
  } catch (error) {
    console.error("Outbox poll failed", error);
  } finally {
    polling = false;
  }
}

const pollTimer = setInterval(() => { void pollOutbox(); }, 5000);

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log("Shutting down Discord Tube bot after " + signal);
  clearInterval(pollTimer);
  client.destroy();
  await pool.end();
  process.exit(0);
}

process.once("SIGINT", () => { void shutdown("SIGINT"); });
process.once("SIGTERM", () => { void shutdown("SIGTERM"); });

await client.login(token);
