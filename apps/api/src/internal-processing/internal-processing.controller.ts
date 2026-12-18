import {
  Body, Controller, Headers, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post,
  UnauthorizedException, InternalServerErrorException
} from "@nestjs/common";
import { DatabaseService } from "../database/database.service";
import { safeEqual } from "../internal-events/event-security";
import { ProcessingCompleteDto, ProcessingFailedDto, ProcessingStartedDto } from "./processing.dto";

@Controller("internal/processing")
export class InternalProcessingController {
  constructor(private readonly database: DatabaseService) {}

  @Post(":videoId/started")
  @HttpCode(HttpStatus.NO_CONTENT)
  async started(
    @Headers("x-internal-api-key") suppliedKey: string | undefined,
    @Param("videoId", new ParseUUIDPipe()) videoId: string,
    @Body() body: ProcessingStartedDto
  ): Promise<void> {
    this.assertInternalKey(suppliedKey);
    await this.database.transaction(async (client) => {
      const jobResult = await client.query<{ id: string; status: string }>(
        "SELECT id, status FROM processing_jobs WHERE id = $1 AND video_id = $2 FOR UPDATE",
        [body.processingJobId, videoId]
      );
      const job = jobResult.rows[0];
      if (!job) throw new UnauthorizedException("İşleme işi bulunamadı.");
      if (job.status === "completed" || job.status === "failed") return;
      await client.query(
        "UPDATE processing_jobs SET status = 'processing', started_at = COALESCE(started_at, now()) WHERE id = $1 AND video_id = $2",
        [body.processingJobId, videoId]
      );
      await client.query(
        "UPDATE videos SET status = 'processing', processing_status = 'processing', updated_at = now() " +
          "WHERE id = $1 AND processing_status IN ('queued', 'processing') AND deleted_at IS NULL",
        [videoId]
      );
    });
  }

  @Post(":videoId/complete")
  @HttpCode(HttpStatus.NO_CONTENT)
  async complete(
    @Headers("x-internal-api-key") suppliedKey: string | undefined,
    @Param("videoId", new ParseUUIDPipe()) videoId: string,
    @Body() body: ProcessingCompleteDto
  ): Promise<void> {
    this.assertInternalKey(suppliedKey);
    if (body.thumbnailKey !== "derived/" + videoId + "/thumbnail.jpg" ||
        body.playbackManifestKey !== "derived/" + videoId + "/index.m3u8") {
      throw new UnauthorizedException("İşleme sonucu video kimliğiyle eşleşmiyor.");
    }

    await this.database.transaction(async (client) => {
      const jobResult = await client.query<{ id: string; status: string }>(
        "SELECT id, status FROM processing_jobs WHERE id = $1 AND video_id = $2 FOR UPDATE",
        [body.processingJobId, videoId]
      );
      const job = jobResult.rows[0];
      if (!job) throw new UnauthorizedException("İşleme işi bulunamadı.");
      if (job.status === "completed") return;
      if (job.status === "failed") throw new UnauthorizedException("Başarısız iş tamamlanmış olarak işaretlenemez.");

      const updated = await client.query(
        "UPDATE videos SET status = 'pending_review', processing_status = 'ready', moderation_status = 'pending', " +
          "duration_seconds = $2, thumbnail_key = $3, playback_manifest_key = $4, updated_at = now() " +
          "WHERE id = $1 AND processing_status IN ('queued', 'processing') AND deleted_at IS NULL",
        [videoId, body.durationSeconds, body.thumbnailKey, body.playbackManifestKey]
      );
      if (updated.rowCount !== 1) {
        throw new InternalServerErrorException("Video durumu işleme sonucuyla eşleştirilemedi.");
      }
      await client.query(
        "UPDATE processing_jobs SET status = 'completed', completed_at = now(), error_code = NULL, error_message = NULL " +
          "WHERE id = $1 AND video_id = $2",
        [body.processingJobId, videoId]
      );
    });
  }

  @Post(":videoId/failed")
  @HttpCode(HttpStatus.NO_CONTENT)
  async failed(
    @Headers("x-internal-api-key") suppliedKey: string | undefined,
    @Param("videoId", new ParseUUIDPipe()) videoId: string,
    @Body() body: ProcessingFailedDto
  ): Promise<void> {
    this.assertInternalKey(suppliedKey);
    await this.database.transaction(async (client) => {
      const jobResult = await client.query<{ status: string }>(
        "SELECT status FROM processing_jobs WHERE id = $1 AND video_id = $2 FOR UPDATE",
        [body.processingJobId, videoId]
      );
      const job = jobResult.rows[0];
      if (!job || job.status === "completed") return;
      await client.query(
        "UPDATE processing_jobs SET status = 'failed', error_code = $3, error_message = $4, completed_at = now() " +
          "WHERE id = $1 AND video_id = $2",
        [body.processingJobId, videoId, body.errorCode, body.message.slice(0, 1000)]
      );
      await client.query(
        "UPDATE videos SET status = 'failed', processing_status = 'failed', updated_at = now() " +
          "WHERE id = $1 AND processing_status <> 'ready' AND deleted_at IS NULL",
        [videoId]
      );
    });
  }

  private assertInternalKey(supplied: string | undefined): void {
    const expected = process.env.INTERNAL_API_KEY;
    if (!expected || expected.length < 32) {
      throw new InternalServerErrorException("Dahili API anahtarı yapılandırılmamış.");
    }
    if (!supplied || !safeEqual(supplied, expected)) {
      throw new UnauthorizedException("Dahili işleme isteği yetkisiz.");
    }
  }
}
