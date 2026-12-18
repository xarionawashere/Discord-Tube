import "dotenv/config";
import { Worker } from "bullmq";
import { Redis } from "ioredis";
import { mkdir } from "node:fs/promises";
import { loadWorkerConfiguration } from "./config.js";
import { createVideoProcessor } from "./process/video-processor.js";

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

worker.on("completed", (job, result) => {
  console.log("Video processing completed", { jobId: job.id, result });
});
worker.on("failed", (job, error) => {
  console.error("Video processing failed", { jobId: job?.id, error: error.message });
});
worker.on("error", (error) => {
  console.error("BullMQ worker error", { error: error.message });
});

console.log("Discord Tube media worker started", {
  workspace: config.workRoot,
  concurrency: config.concurrency
});
console.log("Jobs must come from trusted upload orchestration; raw browser paths must never be enqueued.");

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
