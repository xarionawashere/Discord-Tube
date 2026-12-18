import { ForbiddenException, Injectable, InternalServerErrorException, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import Discord = require("passport-discord");
import { AuthRepository, type AuthenticatedUser } from "./auth.repository";
import {
  SESSION_TTL_SECONDS,
  isAllowedWebOrigin,
  sha256Hex
} from "./auth.security";

@Injectable()
export class AuthService {
  constructor(private readonly repository: AuthRepository) {}

  assertOAuthConfigured(): void {
    const clientId = process.env.DISCORD_OAUTH_CLIENT_ID?.trim();
    const clientSecret = process.env.DISCORD_OAUTH_CLIENT_SECRET?.trim();
    const callbackValue = process.env.DISCORD_OAUTH_CALLBACK_URL?.trim();
    if (!clientId || !clientSecret || !callbackValue) {
      throw new ServiceUnavailableException("Discord ile giriş için sunucu OAuth ayarları tamamlanmalı.");
    }

    let callback: URL;
    try {
      callback = new URL(callbackValue);
    } catch {
      throw new InternalServerErrorException("Discord OAuth callback URL ayarı geçersiz.");
    }
    if (
      callback.pathname !== "/api/v1/auth/discord/callback" ||
      callback.search.length > 0 ||
      callback.hash.length > 0 ||
      callback.username.length > 0 ||
      callback.password.length > 0
    ) {
      throw new InternalServerErrorException("Discord OAuth callback URL tam ve doğru callback yolunu göstermeli.");
    }
    if (process.env.NODE_ENV === "production" && callback.protocol !== "https:") {
      throw new InternalServerErrorException("Üretimde Discord OAuth callback HTTPS kullanmalı.");
    }
    if (
      process.env.NODE_ENV !== "production" &&
      callback.protocol !== "https:" &&
      !(callback.protocol === "http:" && ["localhost", "127.0.0.1"].includes(callback.hostname))
    ) {
      throw new InternalServerErrorException("HTTP callback yalnızca yerel geliştirme ortamında kullanılabilir.");
    }
    this.getPublicSiteUrl();
  }

  getPublicSiteUrl(): string {
    const configured = process.env.PUBLIC_SITE_URL ?? "http://localhost:3000";
    let url: URL;
    try {
      url = new URL(configured);
    } catch {
      throw new InternalServerErrorException("PUBLIC_SITE_URL geçerli bir URL olmalı.");
    }
    if (url.username || url.password || !isAllowedWebOrigin(url.origin)) {
      throw new InternalServerErrorException("PUBLIC_SITE_URL, WEB_ORIGIN izin listesinde olmalı.");
    }
    if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
      throw new InternalServerErrorException("Üretimde PUBLIC_SITE_URL HTTPS kullanmalı.");
    }
    return url.origin;
  }

  assertTrustedOrigin(origin: string | undefined): void {
    if (!isAllowedWebOrigin(origin)) {
      throw new ForbiddenException("İstek kaynağı izin verilen web sitesiyle eşleşmiyor.");
    }
  }

  async completeSignIn(
    profile: Discord.Profile,
    previousToken: string | undefined,
    userAgent: string | undefined
  ): Promise<{ token: string; user: AuthenticatedUser }> {
    this.assertOAuthConfigured();
    const discordUserId = typeof profile.id === "string" ? profile.id : "";
    if (!/^\d{5,32}$/.test(discordUserId)) {
      throw new UnauthorizedException("Discord hesabının kimliği doğrulanamadı.");
    }

    const username = String(profile.username ?? "").trim().slice(0, 80);
    const globalName = typeof profile.global_name === "string" ? profile.global_name.trim().slice(0, 80) || null : null;
    const avatarHash = typeof profile.avatar === "string" ? profile.avatar : null;
    const initialDisplayName = (globalName || username || "Discord kullanıcısı")
      .replace(/[\u0000-\u001f\u007f]/g, "")
      .trim()
      .slice(0, 80) || "Discord kullanıcısı";

    const user = await this.repository.resolveDiscordIdentity({
      discordUserId,
      username: username || "discord-user",
      globalName,
      avatarHash,
      initialDisplayName
    });

    const token = randomBytes(32).toString("base64url");
    await this.repository.createSession(user.id, sha256Hex(token), SESSION_TTL_SECONDS, userAgent);
    if (previousToken && /^[A-Za-z0-9_-]{40,64}$/.test(previousToken)) {
      await this.repository.revokeSession(sha256Hex(previousToken));
    }
    return { token, user };
  }

  async currentUser(token: string | undefined): Promise<AuthenticatedUser> {
    if (!token || !/^[A-Za-z0-9_-]{40,64}$/.test(token)) {
      throw new UnauthorizedException("Oturum açmanız gerekiyor.");
    }
    const user = await this.repository.findSessionUser(sha256Hex(token));
    if (!user) throw new UnauthorizedException("Oturum süresi dolmuş veya geçersiz.");
    return user;
  }

  async logout(token: string | undefined): Promise<void> {
    if (token && /^[A-Za-z0-9_-]{40,64}$/.test(token)) {
      await this.repository.revokeSession(sha256Hex(token));
    }
  }
}
