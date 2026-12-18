# Discord Tube

Discord Tube is a video-first community platform with a premium discovery experience and one official Discord community bot. The website and bot are separate runtime applications connected through a shared API, PostgreSQL, and a durable notification outbox.

## Product principles

- Video-first experience: channels, uploads, watch pages, playlists, comments, reactions, and discovery.
- Catalog-grade discovery: categories, curated collections, search, trending, and transparent rankings.
- One official Discord guild: commands are registered only in the configured guild; the bot leaves any other guild.
- Reliable cross-product events: important website actions are written to a durable outbox and delivered to Discord with retries.
- Secure by default: least-privilege bot permissions, explicit authorization, private original uploads, and auditable moderation.
- Honest delivery: this branch is a foundation, not a production-ready video service. Uploads, authentication, object-storage integration, and moderation workflows still need implementation.

## Repository layout

- apps/web — Next.js website and responsive UI foundation.
- apps/api — NestJS API, health/readiness routes, public published-video reads, and authenticated internal event intake.
- apps/bot — the single-guild Discord bot, guild-scoped slash commands, and durable outbox delivery.
- apps/worker — isolated FFmpeg processing worker foundation backed by BullMQ/Redis.
- infra/db — PostgreSQL schema and indexes.
- docs — architecture, data model, bot behavior, security, and roadmap.

## Prerequisites

- Node.js 22 LTS or a compatible newer LTS.
- pnpm 10.
- Docker with Compose.
- FFmpeg and ffprobe for local video processing.
- A Discord application and bot token for bot testing.

## Local setup

1. Copy .env.example to .env and set strong local-only values. Never commit .env.
2. Start local dependencies with: docker compose up -d
3. Install dependencies with: pnpm install
4. For a fresh local database, apply infra/db/001_initial.sql to the discord_tube database. Compose mounts this file as a first-initialization script; an existing volume will not rerun it.
5. Start the website with pnpm dev:web, the API with pnpm dev:api, and the bot with pnpm dev:bot.
6. Start the processing worker with pnpm dev:worker once FFmpeg is installed and a producer is configured.

API health endpoints: /api/v1/health/live and /api/v1/health/ready. Readiness checks PostgreSQL.

## Discord bot configuration

Set DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_GUILD_ID, and relevant channel IDs in .env. DISCORD_GUILD_ID is the only allowed guild. Registering commands globally is intentionally not supported. The bot requires the Guilds intent only; no message-content intent is needed for slash commands.

The bot publishes events to the official server only. If it is invited to another guild, it leaves that guild. Never grant Administrator unless a specific, reviewed requirement proves it necessary.

## Current foundation status

This foundation includes the visual site shell, catalog demo content, watch-page and creator-studio UI foundations, core database schema, API health and catalog reads, internal event intake, a single-guild bot, and a local processing worker foundation. The initial UI uses sample metadata and sample artwork; it does not yet upload videos to object storage or provide full user authentication. Production launch is blocked until remaining roadmap items and the release checklist are complete.

## Engineering workflow

For this repository, the owner prefers direct work on main rather than a PR workflow. Make focused commits to main unless the owner explicitly asks for a branch or pull request. Run pnpm typecheck, pnpm test, and pnpm build before considering a code change validated. Every meaningful vertical slice should include tests, migration updates where needed, operational notes, and a demonstrated end-to-end path before it is described as complete.
