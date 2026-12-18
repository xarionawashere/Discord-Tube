import assert from "node:assert/strict";
import type { Request } from "express";
import { test } from "node:test";
import { DiscordOAuthStateStore } from "../src/auth/discord-oauth-state.store.js";
import { OAUTH_BINDING_COOKIE_NAME, readCookieValue, sha256Hex } from "../src/auth/auth.security.js";
import type { DatabaseService } from "../src/database/database.service.js";

type QueryCall = { sql: string; values?: unknown[] };

function makeStateStore() {
  const calls: QueryCall[] = [];
  const responseHeaders: string[] = [];
  let consumeOnce = true;
  const database = {
    query: async (sql: string, values?: unknown[]) => {
      calls.push({ sql, values });
      if (sql.includes("DELETE FROM oauth_states WHERE state_hash = $1")) {
        if (!consumeOnce) return { rows: [] };
        consumeOnce = false;
        return { rows: [{ state_hash: values?.[0] }] };
      }
      return { rows: [] };
    }
  } as unknown as DatabaseService;
  const store = new DiscordOAuthStateStore(database);
  const makeRequest = (cookie?: string) => ({
    headers: { cookie },
    res: { append: (name: string, value: string) => {
      if (name.toLowerCase() === "set-cookie") responseHeaders.push(value);
    } }
  }) as unknown as Request;
  return { store, calls, responseHeaders, makeRequest };
}

function storeState(store: DiscordOAuthStateStore, request: Request): Promise<string> {
  return new Promise((resolve, reject) => {
    store.store(request, (error, state) => {
      if (error) reject(error);
      else if (typeof state !== "string") reject(new Error("state wasn't generated"));
      else resolve(state);
    });
  });
}

function verifyState(store: DiscordOAuthStateStore, request: Request, state: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    store.verify(request, state, (error, valid) => {
      if (error) reject(error);
      else resolve(valid);
    });
  });
}

test("OAuth state is stored as a hash and bound to a short-lived browser cookie", async () => {
  const { store, calls, responseHeaders, makeRequest } = makeStateStore();
  const state = await storeState(store, makeRequest());
  assert.match(state, /^[A-Za-z0-9_-]{40,64}$/);
  assert.equal(calls.length, 2);
  assert.match(calls[1]?.sql ?? "", /INSERT INTO oauth_states/);
  assert.equal(calls[1]?.values?.[0], sha256Hex(state));
  assert.notEqual(calls[1]?.values?.[0], state);
  assert.equal(calls[1]?.values?.[2], 600);
  assert.equal(responseHeaders.length, 1);
  assert.match(responseHeaders[0] ?? "", /HttpOnly/);
  assert.match(responseHeaders[0] ?? "", /Path=\/api\/v1\/auth\/discord\/callback/);
  assert.match(responseHeaders[0] ?? "", /SameSite=Lax/);
});

test("OAuth state rejects missing browser binding and only allows one successful consume", async () => {
  const { store, responseHeaders, makeRequest } = makeStateStore();
  const state = await storeState(store, makeRequest());
  const binding = readCookieValue(responseHeaders[0], OAUTH_BINDING_COOKIE_NAME);
  assert.ok(binding);
  assert.equal(await verifyState(store, makeRequest(), state), false);
  const request = makeRequest(OAUTH_BINDING_COOKIE_NAME + "=" + encodeURIComponent(binding));
  assert.equal(await verifyState(store, request, state), true);
  assert.equal(await verifyState(store, request, state), false);
});
