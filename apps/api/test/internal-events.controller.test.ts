import assert from "node:assert/strict";
import { test } from "node:test";
import { BadRequestException, InternalServerErrorException, UnauthorizedException } from "@nestjs/common";
import { InternalEventsController } from "../src/internal-events/internal-events.controller.js";
import { InternalEventsService } from "../src/internal-events/internal-events.service.js";
import type { DatabaseService } from "../src/database/database.service.js";

type Call = { sql: string; values?: unknown[] };

function makeController() {
  const calls: Call[] = [];
  const fakeDatabase = {
    query: async (sql: string, values?: unknown[]) => {
      calls.push({ sql, values });
      return { rows: [{ id: "event-test-id", created_at: new Date("2026-12-18T00:00:00Z") }] };
    }
  } as unknown as DatabaseService;
  return { controller: new InternalEventsController(new InternalEventsService(fakeDatabase)), calls };
}

async function withSecret<T>(secret: string | undefined, action: () => Promise<T>): Promise<T> {
  const prior = process.env.INTERNAL_API_KEY;
  if (secret === undefined) delete process.env.INTERNAL_API_KEY;
  else process.env.INTERNAL_API_KEY = secret;
  try {
    return await action();
  } finally {
    if (prior === undefined) delete process.env.INTERNAL_API_KEY;
    else process.env.INTERNAL_API_KEY = prior;
  }
}

test("internal event intake rejects an unset or too-short server secret", async () => {
  const { controller } = makeController();
  await withSecret(undefined, async () => {
    await assert.rejects(
      controller.create("some-key", { eventType: "video.published", payload: { title: "x" } }),
      (error: unknown) => error instanceof InternalServerErrorException
    );
  });
  await withSecret("short", async () => {
    await assert.rejects(
      controller.create("short", { eventType: "video.published", payload: { title: "x" } }),
      (error: unknown) => error instanceof InternalServerErrorException
    );
  });
});

test("internal event intake requires a matching secret", async () => {
  const { controller, calls } = makeController();
  const secret = "a".repeat(48);
  await withSecret(secret, async () => {
    await assert.rejects(
      controller.create("b".repeat(48), { eventType: "video.published", payload: { title: "x" } }),
      (error: unknown) => error instanceof UnauthorizedException
    );
    await assert.rejects(
      controller.create(undefined, { eventType: "video.published", payload: { title: "x" } }),
      (error: unknown) => error instanceof UnauthorizedException
    );
  });
  assert.equal(calls.length, 0);
});

test("internal event intake rejects unsupported events and non-object payloads", async () => {
  const { controller, calls } = makeController();
  const secret = "a".repeat(48);
  await withSecret(secret, async () => {
    await assert.rejects(
      controller.create(secret, { eventType: "arbitrary.discord.spam", payload: { title: "x" } }),
      (error: unknown) => error instanceof BadRequestException
    );
    await assert.rejects(
      controller.create(secret, { eventType: "video.published", payload: ["not", "an", "object"] as never }),
      (error: unknown) => error instanceof BadRequestException
    );
    await assert.rejects(
      controller.create(secret, { eventType: "video.published", payload: null as never }),
      (error: unknown) => error instanceof BadRequestException
    );
  });
  assert.equal(calls.length, 0);
});

test("internal event intake limits payload size and persists allowed events", async () => {
  const { controller, calls } = makeController();
  const secret = "a".repeat(48);
  await withSecret(secret, async () => {
    await assert.rejects(
      controller.create(secret, { eventType: "video.published", payload: { text: "x".repeat(17_000) } }),
      (error: unknown) => error instanceof BadRequestException
    );
    const response = await controller.create(secret, {
      eventType: "video.published",
      payload: { title: "New video", slug: "my-first-video" }
    });
    assert.equal(response.accepted, true);
    assert.equal(response.eventId, "event-test-id");
  });
  assert.equal(calls.length, 1);
  assert.match(calls[0]?.sql ?? "", /INSERT INTO notification_outbox/);
  assert.equal(calls[0]?.values?.[0], "video.published");
});
