# Architecture

## Goals

Discord Tube consists of a public video platform, an API, a dedicated media-processing worker, and exactly one official Discord bot runtime. They share durable domain state but are independently deployable.

## Runtime boundaries

1. Web (Next.js): rendering, navigation, accessibility, and user interactions. It must not hold database or Discord credentials.
2. API (NestJS): domain rules, authentication/authorization, metadata, upload-session orchestration, catalog reads, moderation, and event creation.
3. PostgreSQL: source of truth for users, channels, videos, permissions, audit records, and transactional notification outbox.
4. Redis/BullMQ: non-authoritative queue for retryable media-processing tasks. PostgreSQL remains the source of truth for business events.
5. Worker: runs ffprobe/FFmpeg in a resource-limited process and produces validated outputs. A later phase will stream assets to object storage.
6. Discord bot: one process, bound to DISCORD_GUILD_ID. It consumes pending outbox events and maps event types to configured channels. Slash commands are guild-scoped only.
7. Object storage + CDN (production target): private originals; derived playback files delivered using signed or appropriately scoped URLs. Public playback must never expose private originals accidentally.

## Event delivery

Use a transactional outbox pattern. An API transaction writes the domain mutation and a notification_outbox row together. A bot worker claims rows with a lease and SKIP LOCKED, sends the corresponding Discord message, then marks the event processed. Failed sends return to the queue with capped exponential backoff and eventually become dead-lettered.

Delivery is at-least-once, not exactly-once. A process can crash after Discord accepts a message but before the database records success. Include a short event identifier in embeds, alert on repeated failures, and provide an admin replay workflow before production.

Keep the bot independent of the website request lifecycle. A Discord outage must not make video publication fail; the outbox safely waits for Discord to recover.

## Video lifecycle

created/uploading -> uploaded -> queued/processing -> ready -> moderation decision -> published.

Keep processing status, moderation status, and visibility as separate dimensions. A transcoded file does not imply permission to publish it. Public catalog queries must require a published state, ready processing, public visibility, and any required approval.

## Scaling strategy

Start with a modular monolith API, one web process, one bot process, and one or more workers. Add replicas based on measurements, not pre-emptively. PostgreSQL coordinates outbox claiming; BullMQ distributes CPU-intensive media work. Use CDN delivery so video bytes do not pass through the API. Add a dedicated search engine only when PostgreSQL search metrics demonstrate a need.

## Trust boundaries

- Browser -> API: authenticated session, CSRF-safe mutations, schema validation, and rate limits.
- Browser -> object storage: narrowly scoped short-lived upload authorization only.
- Worker -> FFmpeg: validated local paths, no shell interpolation, CPU/memory/time limits, and limited network access.
- API -> bot: durable DB outbox, not a public unauthenticated callback.
- Bot -> Discord: guild allow-list, channel allow-list, least-privilege permissions, authorized command checks.
