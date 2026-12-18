import { timingSafeEqual } from "node:crypto";

export const ALLOWED_INTERNAL_EVENT_TYPES: ReadonlySet<string> = new Set([
  "video.published",
  "video.reported",
  "moderation.review_required",
  "moderation.action",
  "user.registered",
  "platform.event",
  "platform.incident",
  "announcement.published"
]);

export function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
