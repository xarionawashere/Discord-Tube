import { Module } from "@nestjs/common";
import { DatabaseModule } from "../database/database.module";
import { InternalEventsController } from "./internal-events.controller";
import { InternalEventsService } from "./internal-events.service";

@Module({
  imports: [DatabaseModule],
  controllers: [InternalEventsController],
  providers: [InternalEventsService]
})
export class InternalEventsModule {}
