export type BotConfiguration = {
  token: string;
  clientId: string;
  officialGuildId: string;
  databaseUrl: string;
  apiBaseUrl: string;
  siteBaseUrl: string;
  channels: {
    video?: string;
    logs?: string;
    moderation?: string;
    announcements?: string;
  };
};

function required(env: NodeJS.ProcessEnv, key: string): string {
  const value = env[key]?.trim();
  if (!value) throw new Error("Required bot configuration is missing: " + key);
  return value;
}

function httpBaseUrl(value: string | undefined, fallback: string, key: string): string {
  const candidate = (value?.trim() || fallback).replace(/\/+$/, "");
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error(key + " must be a valid absolute URL.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(key + " must use HTTP or HTTPS.");
  }
  if (parsed.username || parsed.password) {
    throw new Error(key + " must not include URL credentials.");
  }
  return candidate;
}

export function loadBotConfiguration(env: NodeJS.ProcessEnv = process.env): BotConfiguration {
  return {
    token: required(env, "DISCORD_TOKEN"),
    clientId: required(env, "DISCORD_CLIENT_ID"),
    officialGuildId: required(env, "DISCORD_GUILD_ID"),
    databaseUrl: required(env, "DATABASE_URL"),
    apiBaseUrl: httpBaseUrl(env.API_BASE_URL, "http://localhost:4000", "API_BASE_URL"),
    siteBaseUrl: httpBaseUrl(env.PUBLIC_SITE_URL, "http://localhost:3000", "PUBLIC_SITE_URL"),
    channels: {
      video: env.DISCORD_CHANNEL_VIDEO_ID?.trim() || undefined,
      logs: env.DISCORD_CHANNEL_LOGS_ID?.trim() || undefined,
      moderation: env.DISCORD_CHANNEL_MODERATION_ID?.trim() || undefined,
      announcements: env.DISCORD_CHANNEL_ANNOUNCEMENTS_ID?.trim() || undefined
    }
  };
}
