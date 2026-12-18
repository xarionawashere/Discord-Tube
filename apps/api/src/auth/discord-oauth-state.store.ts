import { randomBytes } from "node:crypto";
import type { Request } from "express";
import oauth2 = require("passport-oauth2");
import { DatabaseService } from "../database/database.service";
import {
  OAUTH_BINDING_COOKIE_NAME,
  OAUTH_STATE_TTL_SECONDS,
  OAUTH_CALLBACK_PATH,
  oauthBindingCookieHeader,
  readCookieValue,
  sha256Hex
} from "./auth.security";

export class DiscordOAuthStateStore implements oauth2.StateStore {
  constructor(private readonly database: DatabaseService) {}

  store(req: Request, callback: oauth2.StateStoreStoreCallback): void;
  store(req: Request, meta: oauth2.Metadata, callback: oauth2.StateStoreStoreCallback): void;
  store(
    req: Request,
    metaOrCallback: oauth2.Metadata | oauth2.StateStoreStoreCallback,
    optionalCallback?: oauth2.StateStoreStoreCallback
  ): void {
    const callback = typeof metaOrCallback === "function" ? metaOrCallback : optionalCallback;
    if (!callback) return;

    void this.createState(req).then(
      (state) => callback(null, state),
      (error: unknown) => callback(error instanceof Error ? error : new Error("OAuth state could not be stored."))
    );
  }

  verify(req: Request, state: string, callback: oauth2.StateStoreVerifyCallback): void;
  verify(req: Request, state: string, meta: oauth2.Metadata, callback: oauth2.StateStoreVerifyCallback): void;
  verify(
    req: Request,
    state: string,
    metaOrCallback: oauth2.Metadata | oauth2.StateStoreVerifyCallback,
    optionalCallback?: oauth2.StateStoreVerifyCallback
  ): void {
    const callback = typeof metaOrCallback === "function" ? metaOrCallback : optionalCallback;
    if (!callback) return;

    void this.consumeState(req, state).then(
      (valid) => callback(null, valid, undefined),
      (error: unknown) => callback(error instanceof Error ? error : new Error("OAuth state could not be verified."), false, undefined)
    );
  }

  private async createState(req: Request): Promise<string> {
    if (!req.res) throw new Error("OAuth response context is unavailable.");
    const state = randomBytes(32).toString("base64url");
    const binding = randomBytes(32).toString("base64url");
    const secure = process.env.NODE_ENV === "production";

    await this.database.query("DELETE FROM oauth_states WHERE expires_at <= now()");
    await this.database.query(
      "INSERT INTO oauth_states (state_hash, binding_hash, expires_at) VALUES ($1, $2, now() + ($3::int * interval '1 second'))",
      [sha256Hex(state), sha256Hex(binding), OAUTH_STATE_TTL_SECONDS]
    );
    req.res.append("Set-Cookie", oauthBindingCookieHeader(binding, secure));
    return state;
  }

  private async consumeState(req: Request, suppliedState: string): Promise<boolean> {
    if (!req.res) throw new Error("OAuth response context is unavailable.");
    const secure = process.env.NODE_ENV === "production";
    const binding = readCookieValue(req.headers.cookie, OAUTH_BINDING_COOKIE_NAME);
    req.res.append("Set-Cookie", oauthBindingCookieHeader("", secure, true));

    if (!suppliedState || !binding || !/^[A-Za-z0-9_-]{40,64}$/.test(suppliedState)) return false;
    const result = await this.database.query<{ state_hash: string }>(
      "DELETE FROM oauth_states WHERE state_hash = $1 AND binding_hash = $2 AND expires_at > now() RETURNING state_hash",
      [sha256Hex(suppliedState), sha256Hex(binding)]
    );
    return result.rows.length === 1;
  }
}
