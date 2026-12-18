import { createHash } from "node:crypto";

export const SESSION_COOKIE_NAME = "discord_tube_session";
export const OAUTH_BINDING_COOKIE_NAME = "discord_oauth_binding";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14;
export const OAUTH_STATE_TTL_SECONDS = 60 * 10;
export const OAUTH_CALLBACK_PATH = "/api/v1/auth/discord/callback";

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function readCookieValue(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const item of header.split(";")) {
    const separator = item.indexOf("=");
    if (separator < 0) continue;
    if (item.slice(0, separator).trim() !== name) continue;
    const value = item.slice(separator + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return undefined;
}

function cookieHeader(
  name: string,
  value: string,
  path: string,
  maxAge: number,
  secure: boolean,
  clear = false
): string {
  const parts = [
    name + "=" + encodeURIComponent(value),
    "Path=" + path,
    "Max-Age=" + String(maxAge),
    "HttpOnly",
    "SameSite=Lax"
  ];
  if (clear) parts.push("Expires=Thu, 01 Jan 1970 00:00:00 GMT");
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function sessionCookieHeader(token: string, secure: boolean): string {
  return cookieHeader(SESSION_COOKIE_NAME, token, "/", SESSION_TTL_SECONDS, secure);
}

export function clearSessionCookieHeader(secure: boolean): string {
  return cookieHeader(SESSION_COOKIE_NAME, "", "/", 0, secure, true);
}

export function oauthBindingCookieHeader(binding: string, secure: boolean, clear = false): string {
  return cookieHeader(
    OAUTH_BINDING_COOKIE_NAME,
    clear ? "" : binding,
    OAUTH_CALLBACK_PATH,
    clear ? 0 : OAUTH_STATE_TTL_SECONDS,
    secure,
    clear
  );
}

export function isAllowedWebOrigin(origin: string | undefined): boolean {
  if (!origin) return false;
  let suppliedOrigin: string;
  try {
    const parsed = new URL(origin);
    if (parsed.origin === "null" || parsed.username || parsed.password) return false;
    suppliedOrigin = parsed.origin;
  } catch {
    return false;
  }

  const configured = (process.env.WEB_ORIGIN ?? "http://localhost:3000")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  for (const item of configured) {
    try {
      const parsed = new URL(item);
      if (!parsed.username && !parsed.password && parsed.origin === suppliedOrigin) return true;
    } catch {
      // Invalid entries never expand the allow-list.
    }
  }
  return false;
}

export function normalizeChannelHandle(displayName: string, discordUserId: string): string {
  const normalized = displayName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32)
    .replace(/-+$/g, "");
  return normalized || ("creator-" + discordUserId.slice(-6)).slice(0, 32);
}

export function discordAvatarUrl(discordUserId: string, avatarHash: string | null): string | null {
  if (!avatarHash || !/^\d{5,32}$/.test(discordUserId) || !/^[a-zA-Z0-9_]+$/.test(avatarHash)) {
    return null;
  }
  const extension = avatarHash.startsWith("a_") ? "gif" : "png";
  return "https://cdn.discordapp.com/avatars/" + discordUserId + "/" + avatarHash + "." + extension + "?size=128";
}
