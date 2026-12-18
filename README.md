# Discord Tube

Discord Tube is a video-first community platform with a premium discovery experience and one official Discord community bot. The website and bot are separate runtime applications connected through a shared API, PostgreSQL, a durable notification outbox, Redis/BullMQ, and private S3-compatible storage (with presigned single-PUT uploads capped at 5 GB).

## Product principles

- Video-first experience: channels, uploads, watch pages, playlists, comments, reactions, and discovery.
- Catalog-grade discovery: categories, curated collections, search, trending, and transparent rankings.
- One official Discord guild: commands are registered only in the configured guild; the bot leaves any other guild.
- Reliable cross-product events: important website actions are written to a durable outbox and delivered to Discord with retries.
- Secure by default: least-privilege bot permissions, explicit authorization, private original uploads, and auditable moderation.
- Authentication: Discord OAuth2 through Passport's passport-discord strategy only; no email/password registration or email scope. Initial code is committed, but live provider configuration and E2E verification remain.
- Honest delivery: actual upload and HLS processing paths now exist in code; the complete local deployment and live browser flow still need integration validation.

## Repository layout

- apps/web — Next.js website and responsive UI.
- apps/api — NestJS API with modular auth, uploads, storage, video playback, health, internal-processing, and internal-events modules.
- apps/bot — official one-guild Discord bot with separate commands, clients, outbox consumer, configuration, and routing.
- apps/worker — BullMQ worker; downloads private originals from object storage, runs FFprobe/FFmpeg, stores HLS assets, and reports job results to the API.
- infra/db — PostgreSQL schema and forward-only migrations.
- infra/storage — local MinIO CORS configuration.
- docs — architecture, authentication contract, module boundaries, data model, bot behaviour, security, and roadmap.

## Prerequisites

- Node.js 22 LTS or compatible newer LTS.
- pnpm 10.
- Docker with Compose.
- FFmpeg and ffprobe available to the media worker.
- A Discord application (OAuth client and, separately, bot token) for authentication and bot testing.

## Local setup

1. Copy .env.example to .env and set local-only values. Never commit .env.
2. Configure DISCORD_OAUTH_CLIENT_ID, DISCORD_OAUTH_CLIENT_SECRET, and callback URL http://localhost:4000/api/v1/auth/discord/callback in your Discord application for local testing.
3. Set a long random INTERNAL_API_KEY (at least 32 characters). The same value must be available to the API and worker.
4. Start local dependencies with docker compose up -d. Compose starts PostgreSQL, Redis, MinIO, creates the local object bucket, and configures browser CORS. If you run the web site on another origin, update infra/storage/minio-cors.json accordingly.
5. On a new PostgreSQL volume, Compose applies migrations 001, 002, and 003. On an existing volume, the first-initialization SQL files do not rerun. Back up and apply unapplied migrations manually; do not remove a volume to force migrations.
6. Install dependencies with pnpm install.
7. Start the website with pnpm dev:web, the API with pnpm dev:api, and the bot with pnpm dev:bot.
8. Start the worker with pnpm dev:worker. FFmpeg and ffprobe must be installed on the machine running it.

API health endpoints: /api/v1/health/live and /api/v1/health/ready. Readiness checks PostgreSQL.

## Discord bot configuration

Set DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_GUILD_ID, and relevant channel IDs in .env. DISCORD_GUILD_ID is the only allowed guild. Commands are registered only for that guild; no global command registration or message-content intent is needed. Website OAuth credentials are separate.

If the bot is invited to another guild, it leaves that guild. Never grant Administrator unless a specific, reviewed requirement proves it necessary.

## Current status

- **Authentication:** Discord OAuth routes, durable one-time state, identity mapping, first-party sessions, /auth/me, logout, and web shell sign-in controls. Live sign-in still needs Discord configuration and browser E2E verification.
- **Upload API:** authenticated upload-session creation, signed private object upload URLs, size/type checks on completion, ownership-safe status polling, and queue insertion.
- **Worker path:** queued source key → private-object download → FFprobe/FFmpeg → HLS/thumbnail upload → authenticated internal processing callback. Current CI must pass before treating this pipeline as validated.
- **Watch/upload UI:** still being wired to real metadata, upload progress, and HLS playback.
- **Not production-ready:** moderation UI, rate limiting, full PostgreSQL/S3/Redis E2E tests, committed dependency lockfile, production CDN delivery, monitoring, backups, legal review, and deployment verification remain outstanding.

## Engineering workflow

For this repository, the owner prefers direct work on main. Keep commits focused and modular. Before calling a change validated, run pnpm typecheck, pnpm test, and pnpm build; GitHub Actions runs the same checks. A feature is not complete just because it compiles: validate success paths, authorization failures, retries, and operational failure behaviour.
