import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { DatabaseModule } from "../database/database.module";
import { StorageModule } from "../storage/storage.module";
import { VideoPlaybackController } from "./video-playback.controller";
import { VideosController } from "./videos.controller";
import { VideosRepository } from "./videos.repository";
import { VideosService } from "./videos.service";

@Module({
  imports: [DatabaseModule, AuthModule, StorageModule],
  controllers: [VideosController, VideoPlaybackController],
  providers: [VideosService, VideosRepository]
})
export class VideosModule {}
