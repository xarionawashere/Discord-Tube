import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { DatabaseService } from "../database/database.service";
import type { AuthenticatedUser } from "../auth/auth.repository";
import { ObjectStorageService } from "../storage/storage.service";
import { CreateUploadDto, MAX_UPLOAD_BYTES } from "./upload.dto";
import { UploadQueueService } from "./upload-queue.service";

const UPLOAD_URL_TTL_SECONDS = 15 * 60;

type CreatedUpload = {
  uploadSessionId: string;
  videoId: string;
  slug: string;
  storageKey: string;
  expiresAt: Date | string;
};

type UploadStatusRow = {
  upload_session_id: string;
  video_id: string;
  slug: string;
  title: string;
  upload_status: string;
  video_status: string;
  processing_status: string;
  moderation_status: string;
  expires_at: Date | string;
  duration_seconds: number | null;
};

function safeFilename(value: string): string {
  const basename = value.replace(/\\/g, "/").split("/").pop() ?? "";
  const normalized = basename.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 255);
  if (!normalized || normalized === "." || normalized === "..") {
    throw new BadRequestException("Dosya adı geçersiz.");
  }
  return normalized;
}

function slugFromTitle(title: string, id: string): string {
  const base = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 130)
    .replace(/-+$/g, "") || "video";
  return base + "-" + id.slice(0, 8);
}

