import assert from "node:assert/strict";
import { test } from "node:test";
import { loadBotConfiguration } from "../src/config.js";

const required = {
  DISCORD_TOKEN: "test-token",
  DISCORD_CLIENT_ID: "123456789",
  DISCORD_GUILD_ID: "987654321",
  DATABASE_URL: "postgresql://localhost/discord_tube"
};

test("bot configuration requires token, app ID, guild ID, and database URL", () => {
  assert.throws(() => loadBotConfiguration({ ...required, DISCORD_GUILD_ID: "" }), /DISCORD_GUILD_ID/);
});

test("bot configuration normalizes base URLs and reads configured channels", () => {
  const config = loadBotConfiguration({
    ...required,
    API_BASE_URL: "https://api.example.test/",
    PUBLIC_SITE_URL: "https://discord.tube/",
    DISCORD_CHANNEL_VIDEO_ID: "video-channel"
  });
  assert.equal(config.apiBaseUrl, "https://api.example.test");
  assert.equal(config.siteBaseUrl, "https://discord.tube");
  assert.equal(config.channels.video, "video-channel");
});

test("bot configuration rejects non-HTTP URLs and URL credentials", () => {
  assert.throws(() => loadBotConfiguration({ ...required, API_BASE_URL: "file:///tmp/api" }), /HTTP or HTTPS/);
  assert.throws(() => loadBotConfiguration({ ...required, PUBLIC_SITE_URL: "https://user:pass@example.test" }), /credentials/);
});
