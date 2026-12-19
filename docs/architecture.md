# Architecture and data boundaries

## Two build targets

| | Cloudflare Pages | Private operator server |
| --- | --- | --- |
| Command in frontend | `npm run build` | `npm run build:server` |
| Output | `dist` | `dist-server` |
| Storage | IndexedDB, local to browser profile and origin | PostgreSQL, shared by authenticated operator sessions |
| Network | Self-hosted HTML, CSS, JS, fonts and SVG | Same-origin UI and FastAPI |
| Authentication | Public application shell | HTTP Basic, loopback deployment |
| Failure behavior | Storage error with retry | API error with retry |

The Vite build mode selects a storage adapter at compilation. A failed operation never falls back to another store. The static build has no API dependency. It uses hash routes, which work on direct loads without a rewrite rule. Cloudflare applies the static `_headers` policy. Its connection policy blocks fetch, XHR and WebSocket requests. An operator can still navigate to external evidence links.

Use a dedicated hostname and a trusted browser profile. A script running on the same origin can read local data. Browser persistence is subject to storage permissions, eviction and private-window policies. The app has no encryption or account recovery layer. Protect local backups separately. Never add personal exports, environment files or database volumes to source control.

## Workspace format

The same version 1 document travels between installations. It contains `schemaVersion`, an optional `profile` (null when absent) and an array of `records`. Each record has a UUID, kind, title, UTC timestamps, typed fields and optional evidence references. A linked achievement names an existing project UUID. Both adapters validate on read and before writes. The server independently validates incoming JSON, rejects unknown fields and returns generic validation messages.

The snapshot envelope adds a monotonically increasing `revision`. It stays out of exports. A restore validates the document and uses the destination's current revision. Editing and deletion use the same conflict checks. An erase clears personal content while preserving the revision, preventing resurrection by an older tab. The limit is 500 records and 2 MiB per document.

- IndexedDB opens `career-manager` version 1 and creates the `workspaces` store during upgrade. It reads and writes the `personal` key in one transaction. Success is reported when the transaction commits.
- PostgreSQL stores one JSONB document per installation. A conditional update checks the revision and increments it atomically. PostgreSQL transactions protect writes across processes.
- The fictional example uses memory only. Neither storage adapter is written while viewing it.

## Private server startup and migration

The Compose app runs as an unprivileged user with a read-only root filesystem. Only the app port on 127.0.0.1 is published. Docker builds the server UI and runs `python -m backend.migrate` before Uvicorn. For development without Docker, build the private frontend, export `DATABASE_URL` and `CAREER_PASSWORD` in the shell, install the Python requirements and start from the repository root.

```sh
python -m backend.migrate
python -m uvicorn backend.app:make_app --factory --host 127.0.0.1 --port 8080 --no-access-log
```

The migration runner holds a transaction-scoped advisory lock and applies ordered SQL files from `backend/migrations`. It records completed filenames in `career_migrations`. Append new migrations without renaming or editing applied files. v0.1 had no career records to transform. The first migration adds a singleton row with an empty workspace. The runner rejects incompatible migration history. On failure check connectivity and the schema before retrying. Do not discard the database volume.

## API contract

Only `GET /health/live` is public. The following endpoints require operator authentication, return non-cacheable responses and accept no cross-origin browser integration.

| Endpoint | Behavior |
| --- | --- |
| `GET /api/v1/status` | App version and module states |
| `GET /api/v1/readiness` | Tests the migrated workspace row. Returns 503 when unavailable. |
| `GET /api/v1/workspace` | Current revision and document |
| `PUT /api/v1/workspace` | Validates and replaces the document, then returns the new snapshot |
| `DELETE /api/v1/workspace` | Replaces the active workspace with an empty document and returns the new snapshot |

Writes require a quoted revision in `If-Match` (for example `"0"`) and an `X-Career-Action` of `save` for PUT or `erase` for DELETE. PUT accepts `application/json`. Origin and Fetch Metadata are checked when present. No CORS allowance is configured. A stale revision yields 409. Missing preconditions yield 428. An unexpected origin or action yields 403. The server rejects oversized bodies with 413 and invalid documents with 422.

## Security and operations

All holders of the operator credentials share one workspace. Keep Basic authentication on loopback. Before remote use, design TLS, restricted access, rate limiting, identity and session management, trusted proxy configuration, encrypted backups and restore tests. The schema provides no per-user isolation. Deletion is logical and does not erase historical backups or WAL. The app does not contact an AI service, scrape jobs or submit applications.
