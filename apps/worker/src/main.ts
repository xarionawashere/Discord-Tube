import "dotenv/config";
import { Worker, type Job } from "bullmq";
import IORedis from "ioredis";
import { spawn } from "node:child_process";
import { mkdir, realpath, stat } from "node:fs/promises";
import path from "node:path";

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
const workRoot = path.resolve(process.env.VIDEO_WORK_DIR ?? "./storage/work");
await mkdir(workRoot, { recursive: true });
const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null, enableReadyCheck: true });

function run(command: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { shell: false, stdio: ["ignore", "pipe", "pipe"], timeout: 30 * 60 * 1000 });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => { stdout += chunk; });
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => { stderr = (stderr + chunk).slice(-8000); });
    child.once("error", reject);
    child.once("close", (code) => {
      if (code === 0) resolve(stdout.trim());
      else reject(new Error(command + " exited with code " + String(code) + ": " + stderr.slice(-1200)));
    });
  });
}

async function resolveInput(candidate: unknown): Promise<string> {
  if (typeof candidate !== "string" || candidate.length === 0) throw new Error("Job requires a sourcePath.");
  const root = await realpath(workRoot);
  const inputPath = await realpath(path.resolve(root, candidate));
  if (!inputPath.startsWith(root + path.sep)) throw new Error("Source path is outside the isolated video workspace.");
  const info = await stat(inputPath);
  if (!info.isFile()) throw new Error("Video source is not a regular file.");
  const maximumBytes = Number(process.env.MAX_SOURCE_BYTES ?? 8 * 1024 * 1024 * 1024);
  if (info.size <= 0 || info.size > maximumBytes) throw new Error("Source file has an invalid size.");
  return inputPath;
}

async function processVideo(job: Job): Promise<Record<string, unknown>> {
  const sourcePath = await resolveInput(job.data?.sourcePath);
  const jobId = String(job.id ?? "job").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);
  const outputDirectory = path.resolve(workRoot, "derived", jobId);
  if (!outputDirectory.startsWith(workRoot + path.sep)) throw new Error("Output path is invalid.");
  await mkdir(outputDirectory, { recursive: true });

  const durationRaw = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", sourcePath]);
  const duration = Number(durationRaw);
  if (!Number.isFinite(duration) || duration <= 0) throw new Error("Could not determine a valid video duration.");

  const thumbnailPath = path.join(outputDirectory, "thumbnail.jpg");
  const playlistPath = path.join(outputDirectory, "index.m3u8");
  await run("ffmpeg", ["-nostdin", "-y", "-hide_banner", "-loglevel", "error", "-i", sourcePath, "-frames:v", "1", "-vf", "scale=640:-2", thumbnailPath]);
  await run("ffmpeg", ["-nostdin", "-y", "-hide_banner", "-loglevel", "error", "-i", sourcePath, "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-c:a", "aac", "-b:a", "128k", "-f", "hls", "-hls_time", "6", "-hls_playlist_type", "vod", "-hls_segment_filename", path.join(outputDirectory, "segment_%05d.ts"), playlistPath]);

  return { durationSeconds: Math.round(duration), thumbnailPath, playlistPath, outputDirectory };
}

const worker = new Worker("video-processing", processVideo, {
  connection,
  concurrency: Number(process.env.VIDEO_WORKER_CONCURRENCY ?? 1),
  limiter: { max: Number(process.env.VIDEO_WORKER_RATE_MAX ?? 2), duration: 1000 }
});

worker.on("completed", (job, result) => console.log("Video processing completed", { jobId: job.id, result }));
worker.on("failed", (job, error) => console.error("Video processing failed", { jobId: job?.id, error: error.message }));
worker.on("error", (error) => console.error("BullMQ worker error", error));

console.log("Discord Tube media worker started. Workspace: " + workRoot);
console.log("This worker expects trusted sourcePath jobs created by a future upload orchestration service.");

async function shutdown(signal: string) {
  console.log("Stopping media worker after " + signal);
  await worker.close();
  await connection.quit();
  process.exit(0);
}

process.once("SIGINT", () => { void shutdown("SIGINT"); });
process.once("SIGTERM", () => { void shutdown("SIGTERM"); });
