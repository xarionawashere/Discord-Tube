import { Injectable, OnModuleInit } from "@nestjs/common";
import passport from "passport";
import Discord = require("passport-discord");
import { DiscordOAuthStateStore } from "./discord-oauth-state.store";

@Injectable()
export class DiscordStrategyRegistrar implements OnModuleInit {
  constructor(private readonly stateStore: DiscordOAuthStateStore) {}

  onModuleInit(): void {
    const callbackURL =
      process.env.DISCORD_OAUTH_CALLBACK_URL ?? "http://localhost:4000/api/v1/auth/discord/callback";

    const strategy = new Discord(
      {
        clientID: process.env.DISCORD_OAUTH_CLIENT_ID ?? "not-configured",
        clientSecret: process.env.DISCORD_OAUTH_CLIENT_SECRET ?? "not-configured",
        callbackURL,
        scope: ["identify"],
        state: true,
        store: this.stateStore
      },
      (_accessToken, _refreshToken, profile, done) => done(null, profile)
    );

    passport.use("discord", strategy);
  }
}
