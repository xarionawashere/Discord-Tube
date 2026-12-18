import path from "node:path";

export type WorkerConfiguration = {
  redisUrl: string;
  workRoot: string;
  concurrency: number;
  rateMax: number;
  rateWindowMs: number;
  maximumSourceBytes: number;
  commandTimeoutMs: number;
  maximumCommandOutputBytes: number;
};

function positiveInteger(value: string | undefined, fallback: number, key: string, maximum: number): number {
  if (value === undefined || value.trim() === "") return fallback;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0 || parsed > maximum) {
    throw new Error(key + " must be a positive integer no greater than " + maximum + ".");
  }
  return parsed;
}

function validateRedisUrl(value: string): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("REDIS_URL must be an absolute Redis URL.");
  }
  if (parsed.protocol !== "redis:" && parsed.protocol !== "rediss:") {
    throw new Error("REDIS_URL must use redis:// or rediss://.");
  }
  return value;
}

export function loadWorkerConfiguration(
  env: NodeJS.ProcessEnv = process.env,
  cwd = process.cwd()
): WorkerConfiguration {
  return {
    redisUrl: validateRedisUrl(env.REDIS_URL?.trim() || "redis://localhost:6379"),
    workRoot: path.resolve(cwd, env.VIDEO_WORK_DIR?.trim() || "./storage/work"),
    concurrency: positiveInteger(env.VIDEO_WORKER_CONCURRENCY, 1, "VIDEO_WORKER_CONCURRENCY", 8),
    rateMax: positiveInteger(env.VIDEO_WORKER_RATE_MAX, 2, "VIDEO_WORKER_RATE_MAX", 100),
    rateWindowMs: positiveInteger(env.VIDEO_WORKER_RATE_WINDOW_MS, 1000, "VIDEO_WORKER_RATE_WINDOW_MS", 60_000),
    maximumSourceBytes: positiveInteger(env.MAX_SOURCE_BYTES, 8 * 1024 * 1024 * 1024, "MAX_SOURCE_BYTES", Number.MAX_SAFE_INTEGER),
    commandTimeoutMs: positiveInteger(env.FFMPEG_COMMAND_TIMEOUT_MS, 30 * 60 * 1000, "FFMPEG_COMMAND_TIMEOUT_MS", 6 * 60 * 60 * 1000),
    maximumCommandOutputBytes: positiveInteger(env.FFMPEG_MAX_OUTPUT_BYTES, 2 * 1024 * 1024, "FFMPEG_MAX_OUTPUT_BYTES", 16 * 1024 * 1024)
  };
}
