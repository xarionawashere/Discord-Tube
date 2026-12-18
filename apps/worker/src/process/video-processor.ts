import type { Job } from "bullmq";
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client
} from "@aws-sdk/client-s3";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readdir, realpath, rm, stat } from "node:fs/promises";
import path from "node:path";
import type { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { WorkerConfiguration } from "../config.js";
import { runCommand } from "./run-command.js";

export type VideoProcessingJob = {
  sourcePath?: unknown;
  sourceKey?: unknown;
  videoId?: unknown;
  processingJobId?: unknown;
};

export type VideoProcessingResult = {
  durationSeconds: number;
  thumbnailPath: string;
  playlistPath: string;
  outputDirectory: string;
  thumbnailKey?: string;
  playbackManifestKey?: string;
};

type Runner = (command: string, args: string[], options?: { timeoutMs: number; maximumOutputBytes: number }) => Promise<string>;
type ProcessingError = Error & { processingCode?: "SOURCE_MISSING" | "FFMPEG_FAILED" | "STORAGE_FAILED" | "PROCESSING_FAILED" };

function isWithinDirectory(root: string, candidate: string): boolean {
  return candidate.startsWith(root + path.sep);
}

function processingError(message: string, code: ProcessingError["processingCode"]): ProcessingError {
  const error = new Error(message) as ProcessingError;
  error.processingCode = code;
  return error;
}

function createS3Client(config: WorkerConfiguration): S3Client {
  return new S3Client({
    region: config.s3Region,
    ...(config.s3Endpoint ? { endpoint: config.s3Endpoint } : {}),
    forcePathStyle: config.s3ForcePathStyle,
    ...(config.s3AccessKeyId && config.s3SecretAccessKey
      ? { credentials: { accessKeyId: config.s3AccessKeyId, secretAccessKey: config.s3SecretAccessKey } }
      : {})
  });
}

function contentTypeForFile(fileName: string): string {
  if (fileName.endsWith(".m3u8")) return "application/vnd.apple.mpegurl";
  if (fileName.endsWith(".ts")) return "video/mp2t";
  if (fileName.endsWith(".jpg") || fileName.endsWith(".jpeg")) return "image/jpeg";
  return "application/octet-stream";
}

async function sendWorkerCallback(
  config: WorkerConfiguration,
  videoId: string,
  pathName: "started" | "complete" | "failed",
  payload: Record<string, unknown>
): Promise<void> {
  if (config.internalApiKey.length < 32) {
    throw processingError("INTERNAL_API_KEY is not configured for worker callbacks.", "PROCESSING_FAILED");
  }
  let response: Response;
  try {
    response = await fetch(config.apiBaseUrl + "/api/v1/internal/processing/" + videoId + "/" + pathName, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Internal-Api-Key": config.internalApiKey
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000)
    });
  } catch {
    throw processingError("Could not reach the API processing callback.", "PROCESSING_FAILED");
  }
  if (!response.ok) {
    throw processingError("API processing callback returned HTTP " + response.status + ".", "PROCESSING_FAILED");
  }
}

async function uploadDerivedFiles(
  client: S3Client,
  bucket: string,
  localDirectory: string,
  keyPrefix: string
): Promise<void> {
  const entries = await readdir(localDirectory, { withFileTypes: true });
  if (!entries.some((entry) => entry.name === "index.m3u8" && entry.isFile()) ||
      !entries.some((entry) => entry.name === "thumbnail.jpg" && entry.isFile())) {
    throw processingError("FFmpeg output is missing a required playback asset.", "FFMPEG_FAILED");
  }

  for (const entry of entries) {
    if (!entry.isFile() || entry.isSymbolicLink()) {
      throw processingError("Unexpected file in generated media output.", "PROCESSING_FAILED");
    }
    const filePath = path.join(localDirectory, entry.name);
    const info = await stat(filePath);
    if (!info.isFile() || info.size <= 0) {
      throw processingError("Generated media asset is empty or invalid.", "FFMPEG_FAILED");
    }
    try {
      await client.send(new PutObjectCommand({
        Bucket: bucket,
        Key: keyPrefix + "/" + entry.name,
        Body: createReadStream(filePath),
        ContentLength: info.size,
        ContentType: contentTypeForFile(entry.name),
        CacheControl: entry.name === "index.m3u8" ? "private, max-age=30" : "private, max-age=86400"
      }));
    } catch {
      throw processingError("Generated media could not be stored.", "STORAGE_FAILED");
    }
  }
}

