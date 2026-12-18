# Authentication and Account Sessions

## Delivery status

**Initial implementation is committed; live provider verification is still pending.** The API now contains a Discord Passport strategy, database-backed one-time OAuth state, identity mapping, first-party sessions, and web shell sign-in/sign-out controls. CI type-check, unit-test, and build checks passed for commit 208e744ffe359f97f93bb846caa7b75e95ee0f2b.

This is not yet a verified production login. Before calling the flow operational, apply the migration at infra/db/002_discord_auth.sql, configure a Discord application and the environment variables below, then run live browser-based sign-in/logout tests. Rate limiting and dedicated integration tests for OAuth denial, replay attempts, database failures, and concurrent account creation remain follow-up work.

## Product decision

Discord Tube uses Discord as its only account authentication provider. Website registration and login use Passport's passport-discord strategy. Do not add email/password registration, password resets, email verification, or local password credentials.

Request only the Discord identify scope. Do not request email, guilds, bot scopes, or unrelated permissions for ordinary website sign-in. A Discord bot token is not an OAuth client secret and must never be used by the website.

## Login flow

1. The website shows “Discord ile giriş” and navigates to GET /api/v1/auth/discord.
2. The API generates random state and independent browser binding. It stores hashes in PostgreSQL with a ten-minute expiry and sets an HttpOnly, callback-path-scoped binding cookie.
3. Discord redirects to GET /api/v1/auth/discord/callback. The state store atomically consumes matching state only if the browser binding and expiry are valid, preventing replay.
4. The API identifies the account by immutable Discord user ID and creates or loads the local account. Username, display name, avatar, and email are never identity keys.
5. On first sign-in, a local user, creator channel with collision-safe handle, and Discord identity mapping are created transactionally. Suspended or deleted accounts are rejected.
6. The API generates a random first-party session token, stores only its SHA-256 hash in sessions, and sends the raw token as a cookie. Discord OAuth tokens are not stored as website sessions or returned to the browser.
7. GET /api/v1/auth/me returns the minimal user/channel summary. POST /api/v1/auth/logout revokes the session and expires its cookie.

## Identity data

Migration infra/db/002_discord_auth.sql adds user_identities, unique on (provider, provider_user_id), and oauth_states for one-time state/binding hashes with expiry.

A unique database constraint protects identity mapping. Initial display name prefers Discord's global display name and falls back to username. It can later be changed separately in Discord Tube. Email is not needed. Existing nullable email/password columns in users remain legacy schema artifacts: new code must not read or write them. Remove unused columns through a forward-only migration before production after checking data and compatibility; never rewrite an applied migration.

## Session and security

- Session tokens are random; only the SHA-256 hash is persisted. Sessions expire after fourteen days and can be revoked.
- Cookies use HttpOnly, SameSite=Lax, Path=/, and Secure in production. No broad cookie domain is set. OAuth binding is scoped to the exact callback path.
- Logout requests with an active session must provide an Origin exactly matching the configured WEB_ORIGIN allow-list.
- Credentialed CORS remains limited to configured website origins.
- Before production: add request rate limiting; add cleanup for stale OAuth states; test proxy/origin behaviour; review audit/error handling; and run security tests against real PostgreSQL and Discord OAuth.

## Configuration

Set these server-side variables:
- DISCORD_OAUTH_CLIENT_ID
- DISCORD_OAUTH_CLIENT_SECRET
- DISCORD_OAUTH_CALLBACK_URL — must exactly match the callback registered in Discord Developer Portal; API route path is /api/v1/auth/discord/callback.
- PUBLIC_SITE_URL — frontend origin for redirects.
- WEB_ORIGIN — comma-separated exact origin allow-list containing the frontend origin.
- DATABASE_URL — database where the auth migration has been applied.

Never use NEXT_PUBLIC_* for OAuth secrets, database credentials, bot tokens, or session tokens. Keep DISCORD_TOKEN separate from web OAuth credentials. Production callback and website origins must use HTTPS.

## Database migration

For a new local database volume, compose.yaml mounts both 001_initial.sql and 002_discord_auth.sql. PostgreSQL executes init scripts only while initializing an empty data directory.

For an existing database volume, back up PostgreSQL, then apply the new migration explicitly:

    docker compose exec -T postgres pg_dump -U discord_tube -d discord_tube > discord-tube-before-auth-migration.sql
    docker compose exec -T postgres psql -U discord_tube -d discord_tube < infra/db/002_discord_auth.sql

Verify the tables exist before enabling Discord login. Do not delete the PostgreSQL volume to apply the migration because that would destroy local data.

## Required tests before production

- first sign-in creates exactly one local identity without email;
- repeated sign-in retains the account after username/display-name changes;
- concurrent callbacks cannot create duplicate identities or channels;
- OAuth denial, invalid/missing/replayed state, malformed profile, and database failures fail safely;
- suspended/deleted accounts are rejected;
- /auth/me rejects absent, expired, or revoked sessions;
- logout revokes session and clears cookie; cross-origin logout attempts fail;
- cookie flags, CORS/origin checks, CSRF protection, and rate limits are tested;
- no password/email registration route or password credential is introduced.
