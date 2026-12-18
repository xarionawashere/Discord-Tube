# Security baseline

This document is a required baseline, not a claim that the platform is already production-secure.

## Identity and authorization

- Implement verified email or an explicitly documented identity provider before open registration.
- Store password hashes using a modern dedicated password-hashing function if local passwords are introduced; never store plaintext passwords.
- Use secure, HttpOnly, SameSite cookies and CSRF defenses for cookie-authenticated writes.
- Enforce ownership and role checks in the API; hiding a button in the browser is not authorization.
- Require strong authentication for platform administrators and separate administrator, moderator, and creator capabilities.
- Add rate limits and abuse monitoring to login, upload, comments, reports, reactions, and search.

## Upload and media processing

- Enforce a configurable upload-size limit and storage quota.
- Generate object keys server-side; do not trust filenames, extensions, or browser MIME declarations.
- Validate content with magic bytes and ffprobe; reject malformed or unsupported media.
- Keep original uploads private and isolated from executable/static web roots.
- Run FFmpeg with fixed argument arrays (never shell interpolation), least privilege, CPU/memory limits, and a strict timeout.
- Prevent archive/path traversal, local-file read, SSRF, and accidental processing of arbitrary filesystem paths.
- Use resumable multipart uploads and expiry cleanup for abandoned sessions.
- Scan/report content according to platform policies; technical file validity is not content approval.

## Discord integration

- Bind all commands to the configured official guild.
- Leave any unexpected guild.
- Grant only the specific Discord permissions used.
- Check command permissions again in code.
- Allow-list channel IDs; do not accept a raw channel ID from untrusted event payloads.
- Keep tokens in environment/secret manager; rotate on exposure.
- The API should not accept an unauthenticated request that can make the bot post arbitrary content.

## Data and operations

- TLS in transit, encryption at rest via managed services where available, and restricted database roles.
- Do not log passwords, tokens, session cookies, upload URLs, or private video URLs.
- Keep auditable records of moderation and privileged operations.
- Test database restore, object lifecycle cleanup, and incident response.
- Use a Content Security Policy, security headers, dependency scanning, and automated tests.
- Add lawful retention, removal, copyright notice/counter-notice, privacy, and age-related workflows before public launch.

## Launch blockers

Production launch must remain blocked until authentication, upload authorization, object-storage integration, moderation procedures, backups/restores, rate limits, monitoring, and legal review are complete.
