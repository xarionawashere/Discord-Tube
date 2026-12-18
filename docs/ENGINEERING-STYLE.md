# Engineering and Code Structure

This document defines how new code is organized so Discord Tube can grow without turning into a handful of oversized files.

## Default rules

1. **Keep composition roots small.** Entry files such as web pages, Nest modules, bot `index.ts`, and worker `main.ts` assemble modules; they should not contain all business logic.
2. **Group by feature and responsibility.** Put related controllers, DTOs, services, repositories, and tests next to the feature they belong to.
3. **One clear owner per concern.** HTTP handling belongs to controllers; use-case decisions belong to services; SQL belongs to repositories; external API calls belong to clients; process startup/shutdown belongs to entry files.
4. **Prefer explicit dependencies.** Pass services through constructors. Avoid hidden global mutable state and circular feature imports.
5. **Validate at boundaries.** Browser input, query parameters, JSON payloads, environment configuration, and worker job data are untrusted until validated.
6. **Never trust client paths or filenames.** Upload orchestration generates storage keys. The media worker accepts only trusted queued jobs and validates the canonical path inside its workspace.
7. **Fail visibly and safely.** Log concise, useful diagnostics without secrets. Do not silently swallow failures or report an action as successful before the relevant system confirms it.
8. **Keep demo data honest.** Sample content is labelled as preview data. Selecting a local file is not a successful upload; generated HLS files on local disk are not yet a production streaming service.

## Naming and layout

- TypeScript files use lowercase kebab-case names.
- React components, classes, DTOs, and types use PascalCase.
- Functions and local variables use camelCase.
- Environment variables use uppercase snake case.
- Feature styles live in their own CSS files. Shared design tokens and responsive rules should not be duplicated across page styles.
- Prefer named exports for reusable modules so imports remain explicit.
- When a file grows past roughly 250–300 lines, review whether it contains more than one responsibility. This is a review trigger, not a strict line-count limit.

## API feature checklist

A typical API feature should contain only the files it actually needs:

- `<feature>.module.ts` — provider and dependency wiring.
- `<feature>.controller.ts` — HTTP contract and status codes.
- `dto/` — request DTOs validated with class-validator and transformed deliberately.
- `<feature>.service.ts` — use-case rules and domain decisions.
- `<feature>.repository.ts` — parameterized SQL and persistence queries.
- `test/` — success, validation, authorization, visibility and failure cases.

Do not add empty classes just to satisfy the template. A small read-only feature may need fewer files, but the separation between HTTP, policy, and SQL should stay clear.

## External service rules

- Discord commands are registered for the configured official guild only. Do not add global command registration unless the product owner changes this requirement.
- API calls and process commands have explicit timeouts.
- FFmpeg runs with argument arrays and `shell: false`; never concatenate a user-controlled string into a shell command.
- Outbox delivery is at-least-once. Event IDs should remain visible in logs and embeds so duplicate or failed delivery can be investigated.
- Do not place Discord tokens, storage secrets, internal API keys, user data, or private playback URLs in logs, source code, commits, or browser bundles.

## Verification before declaring a change done

Run all three from the repository root:

```sh
pnpm typecheck
pnpm test
pnpm build
```

Tests should cover both expected behavior and at least the most important failure boundaries. For API changes, test the returned status/data and authorization decisions. For worker changes, test path confinement, resource limits, and failure behavior. For bot changes, test the official-guild policy, permission checks, routing, and retry rules.

Before production, also verify real authentication, upload authorization, object storage, playback delivery, moderation/takedown paths, monitoring, backup restore, and service cost/performance. A passing build is necessary, not sufficient.
