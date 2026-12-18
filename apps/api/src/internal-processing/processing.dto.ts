import { Type } from "class-transformer";
import { IsIn, IsInt, IsString, IsUUID, Max, MaxLength, Min } from "class-validator";

export class ProcessingStartedDto {
  @IsUUID()
  processingJobId!: string;
}

export class ProcessingCompleteDto {
  @IsUUID()
  processingJobId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(21600)
  durationSeconds!: number;

  @IsString()
  @MaxLength(200)
  thumbnailKey!: string;

  @IsString()
  @MaxLength(200)
  playbackManifestKey!: string;
}

export class ProcessingFailedDto {
  @IsUUID()
  processingJobId!: string;

  @IsString()
  @IsIn(["SOURCE_MISSING", "FFMPEG_FAILED", "STORAGE_FAILED", "PROCESSING_FAILED"])
  errorCode!: "SOURCE_MISSING" | "FFMPEG_FAILED" | "STORAGE_FAILED" | "PROCESSING_FAILED";

  @IsString()
  @MaxLength(1000)
  message!: string;
}
