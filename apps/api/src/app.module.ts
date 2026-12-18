import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module";
import { DatabaseModule } from "./database/database.module";
import { HealthModule } from "./health/health.module";
import { InternalEventsModule } from "./internal-events/internal-events.module";
import { InternalProcessingModule } from "./internal-processing/internal-processing.module";
import { StorageModule } from "./storage/storage.module";
import { UploadsModule } from "./uploads/uploads.module";
import { VideosModule } from "./videos/videos.module";

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    StorageModule,
    UploadsModule,
    InternalProcessingModule,
    HealthModule,
    VideosModule,
    InternalEventsModule
  ]
})
export class AppModule {}
