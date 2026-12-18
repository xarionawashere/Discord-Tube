import { ForbiddenException, Injectable, InternalServerErrorException } from "@nestjs/common";
import type { PoolClient } from "pg";
import { DatabaseService } from "../database/database.service";
import { discordAvatarUrl, normalizeChannelHandle } from "./auth.security";

export interface DiscordIdentityInput {
  discordUserId: string;
  username: string;
  globalName: string | null;
  avatarHash: string | null;
  initialDisplayName: string;
}

export interface AuthenticatedUser {
  id: string;
  displayName: string;
  role: "user" | "moderator" | "admin";
  avatarUrl: string | null;
  channel: { id: string; handle: string; displayName: string } | null;
}

type ExistingIdentityRow = {
  user_id: string;
  display_name: string;
  role: "user" | "moderator" | "admin";
  status: "pending" | "active" | "suspended" | "deleted";
  deleted_at: Date | string | null;
  channel_id: string | null;
  handle: string | null;
  channel_display_name: string | null;
};

type ChannelRow = { id: string; handle: string; display_name: string };

@Injectable()
export class AuthRepository {
  constructor(private readonly database: DatabaseService) {}

  async resolveDiscordIdentity(input: DiscordIdentityInput): Promise<AuthenticatedUser> {
    return this.database.transaction(async (client) => {
      // Serialize sign-ins for the same provider identity, including the first sign-in when no row exists yet.
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [input.discordUserId]);

      const existing = await client.query<ExistingIdentityRow>(
        "SELECT ui.user_id, u.display_name, u.role, u.status, u.deleted_at, " +
          "c.id AS channel_id, c.handle, c.display_name AS channel_display_name " +
          "FROM user_identities ui " +
          "JOIN users u ON u.id = ui.user_id " +
          "LEFT JOIN channels c ON c.user_id = u.id " +
          "WHERE ui.provider = 'discord' AND ui.provider_user_id = $1 FOR UPDATE OF u",
        [input.discordUserId]
      );

      const row = existing.rows[0];
      if (row) {
        if (row.deleted_at || row.status === "deleted" || row.status === "suspended") {
          throw new ForbiddenException("Bu hesap şu anda kullanılamıyor.");
        }
        if (row.status === "pending") {
          await client.query("UPDATE users SET status = 'active', updated_at = now() WHERE id = $1", [row.user_id]);
        }
        await client.query(
          "UPDATE user_identities SET username = $2, global_name = $3, avatar_hash = $4, updated_at = now() " +
            "WHERE provider = 'discord' AND provider_user_id = $1",
          [input.discordUserId, input.username, input.globalName, input.avatarHash]
        );
        let channel: ChannelRow | null = null;
        if (row.channel_id && row.handle && row.channel_display_name) {
          channel = { id: row.channel_id, handle: row.handle, display_name: row.channel_display_name };
        } else {
          channel = await this.createChannel(client, row.user_id, row.display_name, input.discordUserId);
        }
        return this.toAuthenticatedUser(
          row.user_id,
          row.display_name,
          row.role,
          input.discordUserId,
          input.avatarHash,
          channel
        );
      }

      const userResult = await client.query<{ id: string; display_name: string; role: "user" | "moderator" | "admin" }>(
        "INSERT INTO users (display_name, status) VALUES ($1, 'active') RETURNING id, display_name, role",
        [input.initialDisplayName]
      );
      const user = userResult.rows[0];
      if (!user) throw new InternalServerErrorException("Kullanıcı hesabı oluşturulamadı.");

      const channel = await this.createChannel(client, user.id, user.display_name, input.discordUserId);
      await client.query(
        "INSERT INTO user_identities (user_id, provider, provider_user_id, username, global_name, avatar_hash) " +
          "VALUES ($1, 'discord', $2, $3, $4, $5)",
        [user.id, input.discordUserId, input.username, input.globalName, input.avatarHash]
      );

      return this.toAuthenticatedUser(
        user.id,
        user.display_name,
        user.role,
        input.discordUserId,
        input.avatarHash,
        channel
      );
    });
  }

  async createSession(userId: string, tokenHash: string, ttlSeconds: number, userAgent: string | undefined): Promise<void> {
    await this.database.query(
      "INSERT INTO sessions (user_id, token_hash, user_agent, expires_at) " +
        "VALUES ($1, $2, $3, now() + ($4::int * interval '1 second'))",
      [userId, tokenHash, userAgent?.slice(0, 500) ?? null, ttlSeconds]
    );
  }

  async revokeSession(tokenHash: string): Promise<void> {
    await this.database.query(
      "UPDATE sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL",
      [tokenHash]
    );
  }

  async findSessionUser(tokenHash: string): Promise<AuthenticatedUser | null> {
    const result = await this.database.query<{
      id: string;
      display_name: string;
      role: "user" | "moderator" | "admin";
      discord_user_id: string | null;
      avatar_hash: string | null;
      channel_id: string | null;
      handle: string | null;
      channel_display_name: string | null;
    }>(
      "SELECT u.id, u.display_name, u.role, ui.provider_user_id AS discord_user_id, ui.avatar_hash, " +
        "c.id AS channel_id, c.handle, c.display_name AS channel_display_name " +
        "FROM sessions s " +
        "JOIN users u ON u.id = s.user_id " +
        "LEFT JOIN user_identities ui ON ui.user_id = u.id AND ui.provider = 'discord' " +
        "LEFT JOIN channels c ON c.user_id = u.id " +
        "WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now() " +
        "AND u.status = 'active' AND u.deleted_at IS NULL LIMIT 1",
      [tokenHash]
    );
    const row = result.rows[0];
    if (!row) return null;
    const channel =
      row.channel_id && row.handle && row.channel_display_name
        ? { id: row.channel_id, handle: row.handle, displayName: row.channel_display_name }
        : null;
    return {
      id: row.id,
      displayName: row.display_name,
      role: row.role,
      avatarUrl: discordAvatarUrl(row.discord_user_id ?? "", row.avatar_hash),
      channel
    };
  }

  private async createChannel(
    client: PoolClient,
    userId: string,
    displayName: string,
    discordUserId: string
  ): Promise<ChannelRow> {
    const base = normalizeChannelHandle(displayName, discordUserId);
    for (let attempt = 0; attempt < 1000; attempt += 1) {
      const suffix = attempt === 0 ? "" : "-" + String(attempt + 1);
      const handle = base.slice(0, Math.max(1, 32 - suffix.length)) + suffix;
      const result = await client.query<ChannelRow>(
        "INSERT INTO channels (user_id, handle, display_name) VALUES ($1, $2, $3) " +
          "ON CONFLICT DO NOTHING RETURNING id, handle, display_name",
        [userId, handle, displayName]
      );
      if (result.rows[0]) return result.rows[0];
    }
    throw new InternalServerErrorException("Benzersiz kanal adresi oluşturulamadı.");
  }

  private toAuthenticatedUser(
    id: string,
    displayName: string,
    role: "user" | "moderator" | "admin",
    discordUserId: string,
    avatarHash: string | null,
    channel: ChannelRow
  ): AuthenticatedUser {
    return {
      id,
      displayName,
      role,
      avatarUrl: discordAvatarUrl(discordUserId, avatarHash),
      channel: { id: channel.id, handle: channel.handle, displayName: channel.display_name }
    };
  }
}
