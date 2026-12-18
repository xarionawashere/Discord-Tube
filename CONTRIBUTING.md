# Contributing

## Preferred workflow for Discord Tube

The project owner has chosen a direct-to-main workflow for this repository to keep iteration simple. Work directly on main and commit focused changes there unless the owner explicitly requests a separate branch or pull request.

Before committing meaningful code changes, run:
- pnpm typecheck
- pnpm test
- pnpm build

If any check fails, fix the problem before describing the change as complete. Keep commits focused and describe their effect clearly.

## Definition of done

- Types and builds pass.
- Relevant tests cover success, authorization failure, retries, and failure handling.
- Database changes are included as forward-only migration files.
- API contracts and operator docs are updated.
- User-facing work remains responsive, accessible, and honest about placeholder states.
- No secrets, private file URLs, or user-supplied untrusted content are logged.
- Production readiness is not claimed until real upload, playback, authorization, moderation, backup, and operational flows have been verified.

## Security

Keep secrets, real user data, uploads, and generated media out of Git. Never commit .env or Discord credentials. Use .env.example only for non-sensitive placeholders.
