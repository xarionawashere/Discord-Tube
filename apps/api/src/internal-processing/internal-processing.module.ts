import { Module } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module";
import { InternalProcessingController } from "./internal-processing.controller";

@Module({
  imports: [DatabaseModule],
  controllers: [InternalProcessingController]
})
export class InternalProcessingModule {}
