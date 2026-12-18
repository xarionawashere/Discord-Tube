# Discord Tube

Discord Tube is a video-first community platform with a premium discovery experience and one official Discord community bot. The website and bot are separate runtime applications connected through a shared API, PostgreSQL, and a durable notification outbox.

## Product principles

- Video-first experience: channels, uploads, watch pages, playlists, comments, reactions, and discovery.
- Catalog-grade discovery: categories, curated collections, search, trending, and transparent rankings.
- One official Discord guild: commands are registered only in the configured guild; the bot leaves any other guild.
- Reliable cross-product events: important website actions are written to a durable outbox and delivered to Discord with retries.
- Secure by default: least-privilege bot permissions, explicit authorization, private original uploads, and auditable moderation.
- Authentication: Discord OAuth2 through Passport's passport-discord strategy only; no email/password registration or email scope. Initial code is committed, but live provider configuration and E2E verification remain.
- Honest delivery: this is still a foundation, not a production-ready video service. Actual upload, object-storage delivery, HLS playback, and moderation workflows remain outstanding.

## Repository layout

- apps/web — Next.js website and responsive UI foundation.
- apps/api — NestJS API with modular auth, health, videos, and internal-events modules.
- apps/bot — official one-guild Discord bot with separate commands, clients, outbox consumer, configuration, and routing.
- apps/worker — BullMQ worker with process lifecycle, environment validation, safe command runner, and video processor.
- infra/db — PostgreSQL schema and forward-only migrations.
- docs — architecture, authentication contract, module boundaries, data model, bot behaviour, security, and roadmap. See docs/AUTHENTICATION.md and docs/ENGINEERING-STYLE.md.

## Prerequisites

- Node.js 22 LTS or compatible newer LTS.
- pnpm 10.
- Docker with Compose.
- FFmpeg and ffprobe for local video processing.
- A Discord application (OAuth client and, separately, bot token) for authentication and bot testing.

## Local setup

1. Copy .env.example to .env and set strong local-only values. Never commit .env.
2. Configure DISCORD_OAUTH_CLIENT_ID, DISCORD_OAUTH_CLIENT_SECRET, and the exact callback URL http://localhost:4000/api/v1/auth/discord/callback in your Discord application for local testing.
3. Start dependencies with docker compose up -d.
4. For a fresh database, Compose mounts infra/db/001_initial.sql and infra/db/002_discord_auth.sql as first-initialization scripts. Existing volumes do not rerun them; back up first and apply new migrations explicitly as described in docs/AUTHENTICATION.md.
5. Install dependencies with pnpm install.
6. Start web with pnpm dev:web, API with pnpm dev:api, and bot with pnpm dev:bot.
7. Start the worker with pnpm dev:worker when FFmpeg is installed and a trusted producer is configured.

API health endpoints: /api/v1/health/live and /api/v1/health/ready. Readiness checks PostgreSQL.

## Discord bot configuration

Set DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_GUILD_ID, and relevant channel IDs in .env. DISCORD_GUILD_ID is the only allowed guild. Commands are registered only for that guild; no global command registration or message-content intent is needed. Website OAuth credentials are separate.

If the bot is invited to another guild, it leaves that guild. Never grant Administrator unless a specific, reviewed requirement proves it necessary.

## Current status

- **Working foundation:** modular API feature boundaries, public-catalog visibility predicates, validated internal event intake, one-guild bot policy, outbox delivery/retry, video-processing worker structure, and automated unit tests.
- **Authentication code implemented:** Discord OAuth routes, durable one-time state, identity mapping, first-party sessions, /auth/me, logout, and web shell sign-in controls. CI type-check, unit tests, and build passed for the latest auth fix. Live sign-in still needs a configured Discord application and E2E verification; rate limiting and deeper integration/security tests remain.
- **Video UI preview only:** sample catalog metadata/artwork; watch page has no real playback yet; creator studio still selects a local file but does not upload it.
- **Not production-ready:** working video upload, S3-compatible storage delivery, HLS playback, complete moderation, E2E flow, monitoring, backups, and legal review remain outstanding.

## Engineering workflow

For this repository, the owner prefers direct work on main. Keep commits focused and modular. Before calling a change validated, run pnpm typecheck, pnpm test, and pnpm build; GitHub Actions runs the same checks. A feature is not complete just because it compiles: validate success paths, authorization failures, retries, and operational failure behaviour.
