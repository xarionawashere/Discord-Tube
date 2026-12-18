import { Controller, Get, NotFoundException, Param, Req, Res, UnauthorizedException } from "@nestjs/common";
import type { Request, Response } from "express";
import type { Readable } from "node:stream";
import { AuthService } from "../auth/auth.service";
import { readCookieValue, SESSION_COOKIE_NAME } from "../auth/auth.security";
import { ObjectStorageService } from "../storage/storage.service";
import { VideosService } from "./videos.service";

const ALLOWED_ASSET_NAME = /^(?:index\.m3u8|thumbnail\.jpg|segment_\d{5,8}\.ts)$/;

@Controller("videos")
export class VideoPlaybackController {
  constructor(
    private readonly videos: VideosService,
    private readonly auth: AuthService,
    private readonly storage: ObjectStorageService
  ) {}

  @Get(":id/playback/:assetName")
  async stream(
    @Param("id") idOrSlug: string,
    @Param("assetName") assetName: string,
    @Req() request: Request,
    @Res() response: Response
  ): Promise<void> {
    if (!ALLOWED_ASSET_NAME.test(assetName)) throw new NotFoundException("Video dosyası bulunamadı.");
    const token = readCookieValue(request.headers.cookie, SESSION_COOKIE_NAME);
    let userId: string | null = null;
    if (token) {
      try {
        userId = (await this.auth.currentUser(token)).id;
      } catch (error) {
        if (!(error instanceof UnauthorizedException)) throw error;
      }
    }
    const video = await this.videos.getPlaybackAccess(idOrSlug, userId);
    const expectedManifest = "derived/" + video.id + "/index.m3u8";
    if (video.playback_manifest_key !== expectedManifest) throw new NotFoundException("Video dosyası bulunamadı.");
    const key = "derived/" + video.id + "/" + assetName;
    const object = await this.storage.get(key);
    if (!object?.Body) throw new NotFoundException("Video dosyası bulunamadı.");

    const contentTypes: Record<string, string> = {
      "index.m3u8": "application/vnd.apple.mpegurl",
      "thumbnail.jpg": "image/jpeg"
    };
    response.status(200);
    response.setHeader("Content-Type", contentTypes[assetName] ?? "video/mp2t");
    response.setHeader("Cache-Control", video.is_owner ? "private, no-store" : "public, max-age=60");
    response.setHeader("X-Content-Type-Options", "nosniff");
    if (typeof object.ContentLength === "number") response.setHeader("Content-Length", object.ContentLength);
    const body = object.Body as Readable;
    body.on("error", () => response.destroy());
    body.pipe(response);
  }
}
