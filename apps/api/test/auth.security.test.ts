import assert from "node:assert/strict";
import { test } from "node:test";
import {
  clearSessionCookieHeader,
  discordAvatarUrl,
  isAllowedWebOrigin,
  normalizeChannelHandle,
  oauthBindingCookieHeader,
  OAUTH_CALLBACK_PATH,
  readCookieValue,
  SESSION_COOKIE_NAME,
  sessionCookieHeader,
  sha256Hex
} from "../src/auth/auth.security.js";

test("session cookie is opaque, HttpOnly, SameSite=Lax and scoped to the whole site", () => {
  const cookie = sessionCookieHeader("random-session-token", false);
  assert.match(cookie, new RegExp("^" + SESSION_COOKIE_NAME + "="));
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Path=\//);
  assert.match(cookie, /Max-Age=1209600/);
  assert.doesNotMatch(cookie, /Domain=/);
  assert.doesNotMatch(cookie, /Secure/);
});

test("production cookies use Secure and logout expires the cookie", () => {
  assert.match(sessionCookieHeader("token", true), /Secure/);
  const cleared = clearSessionCookieHeader(true);
  assert.match(cleared, /Max-Age=0/);
  assert.match(cleared, /Expires=Thu, 01 Jan 1970/);
  assert.match(cleared, /HttpOnly/);
  assert.match(cleared, /Secure/);
});

test("OAuth binding cookie is HttpOnly, short-lived and callback-scoped", () => {
  const cookie = oauthBindingCookieHeader("browser-binding", true);
  assert.match(cookie, /Path=\/api\/v1\/auth\/discord\/callback/);
  assert.match(cookie, /Max-Age=600/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
});

test("cookie parser safely reads a named value without confusing similar cookie names", () => {
  assert.equal(readCookieValue("other=x; discord_tube_session=abc%2Fdef; discord_tube_session_extra=no", SESSION_COOKIE_NAME), "abc/def");
  assert.equal(readCookieValue("discord_tube_session=%E0%A4%A", SESSION_COOKIE_NAME), "%E0%A4%A");
  assert.equal(readCookieValue("discord_tube_session_extra=wrong", SESSION_COOKIE_NAME), undefined);
  assert.equal(readCookieValue(undefined, SESSION_COOKIE_NAME), undefined);
});

test("OAuth/session hashes are stable one-way digests", () => {
  const digest = sha256Hex("sample-token");
  assert.equal(digest, sha256Hex("sample-token"));
  assert.match(digest, /^[a-f0-9]{64}$/);
  assert.notEqual(digest, "sample-token");
});

test("web origin is allow-listed exactly and malformed or missing origins fail closed", () => {
  const prior = process.env.WEB_ORIGIN;
  process.env.WEB_ORIGIN = "https://discordtube.example, http://localhost:3000";
  try {
    assert.equal(isAllowedWebOrigin("https://discordtube.example"), true);
    assert.equal(isAllowedWebOrigin("https://discordtube.example.evil"), false);
    assert.equal(isAllowedWebOrigin("https://other.example"), false);
    assert.equal(isAllowedWebOrigin("null"), false);
    assert.equal(isAllowedWebOrigin(undefined), false);
    assert.equal(isAllowedWebOrigin("not a URL"), false);
  } finally {
    if (prior === undefined) delete process.env.WEB_ORIGIN;
    else process.env.WEB_ORIGIN = prior;
  }
});

test("channel handles are stable, URL-safe, bounded and have a fallback", () => {
  assert.equal(normalizeChannelHandle("Müzik & Oyun", "123456789"), "muzik-oyun");
  assert.equal(normalizeChannelHandle("!!!", "123456789"), "creator-456789");
  assert.ok(normalizeChannelHandle("a".repeat(100), "123456789").length <= 32);
});

test("Discord avatar URL is derived only from a Discord ID and avatar hash", () => {
  assert.equal(discordAvatarUrl("123456789", "hash123"), "https://cdn.discordapp.com/avatars/123456789/hash123.png?size=128");
  assert.equal(discordAvatarUrl("123456789", "a_hash123"), "https://cdn.discordapp.com/avatars/123456789/a_hash123.gif?size=128");
  assert.equal(discordAvatarUrl("123456789", null), null);
  assert.equal(discordAvatarUrl("not-an-id", "hash123"), null);
  assert.equal(discordAvatarUrl("123456789", "https://evil.example/x"), null);
});

test("OAuth state binding cookie uses the exact callback path", () => {
  assert.equal(OAUTH_CALLBACK_PATH, "/api/v1/auth/discord/callback");
  assert.match(oauthBindingCookieHeader("binding", false), /Path=\/api\/v1\/auth\/discord\/callback/);
});
