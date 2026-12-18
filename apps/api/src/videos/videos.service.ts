import { Injectable, NotFoundException } from "@nestjs/common";
import type { ListVideosQueryDto } from "./dto/list-videos-query.dto";
import { VideosRepository, type PublicVideoRecord, type VideoWatchRecord } from "./videos.repository";

@Injectable()
export class VideosService {
  constructor(private readonly videos: VideosRepository) {}

  list(query: ListVideosQueryDto): Promise<PublicVideoRecord[]> {
    return this.videos.list(query);
  }

  async getPublicByIdOrSlug(idOrSlug: string): Promise<PublicVideoRecord> {
    const video = await this.videos.findPublicByIdOrSlug(idOrSlug);
    if (!video) {
      throw new NotFoundException("Video bulunamadı veya herkese açık değil.");
    }
    return video;
  }

  async getForViewer(idOrSlug: string, userId: string | null): Promise<VideoWatchRecord> {
    const video = await this.videos.findForViewer(idOrSlug, userId);
    if (!video) throw new NotFoundException("Video bulunamadı veya izleme izniniz yok.");
    return video;
  }

  async getPlaybackAccess(idOrSlug: string, userId: string | null): Promise<VideoWatchRecord> {
    const video = await this.videos.findPlaybackAccess(idOrSlug, userId);
    if (!video || !video.playback_manifest_key) {
      throw new NotFoundException("Video oynatmaya hazır değil veya izleme izniniz yok.");
    }
    return video;
  }
}
