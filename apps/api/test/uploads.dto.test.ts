import "reflect-metadata";
import assert from "node:assert/strict";
import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import { test } from "node:test";
import { CreateUploadDto, MAX_UPLOAD_BYTES } from "../src/uploads/upload.dto.js";

test("upload metadata accepts supported video input and transforms its size", () => {
  const dto = plainToInstance(CreateUploadDto, {
    title: "  İlk video  ",
    fileName: "first-video.mp4",
    mimeType: "video/mp4",
    size: "5242880",
    categorySlug: "gaming",
    visibility: "private"
  });
  assert.equal(dto.size, 5_242_880);
  assert.equal(validateSync(dto).length, 0);
});

test("upload metadata rejects invalid file types, size, empty titles and unknown categories", () => {
  const cases = [
    { title: "x", fileName: "clip.exe", mimeType: "application/x-msdownload", size: "100" },
    { title: "", fileName: "clip.mp4", mimeType: "video/mp4", size: "100" },
    { title: "x", fileName: "clip.mp4", mimeType: "video/mp4", size: "0" },
    { title: "x", fileName: "clip.mp4", mimeType: "video/mp4", size: String(MAX_UPLOAD_BYTES + 1) },
    { title: "x", fileName: "clip.mp4", mimeType: "video/mp4", size: "3.5" },
    { title: "x", fileName: "clip.mp4", mimeType: "video/mp4", size: "100", categorySlug: "admin" }
  ];
  for (const value of cases) {
    const dto = plainToInstance(CreateUploadDto, value);
    assert.ok(validateSync(dto).length > 0, JSON.stringify(value));
  }
});
