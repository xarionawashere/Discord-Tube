import {
  Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards
} from "@nestjs/common";
import type { AuthenticatedRequest } from "../auth/session-auth.guard";
import { SessionAuthGuard } from "../auth/session-auth.guard";
import { CreateUploadDto } from "./upload.dto";
import { UploadsService } from "./uploads.service";

@Controller("uploads")
@UseGuards(SessionAuthGuard)
export class UploadsController {
  constructor(private readonly uploads: UploadsService) {}

  @Post()
  create(@Req() request: AuthenticatedRequest, @Body() dto: CreateUploadDto) {
    return this.uploads.create(request.authUser!, dto);
  }

  @Post(":sessionId/complete")
  complete(
    @Req() request: AuthenticatedRequest,
    @Param("sessionId", new ParseUUIDPipe()) sessionId: string
  ) {
    return this.uploads.complete(request.authUser!, sessionId);
  }

  @Get(":sessionId")
  status(
    @Req() request: AuthenticatedRequest,
    @Param("sessionId", new ParseUUIDPipe()) sessionId: string
  ) {
    return this.uploads.status(request.authUser!, sessionId);
  }
}