export async function resolveSourceFile(
  workRoot: string,
  candidate: unknown,
  maximumBytes: number
): Promise<string> {
  if (typeof candidate !== "string" || candidate.trim().length === 0) {
    throw new Error("Job requires a sourcePath.");
  }

  const root = await realpath(workRoot);
  const candidatePath = path.resolve(root, candidate);
  if (!isWithinDirectory(root, candidatePath)) {
    throw new Error("Source path is outside the isolated video workspace.");
  }

  const inputPath = await realpath(candidatePath);
  if (!isWithinDirectory(root, inputPath)) {
    throw new Error("Resolved source file is outside the isolated video workspace.");
  }

  const info = await stat(inputPath);
  if (!info.isFile()) throw new Error("Video source is not a regular file.");
  if (info.size <= 0 || info.size > maximumBytes) {
    throw new Error("Source file has an invalid size.");
  }
  return inputPath;
}

export function createVideoProcessor(
  config: WorkerConfiguration,
  runner: Runner = runCommand
) {
  return async function processVideo(job: Job<VideoProcessingJob>): Promise<VideoProcessingResult> {
    const jobId = String(job.id ?? job.data?.processingJobId ?? "job").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80) || "job";
    const sourceKey = typeof job.data?.sourceKey === "string" ? job.data.sourceKey : undefined;
    const videoId = typeof job.data?.videoId === "string" ? job.data.videoId : undefined;
    const storageJob = Boolean(sourceKey);

    if (storageJob) {
      const keyMatch = sourceKey?.match(/^originals\/([0-9a-f-]{36})\/([0-9a-f-]{36})\/source$/i);
      if (!videoId || !/^[0-9a-f-]{36}$/i.test(videoId) || !keyMatch || keyMatch[2]?.toLowerCase() !== videoId.toLowerCase()) {
        throw processingError("Queued source key is invalid.", "SOURCE_MISSING");
      }
      if (!config.s3Bucket || config.internalApiKey.length < 32) {
        throw processingError("Object storage or internal callback configuration is missing.", "PROCESSING_FAILED");
      }
    }

    const root = await realpath(config.workRoot);
    let outputDirectory = path.resolve(root, "derived", jobId);
    if (!isWithinDirectory(root, outputDirectory)) throw new Error("Output path is invalid.");
    let downloadDirectory: string | undefined;
    let client: S3Client | undefined;
    let sourcePath: string;
    let canonicalOutput: string | undefined;

    try {
      if (storageJob && sourceKey && videoId) {
        client = createS3Client(config);
        downloadDirectory = path.resolve(root, "downloads", videoId);
        if (!isWithinDirectory(root, downloadDirectory)) throw new Error("Download path is invalid.");
        await mkdir(downloadDirectory, { recursive: true });
        const downloadedPath = path.join(downloadDirectory, "source.bin");
        let object;
        try {
          object = await client.send(new GetObjectCommand({ Bucket: config.s3Bucket, Key: sourceKey }));
        } catch {
          throw processingError("Uploaded source file could not be found in object storage.", "SOURCE_MISSING");
        }
        if (typeof object.ContentLength === "number" &&
            (object.ContentLength <= 0 || object.ContentLength > config.maximumSourceBytes)) {
          throw processingError("Stored source file has an invalid size.", "SOURCE_MISSING");
        }
        if (!object.Body) throw processingError("Stored source file has no body.", "SOURCE_MISSING");
        try {
          await pipeline(object.Body as Readable, createWriteStream(downloadedPath, { flags: "wx" }));
        } catch {
          throw processingError("Source file could not be downloaded completely.", "STORAGE_FAILED");
        }
        sourcePath = await resolveSourceFile(config.workRoot, path.relative(root, downloadedPath), config.maximumSourceBytes);
        await sendWorkerCallback(config, videoId, "started", {
          processingJobId: String(job.id ?? job.data?.processingJobId ?? "")
        });
      } else {
        sourcePath = await resolveSourceFile(config.workRoot, job.data?.sourcePath, config.maximumSourceBytes);
      }

      await mkdir(outputDirectory, { recursive: true });
      canonicalOutput = await realpath(outputDirectory);
      if (!isWithinDirectory(root, canonicalOutput)) {
        throw new Error("Resolved output directory is outside the isolated video workspace.");
      }

      const commandOptions = {
        timeoutMs: config.commandTimeoutMs,
        maximumOutputBytes: config.maximumCommandOutputBytes
      };
      const durationRaw = await runner("ffprobe", [
        "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        sourcePath
      ], commandOptions);
      const duration = Number(durationRaw);
      if (!Number.isFinite(duration) || duration <= 0 || duration > 21600) {
        throw processingError("Could not determine a valid video duration.", "FFMPEG_FAILED");
      }

      const thumbnailPath = path.join(canonicalOutput, "thumbnail.jpg");
      const playlistPath = path.join(canonicalOutput, "index.m3u8");
      try {
        await runner("ffmpeg", [
          "-nostdin", "-y", "-hide_banner", "-loglevel", "error",
          "-i", sourcePath,
          "-frames:v", "1",
          "-vf", "scale=640:-2",
          thumbnailPath
        ], commandOptions);

        await runner("ffmpeg", [
          "-nostdin", "-y", "-hide_banner", "-loglevel", "error",
          "-i", sourcePath,
          "-c:v", "libx264",
          "-preset", "veryfast",
          "-crf", "24",
          "-c:a", "aac",
          "-b:a", "128k",
          "-f", "hls",
          "-hls_time", "6",
          "-hls_playlist_type", "vod",
          "-hls_segment_filename", path.join(canonicalOutput, "segment_%05d.ts"),
          playlistPath
        ], commandOptions);
      } catch (error) {
        const failed = error as ProcessingError;
        if (failed.processingCode) throw failed;
        throw processingError("FFmpeg could not transcode the uploaded video.", "FFMPEG_FAILED");
      }

      let thumbnailKey: string | undefined;
      let playbackManifestKey: string | undefined;
      if (storageJob && client && videoId && sourceKey) {
        const keyPrefix = "derived/" + videoId;
        await uploadDerivedFiles(client, config.s3Bucket, canonicalOutput, keyPrefix);
        thumbnailKey = keyPrefix + "/thumbnail.jpg";
        playbackManifestKey = keyPrefix + "/index.m3u8";
        await sendWorkerCallback(config, videoId, "complete", {
          processingJobId: String(job.id ?? job.data?.processingJobId ?? ""),
          durationSeconds: Math.round(duration),
          thumbnailKey,
          playbackManifestKey
        });
      }

      return {
        durationSeconds: Math.round(duration),
        thumbnailPath,
        playlistPath,
        outputDirectory: canonicalOutput,
        ...(thumbnailKey ? { thumbnailKey } : {}),
        ...(playbackManifestKey ? { playbackManifestKey } : {})
      };
    } finally {
      if (storageJob) {
        if (downloadDirectory) await rm(downloadDirectory, { recursive: true, force: true }).catch(() => undefined);
        await rm(outputDirectory, { recursive: true, force: true }).catch(() => undefined);
      }
      client?.destroy();
    }
  };
}
