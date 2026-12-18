import { Controller, Get, Param, Query } from "@nestjs/common";
import { ListVideosQueryDto } from "./dto/list-videos-query.dto";
import { VideosService } from "./videos.service";

@Controller("videos")
export class VideosController {
  constructor(private readonly videos: VideosService) {}

  @Get()
  async list(@Query() query: ListVideosQueryDto) {
    const items = await this.videos.list(query);
    return {
      items,
      page: {
        limit: query.limit,
        offset: query.offset,
        returned: items.length
      }
    };
  }

  @Get(":id")
  getOne(@Param("id") idOrSlug: string) {
    return this.videos.getPublicByIdOrSlug(idOrSlug);
  }
}
