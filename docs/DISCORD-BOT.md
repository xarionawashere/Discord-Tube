# Official Discord bot

## Scope

The bot serves one official Discord guild only. It is not a public multi-server bot and does not provide video or music playback in Discord. Its job is platform operations: announcements, moderation notifications, system alerts, logs, and restricted slash commands.

## Required environment

- DISCORD_TOKEN: bot token; secret.
- DISCORD_CLIENT_ID: Discord application ID.
- DISCORD_GUILD_ID: the one official guild ID; required.
- DISCORD_CHANNEL_VIDEO_ID: new-video announcements.
- DISCORD_CHANNEL_LOGS_ID: application and admin logs.
- DISCORD_CHANNEL_MODERATION_ID: reports and review alerts.
- DISCORD_CHANNEL_ANNOUNCEMENTS_ID: official announcements.
- API_BASE_URL: API base URL used by status and metadata commands.
- DATABASE_URL: PostgreSQL connection string.

## Guild restriction

- Register slash commands through the guild-command endpoint only, never global commands.
- Ignore interactions not originating from the configured official guild.
- If the bot joins another guild, log the event and leave it.
- Do not treat channel names as identities; use configured channel IDs.
- If a required target channel is not configured or unavailable, do not silently discard an event. Keep it retryable and surface operational diagnostics.

## Initial commands

- /ping: returns bot responsiveness and latency.
- /platform-status: checks API readiness.
- /video-info: requests public API metadata for a video identifier.
- /announce: sends an announcement to the configured announcement channel; requires Manage Server permission in the official guild and creates an audit record.

## Event routing

- video.published -> video announcement channel.
- video.reported and moderation.review_required -> moderation channel.
- moderation.action, user.registered, platform.event -> logs channel.
- announcement.published and platform.incident -> official announcements or logs according to severity.

Embed content must be length-limited, escape untrusted text safely, and use platform-owned URLs. Do not render arbitrary user-provided URLs as trusted destinations.

## Operational expectations

- Respond to interactions quickly; use ephemeral error replies for unauthorized or failed sensitive actions.
- Handle Discord rate limits and recover after reconnects.
- Retry transient delivery failures with backoff and stop/review after a configured maximum.
- Include a short outbox event ID in each event embed to aid deduplication.
- Use SIGINT/SIGTERM cleanup to close Discord and PostgreSQL connections.
- Keep Discord credentials out of web bundles, logs, commits, and issue reports.
