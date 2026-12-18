import assert from "node:assert/strict";
import { test } from "node:test";
import { loadWorkerConfiguration } from "../src/config.js";

test("worker configuration supplies conservative defaults", () => {
  const config = loadWorkerConfiguration({}, "/workspace/discord-tube");
  assert.equal(config.redisUrl, "redis://localhost:6379");
  assert.equal(config.workRoot, "/workspace/discord-tube/storage/work");
  assert.equal(config.concurrency, 1);
  assert.equal(config.maximumSourceBytes, 8 * 1024 * 1024 * 1024);
});

test("worker configuration rejects unsafe URL schemes and invalid concurrency", () => {
  assert.throws(() => loadWorkerConfiguration({ REDIS_URL: "https://redis.example.test" }), /redis:\/\/ or rediss:\/\//);
  assert.throws(() => loadWorkerConfiguration({ VIDEO_WORKER_CONCURRENCY: "0" }), /positive integer/);
  assert.throws(() => loadWorkerConfiguration({ VIDEO_WORKER_CONCURRENCY: "many" }), /positive integer/);
});

test("worker configuration supports TLS Redis URLs and explicit resource limits", () => {
  const config = loadWorkerConfiguration({
    REDIS_URL: "rediss://redis.example.test:6380",
    VIDEO_WORKER_CONCURRENCY: "3",
    FFMPEG_COMMAND_TIMEOUT_MS: "120000",
    MAX_SOURCE_BYTES: "4000000"
  });
  assert.equal(config.redisUrl, "rediss://redis.example.test:6380");
  assert.equal(config.concurrency, 3);
  assert.equal(config.commandTimeoutMs, 120000);
  assert.equal(config.maximumSourceBytes, 4000000);
});
