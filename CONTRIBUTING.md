# Contributing

## Branches and pull requests

- Never push project implementation directly to main.
- Use a focused branch such as feat/video-upload or fix/outbox-retry.
- Open a pull request with intent, risk, tests, and operational impact.
- Keep secrets, real user data, uploads, and generated media out of Git.
- Do not report a feature as complete unless the real flow and failure cases have been verified.

## Definition of done

- Types and builds pass.
- Relevant tests cover success, authorization failure, retries, and failure handling.
- Database changes are included as forward-only migration files.
- API contracts and operator docs are updated.
- User-facing work remains responsive, accessible, and honest about placeholder states.
- No secrets, private file URLs, or user-supplied untrusted content are logged.
