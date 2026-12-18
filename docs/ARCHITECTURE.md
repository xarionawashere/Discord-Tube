# Architecture

## Goals

Discord Tube consists of a public video platform, an API, a dedicated media-processing worker, and exactly one official Discord bot runtime. They share durable domain state but are independently deployable.

## Runtime boundaries

1. **Web (Next.js):** rendering, navigation, accessibility, and user interactions. It must not hold database or Discord credentials.
2. **API (NestJS):** domain rules, authentication/authorization, metadata, upload-session orchestration, catalog reads, moderation, and event creation.
3. **PostgreSQL:** source of truth for users, channels, videos, permissions, audit records, and the notification outbox.
4. **Redis/BullMQ:** non-authoritative queue for retryable media-processing tasks. PostgreSQL remains the source of truth for business events.
5. **Worker:** runs ffprobe/FFmpeg with validated file paths, explicit time and output-size limits, and no shell interpolation. Current output remains on local disk; object-storage delivery is a later phase.
6. **Discord bot:** one process, bound to `DISCORD_GUILD_ID`. It consumes pending outbox events and maps event types to configured channels. Slash commands are guild-scoped only.
7. **Object storage + CDN (production target):** private originals; derived playback files delivered using signed or appropriately scoped URLs. Public playback must never expose private originals accidentally.

## Code module boundaries

### Web — `apps/web`

- `app/page.tsx`: composition root for the homepage; visual sections live in `components/home/`.
- `app/watch/[id]/page.tsx`: composition root for the watch page; the player preview, title, channel actions, description, comments, and suggestions are separate components under `components/watch/`.
- `app/studio/`: creator studio and local file-selection UI. Local selection must not be described as a completed upload.
- `components/video-card.tsx`: reusable catalog card, with data types in `lib/video-types.ts`.
- `lib/demo-content.ts`: sample content only; this must be replaced by API-backed data when real catalog endpoints are connected.
- `styles/`: split into design tokens, shared styles, shell, home, watch, studio, and responsive rules. `app/globals.css` imports these style modules in the intended cascade order.

A page should primarily compose components and load the data it needs. Move a section into its own component when it has independent layout, state, data, or likely future behavior.

### API — `apps/api/src`

- `app.module.ts`: composition root only; it imports feature modules.
- `database/`: the PostgreSQL pool and its lifecycle.
- `health/`: liveness and database-readiness endpoints.
- `videos/`: HTTP controller, query DTO, domain service, and SQL repository. Controllers handle HTTP shape; services own use-case decisions; repositories own SQL.
- `internal-events/`: request DTO, event controller, internal-key/size/type checks, and outbox insert service.
- `auth/` (planned): Passport `passport-discord` OAuth entry/callback, local identity/session use cases, authentication guards, and focused tests. The contract is documented in [Authentication and Account Sessions](AUTHENTICATION.md); this module is not implemented yet.
- New domain areas should follow the same pattern: a feature directory with its module and focused controller/service/repository/DTO files as needed. Avoid a single application-wide controller or oversized service.

### Discord bot — `apps/bot/src`

- `index.ts`: process composition, Discord lifecycle, official-guild enforcement, command registration, and shutdown.
- `config.ts`: validates required environment and canonicalizes configured service URLs.
- `commands/definitions.ts`: guild-scoped slash-command definitions.
- `commands/command-handler.ts`: authorization and command use cases.
- `services/platform-api-client.ts`: bounded API calls with timeouts.
- `services/outbox-consumer.ts`: durable claim, delivery, retry, and dead-letter behavior.
- `routing.ts`: pure guild authorization and event-to-channel routing rules.
- `utils/`: small shared text and error helpers.

### Media worker — `apps/worker/src`

- `main.ts`: creates the Redis connection and BullMQ worker; handles lifecycle only.
- `config.ts`: validates concurrency, Redis URL, file size, and command resource limits.
- `process/run-command.ts`: safe child-process execution with `shell: false`, timeout, and bounded output.
- `process/video-processor.ts`: validates the source/output workspace and performs ffprobe, thumbnail, and HLS operations.

These boundaries are intentional: infrastructure, domain policy, external integrations, presentation, and process lifecycle should be independently reviewable and testable.

## Event delivery

Use a transactional outbox pattern. The domain mutation and its `notification_outbox` row should be written in the same database transaction. The bot claims rows using a lease and `FOR UPDATE SKIP LOCKED`, sends the corresponding Discord message, then marks the event processed. Failed sends return to the queue with capped exponential backoff and eventually become dead-lettered according to the row's `max_attempts`.

Delivery is at-least-once, not exactly-once. A process can crash after Discord accepts a message but before the database records success. Include a short event identifier in embeds, alert on repeated failures, and provide an admin replay workflow before production.

Keep the bot independent of the website request lifecycle. A Discord outage must not make video publication fail; the outbox safely waits for Discord to recover.

## Video lifecycle

`created/uploading -> uploaded -> queued/processing -> ready -> moderation decision -> published`.

Keep processing status, moderation status, and visibility as separate dimensions. A transcoded file does not imply permission to publish it. Public catalog queries must require a published state, ready processing, public visibility, and any required approval. The public catalog repository centralizes this predicate so a new endpoint does not accidentally expose pending, private, removed, or unprocessed videos.

## Scaling strategy

Start with a modular monolith API, one web process, one bot process, and one or more workers. Add replicas based on measurements, not pre-emptively. PostgreSQL coordinates outbox claiming; BullMQ distributes CPU-intensive media work. Use CDN delivery so video bytes do not pass through the API. Add a dedicated search engine only when PostgreSQL search metrics demonstrate a need.

## Account authentication — agreed target

Discord Tube will use Discord OAuth2 through Passport's `passport-discord` strategy as its only website sign-in method. It must request only the `identify` scope; email/password registration, email verification, and local passwords are out of scope. Resolve accounts using the immutable Discord user ID, not a mutable username, avatar, or email. Keep the provider identity mapping separate from the local user record. After OAuth succeeds, issue a distinct Discord Tube session; do not expose or reuse Discord OAuth tokens as the website session. OAuth state must be validated with a durable server-side store. See [Authentication and Account Sessions](AUTHENTICATION.md) for the complete target contract and acceptance tests. This is an architectural decision, not a claim that login is already implemented.

## Trust boundaries

- Browser -> API: authenticated first-party session, CSRF-safe mutations, schema validation, and rate limits.
- API -> Discord OAuth: server-only client secret, exact callback allow-list, one-time OAuth state, and only the `identify` scope; never expose OAuth credentials to the browser.
- Browser -> object storage: narrowly scoped short-lived upload authorization only.
- Worker -> FFmpeg: validated canonical paths, no shell interpolation, CPU/memory/time limits, bounded process output, and limited network access.
- API -> bot: durable DB outbox, not a public unauthenticated callback.
- Bot -> Discord: guild allow-list, channel allow-list, least-privilege permissions, authorized command checks, and mention parsing disabled for platform-generated embeds.
