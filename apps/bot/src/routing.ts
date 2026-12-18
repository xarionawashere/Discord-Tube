const EVENT_CHANNEL_SLOT: Readonly<Record<string, string>> = {
  "video.published": "video",
  "video.reported": "moderation",
  "moderation.review_required": "moderation",
  "moderation.action": "logs",
  "user.registered": "logs",
  "platform.event": "logs",
  "platform.incident": "logs",
  "announcement.published": "announcements"
};

export function isOfficialGuild(guildId: string | null | undefined, officialGuildId: string | undefined): boolean {
  return Boolean(officialGuildId && guildId && guildId === officialGuildId);
}

export function resolveEventChannel(
  eventType: string,
  configuredChannels: Readonly<Record<string, string | undefined>>
): string | undefined {
  const slot = EVENT_CHANNEL_SLOT[eventType];
  return slot ? configuredChannels[slot] : undefined;
}
