import { Injectable } from "@nestjs/common";
import { DatabaseService } from "../database/database.service";
import type { ListVideosQueryDto } from "./dto/list-videos-query.dto";

export type PublicVideoRecord = {
  id: string;
  slug: string;
  title: string;
  description: string;
  thumbnail_key: string | null;
  playback_manifest_key?: string | null;
  duration_seconds: number | null;
  view_count: string | number;
  published_at: Date | null;
  channel_handle: string;
  channel_name: string;
};

export type VideoWatchRecord = {
  id: string;
  slug: string;
  title: string;
  description: string;
  thumbnail_key: string | null;
  playback_manifest_key: string | null;
  duration_seconds: number | null;
  view_count: string | number;
  published_at: Date | null;
  visibility: "public" | "unlisted" | "private";
  status: string;
  processing_status: string;
  moderation_status: string;
  channel_handle: string;
  channel_name: string;
  is_owner: boolean;
};

const PUBLIC_VIDEO_PREDICATE = `
  v.status = 'published'
  AND v.processing_status = 'ready'
  AND v.visibility = 'public'
  AND v.moderation_status IN ('approved', 'not_required')
  AND v.deleted_at IS NULL
`;

const PUBLIC_VIDEO_COLUMNS = `
  v.id, v.slug, v.title, v.description, v.thumbnail_key, v.playback_manifest_key, v.duration_seconds,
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

  async findForViewer(idOrSlug: string, userId: string | null): Promise<VideoWatchRecord | undefined> {
    const result = await this.database.query(
      `SELECT ${PUBLIC_VIDEO_COLUMNS}, v.visibility, v.status, v.processing_status, v.moderation_status,
              (c.user_id = $2::uuid) AS is_owner
         FROM videos v
         JOIN channels c ON c.id = v.channel_id
        WHERE v.deleted_at IS NULL
          AND v.processing_status = 'ready'
          AND (v.id::text = $1 OR v.slug = $1)
          AND (
            c.user_id = $2::uuid
            OR (
              v.status = 'published'
              AND v.visibility IN ('public', 'unlisted')
              AND v.moderation_status IN ('approved', 'not_required')
            )
          )
        LIMIT 1`,
      [idOrSlug, userId]
    );
    return result.rows[0] as VideoWatchRecord | undefined;
  }

  async findPlaybackAccess(idOrSlug: string, userId: string | null): Promise<VideoWatchRecord | undefined> {
    const result = await this.database.query(
      `SELECT v.id, v.slug, v.visibility, v.status, v.processing_status, v.moderation_status,
              v.thumbnail_key, v.playback_manifest_key, c.user_id = $2::uuid AS is_owner
         FROM videos v
         JOIN channels c ON c.id = v.channel_id
        WHERE v.deleted_at IS NULL
          AND v.processing_status = 'ready'
          AND (v.id::text = $1 OR v.slug = $1)
          AND (
            c.user_id = $2::uuid
            OR (
              v.status = 'published'
              AND v.visibility IN ('public', 'unlisted')
              AND v.moderation_status IN ('approved', 'not_required')
            )
          )
        LIMIT 1`,
      [idOrSlug, userId]
    );
    return result.rows[0] as VideoWatchRecord | undefined;
  }
}
