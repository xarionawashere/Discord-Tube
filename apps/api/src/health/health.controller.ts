import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { DatabaseService } from "../database/database.service";

@Controller("health")
export class HealthController {
  constructor(private readonly database: DatabaseService) {}

  @Get("live")
  live() {
    return { status: "ok", service: "discord-tube-api", timestamp: new Date().toISOString() };
  }

  @Get("ready")
  async ready() {
    try {
      await this.database.query("SELECT 1");
      return { status: "ready", dependencies: { database: "ok" }, timestamp: new Date().toISOString() };
    } catch {
      throw new ServiceUnavailableException({
        status: "not_ready",
        dependencies: { database: "unavailable" }
      });
    }
  }
}
