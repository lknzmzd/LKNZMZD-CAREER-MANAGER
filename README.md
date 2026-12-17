# LKNZMZD Career Manager

**v0.1.0 — Career Intelligence Foundation**

Single-operator career management application. This public repository contains source code only. No personal CV, compensation, applications, credentials or production database should be committed.

## Run locally (Docker Compose)

1. Install Docker with Compose.
2. Copy `.env.example` to `.env`.
3. Set both passwords to independent random URL-safe strings of at least 32 characters. For example, run `python -c "import secrets; print(secrets.token_urlsafe(32))"` twice.
4. Run `docker compose up --build -d`.
5. Open http://localhost:8080 and authenticate as `operator` with CAREER_PASSWORD.
6. Stop with `docker compose down` (database volume retained).

The service binds only to loopback. Do not expose it directly on the Internet. Remote access requires a TLS reverse proxy or private VPN, with rate limiting and restricted access. HTTP Basic authentication is intentionally temporary and not suitable for plaintext remote access.

## Development

Backend (Python 3.12): from the repository root, `python -m pip install -r backend/requirements-dev.txt`, then `python -m pytest -q`. Run with `python -m uvicorn backend.app:make_app --factory --host 127.0.0.1 --port 8080` after setting CAREER_PASSWORD and DATABASE_URL. Build the UI in frontend with `npm install && npm run build` (Node 22). The backend serves frontend/dist.

## Scope

Authenticated dashboard, public minimal liveness, authenticated database readiness, PostgreSQL service, single-origin UI, baseline tests and container configuration. No personal-data collection, AI agents, job scraping, or application submission yet. No production deployment is claimed.

See [architecture](docs/architecture.md) and [roadmap](docs/roadmap.md).
