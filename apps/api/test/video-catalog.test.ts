import "reflect-metadata";
import assert from "node:assert/strict";
import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import { test } from "node:test";
import { ListVideosQueryDto } from "../src/videos/dto/list-videos-query.dto.js";
import { VideosRepository } from "../src/videos/videos.repository.js";
import { VideosService } from "../src/videos/videos.service.js";
import type { DatabaseService } from "../src/database/database.service.js";
import type { VideosRepository as VideosRepositoryType } from "../src/videos/videos.repository.js";
import { NotFoundException } from "@nestjs/common";

type QueryCall = { sql: string; values?: unknown[] };

function fakeDatabase(rows: Record<string, unknown>[] = []) {
  const calls: QueryCall[] = [];
  const database = {
    query: async (sql: string, values?: unknown[]) => {
      calls.push({ sql, values });
      return { rows };
    }
  } as unknown as DatabaseService;
  return { database, calls };
}

test("video catalog query DTO applies defaults and transforms valid numeric query values", () => {
  const defaults = plainToInstance(ListVideosQueryDto, {});
  assert.equal(defaults.limit, 24);
  assert.equal(defaults.offset, 0);
  assert.equal(validateSync(defaults).length, 0);

  const transformed = plainToInstance(ListVideosQueryDto, { limit: "60", offset: "125" });
  assert.equal(transformed.limit, 60);
  assert.equal(transformed.offset, 125);
  assert.equal(validateSync(transformed).length, 0);
});

test("video catalog query DTO rejects non-integer, negative and excessive pagination values", () => {
  for (const candidate of [
    { limit: "nope" },
    { limit: "0" },
    { limit: "61" },
    { offset: "-1" },
    { offset: "1000001" },
    { offset: "2.5" }
  ]) {
    const query = plainToInstance(ListVideosQueryDto, candidate);
    assert.ok(validateSync(query).length > 0, JSON.stringify(candidate));
  }
});

test("video repository applies every public visibility and moderation invariant", async () => {
  const { database, calls } = fakeDatabase([]);
  const repository = new VideosRepository(database);
  await repository.list(plainToInstance(ListVideosQueryDto, { limit: "9", offset: "18" }));

  assert.equal(calls.length, 1);
  const call = calls[0];
  assert.deepEqual(call?.values, [9, 18]);
  assert.match(call?.sql ?? "", /v\.status = 'published'/);
  assert.match(call?.sql ?? "", /v\.processing_status = 'ready'/);
  assert.match(call?.sql ?? "", /v\.visibility = 'public'/);
  assert.match(call?.sql ?? "", /v\.moderation_status IN \('approved', 'not_required'\)/);
  assert.match(call?.sql ?? "", /v\.deleted_at IS NULL/);
});

test("video repository parameterizes identifiers instead of interpolating them into SQL", async () => {
  const { database, calls } = fakeDatabase([]);
  const repository = new VideosRepository(database);
  await repository.findPublicByIdOrSlug("slug' OR 1=1 --");

  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0]?.values, ["slug' OR 1=1 --"]);
  assert.doesNotMatch(calls[0]?.sql ?? "", /slug' OR 1=1/);
});

test("video service hides missing or non-public videos behind a not-found response", async () => {
  const repository = {
    findPublicByIdOrSlug: async () => undefined
  } as unknown as VideosRepositoryType;
  const service = new VideosService(repository);

  await assert.rejects(
    service.getPublicByIdOrSlug("not-public"),
    (error: unknown) => error instanceof NotFoundException
  );
});
