# Discord Tube

Discord Tube is a video-first community platform with a premium discovery experience and one official Discord community bot. The website and bot are separate runtime applications connected through a shared API, PostgreSQL, and a durable notification outbox.

## Product principles

- Video-first experience: channels, uploads, watch pages, playlists, comments, reactions, and discovery.
- Catalog-grade discovery: categories, curated collections, search, trending, and transparent rankings.
- One official Discord guild: commands are registered only in the configured guild; the bot leaves any other guild.
- Reliable cross-product events: important website actions are written to a durable outbox and delivered to Discord with retries.
- Secure by default: least-privilege bot permissions, explicit authorization, private original uploads, and auditable moderation.
- Authentication decision: website accounts will use Discord OAuth2 through Passport's `passport-discord` strategy only. No email/password registration or email scope; this is not implemented yet. See [Authentication and Account Sessions](docs/AUTHENTICATION.md).
- Honest delivery: this is a foundation, not a production-ready video service. Actual uploads, authentication, object-storage delivery, HLS playback, and moderation workflows remain in the roadmap.

## Repository layout

- `apps/web` — Next.js website and responsive UI foundation.
- `apps/api` — NestJS API. Features are separated into `health`, `videos`, and `internal-events` modules; video catalog SQL lives in its repository, and use-case rules live in services.
- `apps/bot` — official one-guild Discord bot. Command definitions/handlers, service clients, outbox consumer, configuration, routing and utilities are separate modules.
- `apps/worker` — BullMQ worker. Process lifecycle, environment validation, safe command runner, and video processor are separate modules.
- `infra/db` — PostgreSQL schema and indexes.
- `docs` — architecture, authentication contract, module boundaries, data model, bot behavior, security, and roadmap. See [Authentication and Account Sessions](docs/AUTHENTICATION.md) for the Discord-only login contract and [Engineering and Code Structure](docs/ENGINEERING-STYLE.md) for coding conventions.

## Prerequisites

- Node.js 22 LTS or a compatible newer LTS.
- pnpm 10.
- Docker with Compose.
- FFmpeg and ffprobe for local video processing.
- A Discord application and bot token for bot testing.

## Local setup

1. Copy `.env.example` to `.env` and set strong local-only values. Never commit `.env`.
2. Start local dependencies with `docker compose up -d`.
3. Install dependencies with `pnpm install`.
4. For a fresh local database, apply `infra/db/001_initial.sql` to the `discord_tube` database. Compose mounts this file as a first-initialization script; an existing volume will not rerun it.
5. Start the website with `pnpm dev:web`, the API with `pnpm dev:api`, and the bot with `pnpm dev:bot`.
6. Start the processing worker with `pnpm dev:worker` once FFmpeg is installed and a trusted producer is configured.

API health endpoints: `/api/v1/health/live` and `/api/v1/health/ready`. Readiness checks PostgreSQL.

## Discord bot configuration

Set `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID`, and relevant channel IDs in `.env`. `DISCORD_GUILD_ID` is the only allowed guild. Commands are registered only for that guild; no global command registration or message-content intent is needed.

If the bot is invited to another guild, it leaves that guild. Never grant Administrator unless a specific, reviewed requirement proves it necessary.

## Current status

- **Working foundation:** modular API feature boundaries, public-catalog visibility predicates, validated internal event intake, one-guild bot policy, outbox delivery/retry, video-processing worker structure, and automated unit tests.
- **UI preview only:** sample catalog metadata/artwork; watch page has no real playback yet; creator studio selects a local file but does not upload it.
- **Not production-ready:** user authentication, authorized upload sessions, S3-compatible storage, stored HLS output/CDN, moderation tools, end-to-end flow, monitoring, backups, and legal review remain outstanding.

## Engineering workflow

For this repository, the owner prefers direct work on `main`. Keep commits focused and modular. Before calling a change validated, run `pnpm typecheck`, `pnpm test`, and `pnpm build`; GitHub Actions runs the same checks. A feature is not complete just because it compiles: validate success paths, authorization failures, retries, and operational failure behavior.
