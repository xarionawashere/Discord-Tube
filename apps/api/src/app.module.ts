import { Module } from "@nestjs/common";
import { DatabaseModule } from "./database/database.module";
import { HealthModule } from "./health/health.module";
import { VideosModule } from "./videos/videos.module";
import { InternalEventsModule } from "./internal-events/internal-events.module";

@Module({
  imports: [DatabaseModule, HealthModule, VideosModule, InternalEventsModule]
})
export class AppModule {}
