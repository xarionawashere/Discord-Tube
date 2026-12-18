import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { DatabaseModule } from "../database/database.module";
import { StorageModule } from "../storage/storage.module";
import { UploadsController } from "./uploads.controller";
import { UploadQueueService } from "./upload-queue.service";
import { UploadsService } from "./uploads.service";

@Module({
  imports: [AuthModule, DatabaseModule, StorageModule],
  controllers: [UploadsController],
  providers: [UploadsService, UploadQueueService]
})
export class UploadsModule {}
