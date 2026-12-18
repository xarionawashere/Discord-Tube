import {
  Client,
  EmbedBuilder,
  PermissionFlagsBits,
  type ChatInputCommandInteraction,
  type TextChannel
} from "discord.js";
import type { Pool } from "pg";
import type { BotConfiguration } from "../config.js";
import { isOfficialGuild } from "../routing.js";
import { PlatformApiClient } from "../services/platform-api-client.js";
import { clipText, errorMessage } from "../utils/text.js";

export class CommandHandler {
  private readonly api: PlatformApiClient;

  constructor(
    private readonly client: Client,
    private readonly database: Pool,
    private readonly config: BotConfiguration
  ) {
    this.api = new PlatformApiClient(config.apiBaseUrl);
  }

  async handle(interaction: ChatInputCommandInteraction): Promise<void> {
    if (!interaction.inGuild() || !isOfficialGuild(interaction.guildId, this.config.officialGuildId)) {
      await this.replyError(interaction, "Bu bot yalnızca Discord Tube resmî sunucusunda çalışır.");
      return;
    }

    try {
      switch (interaction.commandName) {
        case "ping":
          await this.handlePing(interaction);
          return;
        case "platform-status":
          await this.handlePlatformStatus(interaction);
          return;
        case "video-info":
          await this.handleVideoInfo(interaction);
          return;
        case "announce":
          await this.handleAnnouncement(interaction);
          return;
        default:
          await this.replyError(interaction, "Bu komut tanınmıyor.");
      }
    } catch (error) {
      console.error("Command failed", {
        command: interaction.commandName,
        error: errorMessage(error)
      });
      await this.replyError(interaction, "İşlem tamamlanamadı. Teknik hata kayda alındı.");
    }
  }

  private async handlePing(interaction: ChatInputCommandInteraction): Promise<void> {
    await interaction.reply({
      content: "Pong! Gecikme: " + Math.max(0, Math.round(this.client.ws.ping)) + " ms.",
      ephemeral: true
    });
  }

  private async handlePlatformStatus(interaction: ChatInputCommandInteraction): Promise<void> {
    await interaction.deferReply({ ephemeral: true });
    const result = await this.api.isReady();
    if (!result.ready) {
      const detail = result.statusCode ? " (HTTP " + result.statusCode + ")" : "";
      await interaction.editReply("API hazır değil" + detail + ". Sistem ekibi bilgilendirilmeli.");
      return;
    }
    await interaction.editReply("Discord Tube API hazır. Bot bağlantısı da aktif.");
  }

  private async handleVideoInfo(interaction: ChatInputCommandInteraction): Promise<void> {
    await interaction.deferReply({ ephemeral: true });
    const id = interaction.options.getString("id", true);
    const result = await this.api.getPublicVideo(id);

    if (result.kind === "not-found") {
      await interaction.editReply("Video bulunamadı veya herkese açık değil.");
      return;
    }
    if (result.kind === "unavailable") {
      await interaction.editReply("Video bilgisi şu anda alınamadı.");
      return;
    }

    const video = result.video;
    const title = clipText(video.title, 240) || "Başlıksız video";
    const slug = clipText(video.slug, 100) || id;
    const embed = new EmbedBuilder()
      .setColor(0xa78bfa)
      .setTitle(title)
      .setURL(this.config.siteBaseUrl + "/watch/" + encodeURIComponent(slug))
      .setDescription("Kanal: " + (clipText(video.channel_name, 100) || "Bilinmiyor"))
      .addFields({ name: "İzlenme", value: String(video.view_count ?? "—"), inline: true })
      .setFooter({ text: "Discord Tube · Resmî sunucu" });

    await interaction.editReply({ embeds: [embed] });
  }

  private async handleAnnouncement(interaction: ChatInputCommandInteraction): Promise<void> {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      await this.replyError(interaction, "Bu komut için resmî sunucuda Sunucuyu Yönet izni gerekiyor.");
      return;
    }

    const channelId = this.config.channels.announcements;
    if (!channelId) {
      await this.replyError(interaction, "Duyuru kanalı yapılandırılmamış. Yönetici .env ayarını kontrol etmeli.");
      return;
    }

    await interaction.deferReply({ ephemeral: true });
    const title = clipText(interaction.options.getString("title", true), 200);
    const message = clipText(interaction.options.getString("message", true), 3500);
    const target = await this.client.channels.fetch(channelId);

    if (!target || !target.isTextBased() || !("send" in target)) {
      await interaction.editReply("Yapılandırılan duyuru kanalı bulunamadı veya mesaj kabul etmiyor.");
      return;
    }

    await (target as TextChannel).send({
      embeds: [
        new EmbedBuilder()
          .setColor(0xf04458)
          .setTitle(title)
          .setDescription(message)
          .setFooter({ text: "Discord Tube · Resmî duyuru" })
          .setTimestamp()
      ],
      allowedMentions: { parse: [] }
    });

    try {
      await this.database.query(
        "INSERT INTO audit_logs (actor_discord_id, action, target_type, metadata) VALUES ($1, $2, $3, $4::jsonb)",
        [interaction.user.id, "discord.announcement.sent", "announcement", JSON.stringify({ title, channelId })]
      );
      await interaction.editReply("Duyuru resmî duyuru kanalına gönderildi ve işlem kaydı oluşturuldu.");
    } catch (error) {
      console.error("Announcement was sent but its audit record failed", { error: errorMessage(error) });
      await interaction.editReply("Duyuru gönderildi; ancak işlem kaydı yazılamadı. Sistem yöneticisi bilgilendirilmeli.");
    }
  }

  private async replyError(interaction: ChatInputCommandInteraction, message: string): Promise<void> {
    if (interaction.deferred || interaction.replied) {
      await interaction.followUp({ content: message, ephemeral: true });
    } else {
      await interaction.reply({ content: message, ephemeral: true });
    }
  }
}
