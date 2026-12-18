import assert from "node:assert/strict";
import { test } from "node:test";
import { isOfficialGuild, resolveEventChannel } from "../src/routing.js";

test("bot authorization is restricted to the one configured official guild", () => {
  assert.equal(isOfficialGuild("123", "123"), true);
  assert.equal(isOfficialGuild("456", "123"), false);
  assert.equal(isOfficialGuild("123", undefined), false);
  assert.equal(isOfficialGuild(undefined, "123"), false);
});

test("published videos route to the configured video announcement channel", () => {
  assert.equal(resolveEventChannel("video.published", { video: "channel-video", logs: "channel-logs" }), "channel-video");
});

test("reports and moderation review route to moderation, operational events to logs", () => {
  const channels = { video: "v", logs: "l", moderation: "m", announcements: "a" };
  assert.equal(resolveEventChannel("video.reported", channels), "m");
  assert.equal(resolveEventChannel("moderation.review_required", channels), "m");
  assert.equal(resolveEventChannel("platform.incident", channels), "l");
  assert.equal(resolveEventChannel("announcement.published", channels), "a");
});

test("unknown event types have no default delivery channel", () => {
  assert.equal(resolveEventChannel("unknown.event", { logs: "channel-logs" }), undefined);
});
