import { Injectable, NotFoundException } from "@nestjs/common";
import type { ListVideosQueryDto } from "./dto/list-videos-query.dto";
import { VideosRepository, type PublicVideoRecord } from "./videos.repository";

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
}
