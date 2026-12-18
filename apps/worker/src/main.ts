import "dotenv/config";
import { Worker, type Job } from "bullmq";
import { Redis } from "ioredis";
import { mkdir } from "node:fs/promises";
import { loadWorkerConfiguration } from "./config.js";
import { createVideoProcessor, type VideoProcessingJob } from "./process/video-processor.js";

const config = loadWorkerConfiguration();
await mkdir(config.workRoot, { recursive: true });

const connection = new Redis(config.redisUrl, {
  maxRetriesPerRequest: null,
  enableReadyCheck: true
});

const processor = createVideoProcessor(config);
const worker = new Worker("video-processing", processor, {
  connection,
  concurrency: config.concurrency,
  limiter: { max: config.rateMax, duration: config.rateWindowMs }
});

async function reportFinalFailure(job: Job<VideoProcessingJob> | undefined, error: Error): Promise<void> {
  if (!job) return;
  const maximumAttempts = Number(job.opts.attempts ?? 1);
  if (job.attemptsMade < maximumAttempts) return;
  const videoId = typeof job.data?.videoId === "string" ? job.data.videoId : undefined;
  if (!videoId || !/^[0-9a-f-]{36}$/i.test(videoId)) return;
  if (config.internalApiKey.length < 32) {
    console.error("Cannot report final processing failure: INTERNAL_API_KEY is not configured.", { jobId: job.id });
    return;
  }
  const processingCode = (error as Error & { processingCode?: string }).processingCode;
  const allowedCodes = new Set(["SOURCE_MISSING", "FFMPEG_FAILED", "STORAGE_FAILED", "PROCESSING_FAILED"]);
  const errorCode = processingCode && allowedCodes.has(processingCode) ? processingCode : "PROCESSING_FAILED";
  try {
    const response = await fetch(config.apiBaseUrl + "/api/v1/internal/processing/" + videoId + "/failed", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Internal-Api-Key": config.internalApiKey
      },
      body: JSON.stringify({
        processingJobId: String(job.id ?? job.data?.processingJobId ?? ""),
        errorCode,
        message: error.message.slice(0, 1000)
      }),
      signal: AbortSignal.timeout(15_000)
    });
    if (!response.ok) {
      console.error("API rejected final processing failure callback.", { jobId: job.id, status: response.status });
    }
  } catch {
    console.error("Final processing failure could not be reported to API.", { jobId: job.id });
  }
}

worker.on("completed", (job, result) => {
  console.log("Video processing completed", {
    jobId: job.id,
    videoId: job.data?.videoId ?? null,
    durationSeconds: result.durationSeconds
  });
});
worker.on("failed", (job, error) => {
  console.error("Video processing attempt failed", { jobId: job?.id, error: error.message });
  void reportFinalFailure(job, error);
});
worker.on("error", (error) => {
  console.error("BullMQ worker error", { error: error.message });
});

console.log("Discord Tube media worker started", {
  workspace: config.workRoot,
  concurrency: config.concurrency,
  storageBucket: config.s3Bucket
});

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log("Stopping media worker after " + signal);
  await worker.close();
  await connection.quit();
}

process.once("SIGINT", () => {
  void shutdown("SIGINT").finally(() => { process.exitCode = 0; });
});
process.once("SIGTERM", () => {
  void shutdown("SIGTERM").finally(() => { process.exitCode = 0; });
});
