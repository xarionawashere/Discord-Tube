import { Controller, Get, Param, Query, Req, UnauthorizedException } from "@nestjs/common";
import type { Request } from "express";
import { AuthService } from "../auth/auth.service";
import { readCookieValue, SESSION_COOKIE_NAME } from "../auth/auth.security";
import { ListVideosQueryDto } from "./dto/list-videos-query.dto";
import { VideosService } from "./videos.service";

@Controller("videos")
export class VideosController {
  constructor(
    private readonly videos: VideosService,
    private readonly auth: AuthService
  ) {}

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
  async getOne(@Param("id") idOrSlug: string, @Req() request: Request) {
    const token = readCookieValue(request.headers.cookie, SESSION_COOKIE_NAME);
    let userId: string | null = null;
    if (token) {
      try {
        userId = (await this.auth.currentUser(token)).id;
      } catch (error) {
        if (!(error instanceof UnauthorizedException)) throw error;
      }
    }
    const video = await this.videos.getForViewer(idOrSlug, userId);
    return {
      ...video,
      thumbnailUrl: video.thumbnail_key ? "/api/v1/videos/" + video.id + "/playback/thumbnail.jpg" : null,
      playbackUrl: video.playback_manifest_key ? "/api/v1/videos/" + video.id + "/playback/index.m3u8" : null
    };
  }
}
