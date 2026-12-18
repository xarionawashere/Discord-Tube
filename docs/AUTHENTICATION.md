# Authentication and Account Sessions

## Status

**Decision accepted; implementation is pending.** This document defines the authentication contract for the product. It does not mean Discord login is already available in the running website.

## Product decision

Discord Tube uses Discord as its only account authentication provider. Website registration and login must use **Discord OAuth 2.0 through Passport's `passport-discord` strategy**. Do not add email/password registration, password resets, email verification, or a local password credential flow.

Request only the Discord `identify` scope. Do not request `email`, `guilds`, bot scopes, or unrelated permissions for ordinary website sign-in. A Discord bot token is not an OAuth client secret and must never be used by the website.

## Login flow

1. The website shows one clear **Continue with Discord / Discord ile giriş yap** action that navigates to the API's Discord OAuth start endpoint.
2. The API starts the Passport Discord strategy and uses a one-time, expiring, browser-bound OAuth `state` value. State validation must not be disabled. The production state store must be durable/server-side; do not rely on Express's in-memory session store.
3. Discord redirects to the exact callback URL registered in the Discord developer portal.
4. The API validates the callback, identifies the Discord account by its immutable Discord user ID, and creates or loads the local account. A username, display name, avatar URL, or email address must never be used as the identity key.
5. A newly accepted identity gets a local user record and a creator channel with a collision-safe handle, either during the same transaction or in an explicit first-run setup flow. A suspended or deleted local account must not become active just because Discord authentication succeeded.
6. The API creates its own website session and redirects to an allow-listed website URL. Subsequent video uploads and other writes use the local authenticated identity and server-side authorization rules.

## Identity data

Persist the provider relationship separately, for example in a `user_identities` table with:

- `provider` constrained to `discord` for the first release;
- `provider_user_id` containing the Discord user ID, unique per provider;
- `user_id` pointing to the local `users` row;
- optional Discord username, global display name, and avatar hash as profile snapshots;
- creation/update timestamps.

Enforce a unique constraint on `(provider, provider_user_id)`. Usernames and display names may change and are profile data only. Use the Discord user ID and avatar hash to derive the correct avatar URL rather than trusting an arbitrary avatar URL from browser input.

The initial profile display name can use Discord's global display name, falling back to the username. The user may later choose a separate Discord Tube display name. Email is not needed for account creation. Existing nullable `users.email`, `users.email_normalized`, `users.password_hash`, and `users.email_verified_at` columns in the foundation schema are legacy schema artifacts: new code must not read or write them. Remove unused credential/email columns through a forward-only migration before production once data/compatibility have been checked; do not silently rewrite an applied migration.

## Website session

Discord proves identity; Discord's OAuth access token is not the website session.

- Generate a cryptographically random opaque session token after callback, store only its SHA-256 hash in the existing server-side `sessions` table, and never store the raw token in the database.
- Send the raw token only as an `HttpOnly`, `SameSite=Lax` cookie with `Path=/`; set `Secure` in production and do not set a broad cookie domain. Never put session or OAuth tokens in localStorage, URLs, logs, or browser bundles.
- Apply a bounded expiry, rotate/create a new session after login, revoke it on logout, and reject expired/revoked sessions in the API.
- Protect cookie-authenticated mutations against CSRF and validate request origin. Keep credentialed CORS limited to configured website origins.
- Keep OAuth state storage separate from the local account session. Use a Postgres-backed state/session store or a purpose-built one-time state table with expiry and cleanup; do not make production OAuth correctness depend on a single API process's memory.

## API contract target

- `GET /api/v1/auth/discord` — begin Discord OAuth.
- `GET /api/v1/auth/discord/callback` — validate callback, resolve local identity, create local session.
- `GET /api/v1/auth/me` — return the current local user/channel summary, or unauthenticated.
- `POST /api/v1/auth/logout` — revoke the local session and clear the cookie.

Return only the minimum profile information the website needs. Never return Discord client secrets, bot tokens, raw local session tokens, or OAuth access/refresh tokens to the browser. Do not link an existing account based on a matching email; account linking, if ever needed, requires a separate authenticated and verified flow.

## Configuration and operations

Use dedicated server-only configuration for the OAuth client ID, client secret, exact callback URL, and session secret. Validate required values at startup; reject insecure production configuration and callback URLs that do not match the deployment. The OAuth client secret and session secret must never have a `NEXT_PUBLIC_` prefix or be shipped to the web bundle. Keep the bot's `DISCORD_TOKEN` separate.

## Required tests before calling authentication complete

- first Discord sign-in creates exactly one local identity and does not require an email;
- repeated sign-in finds the same account after username/display-name changes;
- concurrent callbacks cannot create duplicate local identities or channels;
- OAuth denial, invalid/missing/replayed state, malformed profile, and database failures fail safely;
- suspended/deleted accounts are rejected;
- `/auth/me` rejects absent, expired, or revoked sessions;
- logout revokes the session and clears the cookie;
- cookie flags, CORS/origin checks, CSRF protection, and rate limits are tested;
- no password/email registration route or password credential is introduced.
