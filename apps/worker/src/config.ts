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
  s3Region: string;
  s3Bucket: string;
  s3Endpoint?: string;
  s3ForcePathStyle: boolean;
  s3AccessKeyId?: string;
  s3SecretAccessKey?: string;
  apiBaseUrl: string;
  internalApiKey: string;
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

function validateEndpoint(value: string | undefined): string | undefined {
  if (!value?.trim()) return undefined;
  let parsed: URL;
  try {
    parsed = new URL(value.trim());
  } catch {
    throw new Error("S3_ENDPOINT must be an absolute HTTP(S) URL.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("S3_ENDPOINT must use http:// or https://.");
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error("S3_ENDPOINT must not contain credentials, query parameters, or a fragment.");
  }
  return parsed.toString().replace(/\/$/, "");
}

function validateApiBaseUrl(value: string): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("API_BASE_URL must be an absolute HTTP(S) URL.");
  }
  if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error("API_BASE_URL must be a clean HTTP(S) origin or base path.");
  }
  return parsed.toString().replace(/\/$/, "");
}

export function loadWorkerConfiguration(
  env: NodeJS.ProcessEnv = process.env,
  cwd = process.cwd()
): WorkerConfiguration {
  const accessKey = env.S3_ACCESS_KEY_ID?.trim() || undefined;
  const secretKey = env.S3_SECRET_ACCESS_KEY?.trim() || undefined;
  if (Boolean(accessKey) !== Boolean(secretKey)) {
    throw new Error("S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY must be configured together.");
  }
  return {
    redisUrl: validateRedisUrl(env.REDIS_URL?.trim() || "redis://localhost:6379"),
    workRoot: path.resolve(cwd, env.VIDEO_WORK_DIR?.trim() || "./storage/work"),
    concurrency: positiveInteger(env.VIDEO_WORKER_CONCURRENCY, 1, "VIDEO_WORKER_CONCURRENCY", 8),
    rateMax: positiveInteger(env.VIDEO_WORKER_RATE_MAX, 2, "VIDEO_WORKER_RATE_MAX", 100),
    rateWindowMs: positiveInteger(env.VIDEO_WORKER_RATE_WINDOW_MS, 1000, "VIDEO_WORKER_RATE_WINDOW_MS", 60_000),
    maximumSourceBytes: positiveInteger(env.MAX_SOURCE_BYTES, 8 * 1024 * 1024 * 1024, "MAX_SOURCE_BYTES", Number.MAX_SAFE_INTEGER),
    commandTimeoutMs: positiveInteger(env.FFMPEG_COMMAND_TIMEOUT_MS, 30 * 60 * 1000, "FFMPEG_COMMAND_TIMEOUT_MS", 6 * 60 * 60 * 1000),
    maximumCommandOutputBytes: positiveInteger(env.FFMPEG_MAX_OUTPUT_BYTES, 2 * 1024 * 1024, "FFMPEG_MAX_OUTPUT_BYTES", 16 * 1024 * 1024),
    s3Region: env.S3_REGION?.trim() || "us-east-1",
    s3Bucket: env.S3_BUCKET?.trim() || "discord-tube-local",
    s3Endpoint: validateEndpoint(env.S3_ENDPOINT),
    s3ForcePathStyle: env.S3_FORCE_PATH_STYLE === "true",
    s3AccessKeyId: accessKey,
    s3SecretAccessKey: secretKey,
    apiBaseUrl: validateApiBaseUrl(env.API_BASE_URL?.trim() || "http://localhost:4000"),
    internalApiKey: env.INTERNAL_API_KEY?.trim() || ""
  };
}
