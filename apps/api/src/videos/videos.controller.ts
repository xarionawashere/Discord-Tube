import { Controller, Get, NotFoundException, Param, Query } from "@nestjs/common";
import { DatabaseService } from "../database/database.service";

@Controller("videos")
export class VideosController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  async list(@Query("limit") rawLimit?: string, @Query("offset") rawOffset?: string) {
    const parsedLimit = Number.parseInt(rawLimit ?? "24", 10);
    const parsedOffset = Number.parseInt(rawOffset ?? "0", 10);
    const limit = Number.isFinite(parsedLimit) ? Math.max(1, Math.min(parsedLimit, 60)) : 24;
    const offset = Number.isFinite(parsedOffset) ? Math.max(0, Math.min(parsedOffset, 100_000)) : 0;
    const result = await this.database.query(
      `SELECT v.id, v.slug, v.title, v.description, v.thumbnail_key, v.duration_seconds,
              v.view_count, v.published_at, c.handle AS channel_handle, c.display_name AS channel_name
         FROM videos v
         JOIN channels c ON c.id = v.channel_id
        WHERE v.status = 'published'
          AND v.processing_status = 'ready'
          AND v.visibility = 'public'
          AND v.moderation_status IN ('approved', 'not_required')
          AND v.deleted_at IS NULL
        ORDER BY v.published_at DESC NULLS LAST, v.created_at DESC
        LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    return { items: result.rows, page: { limit, offset } };
  }

  @Get(":id")
  async getOne(@Param("id") idOrSlug: string) {
    const result = await this.database.query(
      `SELECT v.id, v.slug, v.title, v.description, v.thumbnail_key, v.duration_seconds,
              v.view_count, v.published_at, c.handle AS channel_handle, c.display_name AS channel_name
         FROM videos v
         JOIN channels c ON c.id = v.channel_id
        WHERE (v.id::text = $1 OR v.slug = $1)
          AND v.status = 'published'
          AND v.processing_status = 'ready'
          AND v.visibility = 'public'
          AND v.moderation_status IN ('approved', 'not_required')
          AND v.deleted_at IS NULL
        LIMIT 1`,
      [idOrSlug]
    );
    const video = result.rows[0];
    if (!video) throw new NotFoundException("Video bulunamadı veya herkese açık değil.");
    return video;
  }
}
