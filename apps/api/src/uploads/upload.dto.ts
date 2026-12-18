import { Type } from "class-transformer";
import { IsIn, IsInt, IsOptional, IsString, Max, Min, MaxLength, MinLength } from "class-validator";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024 * 1024;
export const ALLOWED_VIDEO_MIME_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/x-matroska"
] as const;
export const ALLOWED_CATEGORY_SLUGS = [
  "technology", "gaming", "music", "science", "education", "cinematic", "design", "lifestyle"
] as const;

export class CreateUploadDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  description?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  fileName!: string;

  @IsString()
  @IsIn(ALLOWED_VIDEO_MIME_TYPES)
  mimeType!: (typeof ALLOWED_VIDEO_MIME_TYPES)[number];

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_UPLOAD_BYTES)
  size!: number;

  @IsOptional()
  @IsString()
  @IsIn(ALLOWED_CATEGORY_SLUGS)
  categorySlug?: (typeof ALLOWED_CATEGORY_SLUGS)[number];

  @IsOptional()
  @IsString()
  @IsIn(["private", "unlisted", "public"])
  visibility?: "private" | "unlisted" | "public";
}
