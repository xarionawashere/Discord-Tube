import { PermissionFlagsBits, SlashCommandBuilder } from "discord.js";

export const commandDefinitions = [
  new SlashCommandBuilder()
    .setName("ping")
    .setDescription("Bot bağlantısını ve gecikmeyi kontrol eder."),
  new SlashCommandBuilder()
    .setName("platform-status")
    .setDescription("Discord Tube API durumunu kontrol eder."),
  new SlashCommandBuilder()
    .setName("video-info")
    .setDescription("Herkese açık bir videonun bilgisini getirir.")
    .addStringOption((option) =>
      option.setName("id")
        .setDescription("Video kimliği veya kısa bağlantı adı")
        .setRequired(true)
        .setMaxLength(100)
    ),
  new SlashCommandBuilder()
    .setName("announce")
    .setDescription("Resmî duyuru kanalına bir duyuru gönderir.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption((option) =>
      option.setName("title")
        .setDescription("Duyuru başlığı")
        .setRequired(true)
        .setMaxLength(200)
    )
    .addStringOption((option) =>
      option.setName("message")
        .setDescription("Duyuru metni")
        .setRequired(true)
        .setMaxLength(3500)
    )
].map((command) => command.toJSON());
