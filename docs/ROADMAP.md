# Roadmap

## Phase 0 — Foundation and module structure

- Monorepo and local infrastructure.
- Premium responsive web shell and sample catalog/watch/studio screens.
- API readiness and public published-video catalog reads.
- PostgreSQL schema foundation.
- Feature-based API modules with controller/service/repository/DTO separation.
- Single-official-guild bot with separate command/configuration/API/outbox modules.
- Media worker with separate config, source-path validation, process runner, and video-processing service.
- CI with TypeScript checks, unit tests, and workspace builds.

Exit criteria: modules remain focused; package checks pass; source paths cannot escape the worker workspace; bot refuses non-official guilds; core authorization and routing rules are covered by tests.

## Phase 1 — Identity and channels

- Registration/login, email verification, revocable sessions, account recovery.
- Channel profile creation and editing.
- Server-side RBAC, creator dashboard, audit actions.
- Auth and permission tests.

## Phase 2 — Uploads and object storage

- Signed, short-lived, resumable multipart upload sessions.
- S3-compatible storage adapter, private originals, cleanup for abandoned multipart uploads.
- Upload completion verification, safe metadata extraction.
- Upload API creates trusted, idempotent BullMQ jobs; no browser-controlled file path may be enqueued.
- HLS renditions and thumbnail generation; store derived assets and publish playback manifests through a CDN.
- Upload and processing status screens.

## Phase 3 — Watch and community

- Real playback, playlists, comments, reactions, subscriptions.
- View accounting and daily aggregates with abuse controls.
- Search and category discovery backed by real API data.
- Responsive UI and accessibility review.

## Phase 4 — Moderation and official Discord automation

- Report submission, review queue, decisions, appeals and takedown logs.
- Transactional outbox writes within domain transactions.
- Configurable channel routing and bot delivery dashboard.
- Announcement composer and audit integration.
- Outbox dead-letter and safe replay tools.

## Phase 5 — Production readiness

- Object-storage/CDN cost and performance measurement.
- Security testing, dependency scanning, rate limits, observability and alerting.
- Backups and a demonstrated restore drill.
- Privacy, copyright and content-policy workflows; legal review.
- Closed beta, load tests, fixes, controlled public launch.

Do not call the platform production-ready until the launch blockers in SECURITY.md are closed.
