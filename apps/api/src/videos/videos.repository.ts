import { Injectable } from "@nestjs/common";
import { DatabaseService } from "../database/database.service";
import type { ListVideosQueryDto } from "./dto/list-videos-query.dto";

export type PublicVideoRecord = {
  id: string;
  slug: string;
  title: string;
  description: string;
  thumbnail_key: string | null;
  duration_seconds: number | null;
  view_count: string | number;
  published_at: Date | null;
  channel_handle: string;
  channel_name: string;
};

const PUBLIC_VIDEO_PREDICATE = `
  v.status = 'published'
  AND v.processing_status = 'ready'
  AND v.visibility = 'public'
  AND v.moderation_status IN ('approved', 'not_required')
  AND v.deleted_at IS NULL
`;

const PUBLIC_VIDEO_COLUMNS = `
  v.id, v.slug, v.title, v.description, v.thumbnail_key, v.duration_seconds,
  v.view_count, v.published_at, c.handle AS channel_handle, c.display_name AS channel_name
`;

@Injectable()
export class VideosRepository {
  constructor(private readonly database: DatabaseService) {}

  async list(query: ListVideosQueryDto): Promise<PublicVideoRecord[]> {
    const result = await this.database.query(
      `SELECT ${PUBLIC_VIDEO_COLUMNS}
         FROM videos v
         JOIN channels c ON c.id = v.channel_id
        WHERE ${PUBLIC_VIDEO_PREDICATE}
        ORDER BY v.published_at DESC NULLS LAST, v.created_at DESC
        LIMIT $1 OFFSET $2`,
      [query.limit, query.offset]
    );
    return result.rows as PublicVideoRecord[];
  }

  async findPublicByIdOrSlug(idOrSlug: string): Promise<PublicVideoRecord | undefined> {
    const result = await this.database.query(
      `SELECT ${PUBLIC_VIDEO_COLUMNS}
         FROM videos v
         JOIN channels c ON c.id = v.channel_id
        WHERE ${PUBLIC_VIDEO_PREDICATE}
          AND (v.id::text = $1 OR v.slug = $1)
        LIMIT 1`,
      [idOrSlug]
    );
    return result.rows[0] as PublicVideoRecord | undefined;
  }
}