@Injectable()
export class UploadsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly storage: ObjectStorageService,
    private readonly queue: UploadQueueService
  ) {}

  async create(user: AuthenticatedUser, dto: CreateUploadDto) {
    if (!Number.isSafeInteger(dto.size) || dto.size <= 0 || dto.size > MAX_UPLOAD_BYTES) {
      throw new BadRequestException("Dosya boyutu 1 bayt ile 8 GiB arasında olmalı.");
    }
    const filename = safeFilename(dto.fileName);
    const mimeType = dto.mimeType;
    const videoId = randomUUID();
    const uploadSessionId = randomUUID();
    const storageKey = "originals/" + user.id + "/" + videoId + "/source";
    const slug = slugFromTitle(dto.title.trim(), videoId);
    const description = (dto.description ?? "").trim();
    const visibility = dto.visibility ?? "private";
    const uploadUrl = await this.storage.createSignedUploadUrl(storageKey, mimeType, UPLOAD_URL_TTL_SECONDS);
    const created = await this.database.transaction(async (client) => {
      const channelResult = await client.query<{ id: string }>(
        "SELECT id FROM channels WHERE user_id = $1 LIMIT 1",
        [user.id]
      );
      const channel = channelResult.rows[0];
      if (!channel) throw new ConflictException("Kullanıcı kanalı bulunamadı; tekrar Discord girişi yapın.");

      let categoryId: string | undefined;
      if (dto.categorySlug) {
        const categoryResult = await client.query<{ id: string }>(
          "SELECT id FROM categories WHERE slug = $1 AND is_active = true LIMIT 1",
          [dto.categorySlug]
        );
        categoryId = categoryResult.rows[0]?.id;
        if (!categoryId) throw new BadRequestException("Seçilen kategori kullanılamıyor.");
      }

      await client.query(
        "INSERT INTO videos " +
          "(id, channel_id, slug, title, description, status, visibility, processing_status, moderation_status, original_asset_key) " +
          "VALUES ($1, $2, $3, $4, $5, 'uploading', $6, 'not_started', 'pending', $7)",
        [videoId, channel.id, slug, dto.title.trim(), description, visibility, storageKey]
      );
      if (categoryId) {
        await client.query("INSERT INTO video_categories (video_id, category_id) VALUES ($1, $2)", [videoId, categoryId]);
      }
      const session = await client.query<{ expires_at: Date | string }>(
        "INSERT INTO upload_sessions " +
          "(id, user_id, video_id, storage_key, original_filename, declared_mime_type, expected_bytes, expires_at) " +
          "VALUES ($1, $2, $3, $4, $5, $6, $7, now() + ($8::int * interval '1 second')) " +
          "RETURNING expires_at",
        [uploadSessionId, user.id, videoId, storageKey, filename, mimeType, dto.size, UPLOAD_URL_TTL_SECONDS]
      );
      return session.rows[0];
    });

    return {
      uploadSessionId,
      videoId,
      slug,
      uploadUrl,
      method: "PUT",
      headers: { "Content-Type": mimeType },
      expiresAt: created?.expires_at ?? new Date(Date.now() + UPLOAD_URL_TTL_SECONDS * 1000).toISOString(),
      maximumBytes: MAX_UPLOAD_BYTES
    };
  }

  async complete(user: AuthenticatedUser, uploadSessionId: string) {
    const sessionResult = await this.database.query<{
      id: string;
      video_id: string;
      storage_key: string;
      original_filename: string;
      declared_mime_type: string | null;
      expected_bytes: string | number;
      status: string;
      expires_at: Date | string;
    }>(
      "SELECT id, video_id, storage_key, original_filename, declared_mime_type, expected_bytes, status, expires_at " +
        "FROM upload_sessions WHERE id = $1 AND user_id = $2 LIMIT 1",
      [uploadSessionId, user.id]
    );
    const session = sessionResult.rows[0];
    if (!session) throw new NotFoundException("Yükleme oturumu bulunamadı.");

    if (session.status === "uploaded") {
      return this.status(user, uploadSessionId);
    }
    if (!["created", "uploading"].includes(session.status)) {
      throw new ConflictException("Bu yükleme oturumu artık tamamlanamaz.");
    }
    if (new Date(session.expires_at).getTime() <= Date.now()) {
      await this.database.query("UPDATE upload_sessions SET status = 'expired' WHERE id = $1 AND user_id = $2 AND status IN ('created', 'uploading')", [uploadSessionId, user.id]);
      throw new ConflictException("Yükleme bağlantısının süresi doldu; yeni yükleme başlatın.");
    }

    const object = await this.storage.head(session.storage_key);
    if (object.contentLength < 0) throw new BadRequestException("Dosya depolamada bulunamadı; yükleme tamamlanmadı.");
    const expectedBytes = Number(session.expected_bytes);
    if (object.contentLength !== expectedBytes) {
      throw new BadRequestException("Yüklenen dosyanın boyutu beklenen boyutla eşleşmiyor.");
    }
    if (object.contentType !== session.declared_mime_type) {
      throw new BadRequestException("Yüklenen dosyanın türü başlatılan yüklemeyle eşleşmiyor.");
    }

    const processingJobId = randomUUID();
    const committed = await this.database.transaction(async (client) => {
      const lockedResult = await client.query<{
        status: string;
        expires_at: Date | string;
        storage_key: string;
        original_filename: string;
        declared_mime_type: string | null;
        expected_bytes: string | number;
        video_id: string;
      }>(
        "SELECT status, expires_at, storage_key, original_filename, declared_mime_type, expected_bytes, video_id " +
          "FROM upload_sessions WHERE id = $1 AND user_id = $2 FOR UPDATE",
        [uploadSessionId, user.id]
      );
      const locked = lockedResult.rows[0];
      if (!locked) throw new NotFoundException("Yükleme oturumu bulunamadı.");
      if (locked.status === "uploaded") return { alreadyCompleted: true, videoId: locked.video_id, processingJobId: undefined };
      if (!["created", "uploading"].includes(locked.status) || new Date(locked.expires_at).getTime() <= Date.now()) {
        throw new ConflictException("Yükleme oturumu geçersiz veya süresi dolmuş.");
      }

      await client.query(
        "INSERT INTO video_assets (video_id, asset_kind, storage_key, mime_type, byte_size, checksum_sha256) " +
          "VALUES ($1, 'original', $2, $3, $4, $5) ON CONFLICT (video_id, asset_kind, storage_key) DO NOTHING",
        [locked.video_id, locked.storage_key, locked.declared_mime_type ?? "application/octet-stream", expectedBytes, object.eTag?.replace(/\"/g, "").slice(0, 64) ?? null]
      );
      await client.query(
        "UPDATE upload_sessions SET status = 'uploaded', received_bytes = expected_bytes, completed_at = now() " +
          "WHERE id = $1",
        [uploadSessionId]
      );
      await client.query(
        "UPDATE videos SET status = 'uploaded', processing_status = 'queued', updated_at = now() WHERE id = $1",
        [locked.video_id]
      );
      await client.query(
        "INSERT INTO processing_jobs (id, video_id, queue_job_id, status) VALUES ($1, $2, $1, 'queued')",
        [processingJobId, locked.video_id]
      );
      return { alreadyCompleted: false, videoId: locked.video_id, processingJobId };
    });

    if (!committed.alreadyCompleted && committed.processingJobId) {
      try {
        await this.queue.enqueue({
          videoId: committed.videoId,
          processingJobId: committed.processingJobId,
          sourceKey: session.storage_key
        });
      } catch (error) {
        await this.database.transaction(async (client) => {
          await client.query(
            "UPDATE processing_jobs SET status = 'failed', error_code = 'QUEUE_UNAVAILABLE', " +
              "error_message = 'Processing queue unavailable', completed_at = now() WHERE id = $1 AND status = 'queued'",
            [committed.processingJobId]
          );
          await client.query(
            "UPDATE videos SET status = 'failed', processing_status = 'failed', updated_at = now() " +
              "WHERE id = $1 AND processing_status = 'queued'",
            [committed.videoId]
          );
        });
        if (error instanceof ServiceUnavailableException) throw error;
        throw new ServiceUnavailableException("Video işleme kuyruğuna alınamadı.");
      }
    }
    return this.status(user, uploadSessionId);
  }

  async status(user: AuthenticatedUser, uploadSessionId: string) {
    const result = await this.database.query<UploadStatusRow>(
      "SELECT us.id AS upload_session_id, v.id AS video_id, v.slug, v.title, us.status AS upload_status, " +
        "v.status AS video_status, v.processing_status, v.moderation_status, us.expires_at, v.duration_seconds " +
        "FROM upload_sessions us JOIN videos v ON v.id = us.video_id " +
        "WHERE us.id = $1 AND us.user_id = $2 LIMIT 1",
      [uploadSessionId, user.id]
    );
    const row = result.rows[0];
    if (!row) throw new NotFoundException("Yükleme oturumu bulunamadı.");
    let uploadStatus = row.upload_status;
    if (uploadStatus === "created" && new Date(row.expires_at).getTime() <= Date.now()) uploadStatus = "expired";
    return {
      uploadSessionId: row.upload_session_id,
      videoId: row.video_id,
      slug: row.slug,
      title: row.title,
      uploadStatus,
      videoStatus: row.video_status,
      processingStatus: row.processing_status,
      moderationStatus: row.moderation_status,
      durationSeconds: row.duration_seconds,
      watchUrl: row.processing_status === "ready" ? "/watch/" + row.video_id : null
    };
  }
}
