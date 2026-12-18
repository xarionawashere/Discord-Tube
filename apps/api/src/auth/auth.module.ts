import { Module } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module";
import { AuthController } from "./auth.controller";
import { AuthRepository } from "./auth.repository";
import { AuthService } from "./auth.service";
import { DiscordOAuthStateStore } from "./discord-oauth-state.store";
import { DiscordStrategyRegistrar } from "./discord.strategy";

@Module({
  imports: [DatabaseModule],
  controllers: [AuthController],
  providers: [AuthRepository, AuthService, DiscordOAuthStateStore, DiscordStrategyRegistrar]
})
export class AuthModule {}
