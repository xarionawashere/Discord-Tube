import { Type } from "class-transformer";
import { IsDefined, IsIn, IsObject } from "class-validator";
import { ALLOWED_INTERNAL_EVENT_TYPES } from "../event-security";

export class CreateInternalEventDto {
  @IsIn(Array.from(ALLOWED_INTERNAL_EVENT_TYPES))
  eventType!: string;

  @Type(() => Object)
  @IsDefined()
  @IsObject()
  payload!: Record<string, unknown>;
}
