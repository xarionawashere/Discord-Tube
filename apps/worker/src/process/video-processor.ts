import type { Job } from "bullmq";
import { mkdir, realpath, stat } from "node:fs/promises";
import path from "node:path";
import type { WorkerConfiguration } from "../config.js";
import { runCommand } from "./run-command.js";

export type VideoProcessingJob = {
  sourcePath?: unknown;
};

export type VideoProcessingResult = {
  durationSeconds: number;
  thumbnailPath: string;
  playlistPath: string;
  outputDirectory: string;
};

type Runner = (command: string, args: string[], options?: { timeoutMs: number; maximumOutputBytes: number }) => Promise<string>;

function isWithinDirectory(root: string, candidate: string): boolean {
  return candidate.startsWith(root + path.sep);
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
    const sourcePath = await resolveSourceFile(
      config.workRoot,
      job.data?.sourcePath,
      config.maximumSourceBytes
    );
    const jobId = String(job.id ?? "job").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80) || "job";
    const root = await realpath(config.workRoot);
    const outputDirectory = path.resolve(root, "derived", jobId);
    if (!isWithinDirectory(root, outputDirectory)) throw new Error("Output path is invalid.");

    await mkdir(outputDirectory, { recursive: true });
    const canonicalOutput = await realpath(outputDirectory);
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
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new Error("Could not determine a valid video duration.");
    }

    const thumbnailPath = path.join(canonicalOutput, "thumbnail.jpg");
    const playlistPath = path.join(canonicalOutput, "index.m3u8");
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

    return {
      durationSeconds: Math.round(duration),
      thumbnailPath,
      playlistPath,
      outputDirectory: canonicalOutput
    };
  };
}
