import { Body, Controller, Headers, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { CreateInternalEventDto } from "./dto/create-internal-event.dto";
import { InternalEventsService } from "./internal-events.service";

@Controller("internal/events")
export class InternalEventsController {
  constructor(private readonly events: InternalEventsService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  create(
    @Headers("x-internal-api-key") suppliedKey: string | undefined,
    @Body() body: CreateInternalEventDto
  ) {
    return this.events.enqueue(suppliedKey, body);
  }
}
