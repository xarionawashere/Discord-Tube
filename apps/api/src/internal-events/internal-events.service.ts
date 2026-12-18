import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException
} from "@nestjs/common";
import { DatabaseService } from "../database/database.service";
import { ALLOWED_INTERNAL_EVENT_TYPES, isJsonObject, safeEqual } from "./event-security";

export type CreateInternalEventInput = {
  eventType?: unknown;
  payload?: unknown;
};

@Injectable()
export class InternalEventsService {
  constructor(private readonly database: DatabaseService) {}

  async enqueue(suppliedKey: string | undefined, body: CreateInternalEventInput) {
    const expectedKey = process.env.INTERNAL_API_KEY;
    if (!expectedKey || expectedKey.length < 32) {
      throw new InternalServerErrorException("Internal event intake is not configured.");
    }
    if (!suppliedKey || !safeEqual(suppliedKey, expectedKey)) {
      throw new UnauthorizedException("Unauthorized internal event request.");
    }
    if (typeof body?.eventType !== "string" || !ALLOWED_INTERNAL_EVENT_TYPES.has(body.eventType)) {
      throw new BadRequestException("Unsupported event type.");
    }
    if (!isJsonObject(body.payload)) {
      throw new BadRequestException("Payload must be a JSON object.");
    }

    let serialized: string;
    try {
      serialized = JSON.stringify(body.payload);
    } catch {
      throw new BadRequestException("Payload must be serializable JSON.");
    }
    if (Buffer.byteLength(serialized, "utf8") > 16_384) {
      throw new BadRequestException("Payload exceeds the 16 KiB limit.");
    }

    const result = await this.database.query(
      "INSERT INTO notification_outbox (event_type, payload) VALUES ($1, $2::jsonb) RETURNING id, created_at",
      [body.eventType, serialized]
    );
    return { accepted: true, eventId: result.rows[0]?.id, createdAt: result.rows[0]?.created_at };
  }
}
