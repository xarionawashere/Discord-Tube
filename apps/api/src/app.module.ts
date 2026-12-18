import { Module } from "@nestjs/common";
import { DatabaseModule } from "./database/database.module";
import { HealthController } from "./health/health.controller";
import { VideosController } from "./videos/videos.controller";
import { InternalEventsController } from "./internal-events/internal-events.controller";

@Module({
  imports: [DatabaseModule],
  controllers: [HealthController, VideosController, InternalEventsController]
})
export class AppModule {}
