# Data model

The migration in infra/db/001_initial.sql establishes the first relational foundation. UUID primary keys are used for internal records; public slugs and channel handles are display identifiers.

## Main entities

- users: account identity, normalized email, password hash or external identity link, role, account status, and timestamps.
- sessions: revocable user sessions with hashed token identifiers and expiry.
- channels: one channel per owner in the first version; unique lowercase handle and public profile metadata.
- videos: metadata, channel owner, slug, visibility, processing status, moderation status, publication date, and denormalized view count.
- video_assets: storage key, asset kind, size, MIME type, duration, resolution, and checksum. Do not store video bytes in PostgreSQL.
- categories / video_categories and tags / video_tags: normalized discovery taxonomy.
- playlists / playlist_items: ordered user-curated collections.
- subscriptions: channel follows.
- video_reactions and comments: user interactions.
- video_reports and moderation_actions: report queue, decisions, reasons, and audit trail.
- upload_sessions and processing_jobs: resumable upload and asynchronous conversion state.
- video_views_daily: aggregated metrics rather than an unbounded raw event table for each page load.
- notification_outbox: durable events for Discord delivery.
- audit_logs: security-sensitive and administrative actions.

## Invariants

1. Only videos where status is published, processing_status is ready, visibility is public, and moderation_status is approved (or an explicitly permitted not-required state) can appear in the public catalog.
2. A browser never selects an arbitrary storage key to read another user's private upload.
3. Every comment, reaction, playlist, upload, or moderation mutation is authorized by the API against the current principal.
4. Outbox event creation is committed in the same database transaction as the domain mutation that caused it.
5. One user can have at most one current reaction per video and at most one subscription per channel.
6. A moderation action retains who acted, when, what changed, and the reason.
7. Use migrations; do not edit a deployed database manually and forget to encode the change.

The current public catalog endpoint is intentionally read-only. Upload endpoints, identity providers, object-storage metadata, and complete moderation APIs are future vertical slices.
