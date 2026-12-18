import { BadRequestException, Body, Controller, Headers, HttpCode, HttpStatus, InternalServerErrorException, Post, UnauthorizedException } from "@nestjs/common";
import { timingSafeEqual } from "node:crypto";
import { DatabaseService } from "../database/database.service";

const allowedEventTypes = new Set([
  "video.published",
  "video.reported",
  "moderation.review_required",
  "moderation.action",
  "user.registered",
  "platform.event",
  "platform.incident",
  "announcement.published"
]);

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

@Controller("internal/events")
export class InternalEventsController {
  constructor(private readonly database: DatabaseService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  async create(
    @Headers("x-internal-api-key") suppliedKey: string | undefined,
    @Body() body: { eventType?: unknown; payload?: unknown }
  ) {
    const expectedKey = process.env.INTERNAL_API_KEY;
    if (!expectedKey || expectedKey.length < 32) {
      throw new InternalServerErrorException("Internal event intake is not configured.");
    }
    if (!suppliedKey || !safeEqual(suppliedKey, expectedKey)) {
      throw new UnauthorizedException("Unauthorized internal event request.");
    }
    if (typeof body?.eventType !== "string" || !allowedEventTypes.has(body.eventType)) {
      throw new BadRequestException("Unsupported event type.");
    }
    if (!body.payload || typeof body.payload !== "object" || Array.isArray(body.payload)) {
      throw new BadRequestException("Payload must be a JSON object.");
    }
    const serialized = JSON.stringify(body.payload);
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
