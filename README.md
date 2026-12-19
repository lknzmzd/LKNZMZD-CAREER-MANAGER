# LKNZMZD Career Manager

**v0.2.0 · Professional profile and career evidence**

A personal workspace for work history, education, skills, certifications, projects, achievements and career goals. Link an achievement to a project, add supporting evidence and find it later when preparing a CV or interview.

**[Set up Cloudflare Pages](docs/cloudflare-pages.md)** · [User guide](docs/user-guide.md) · [Storage and API](docs/architecture.md) · [Roadmap](docs/roadmap.md)

## Publish the webpage from GitHub

Import this repository into **Cloudflare Pages**. Select the following settings.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Root directory | `frontend` |
| Framework preset | React (Vite) or None with the settings below |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node.js | 22, selected by `frontend/.node-version` |
| Secrets, database bindings and API URL | Leave empty |

The default build is a static website. Visitors can open it without a login. Each browser stores its own records in IndexedDB. No profile is bundled with the site. **View example** opens fictional records in a separate read-only view.

Use the final hostname before entering real data. A preview, a custom domain and another device each have separate storage. Use **Data & privacy → Export JSON** to move your workspace. Anyone with access to the same browser profile can see the records. Neither local storage nor backups are encrypted by this app.

## Run locally

Use Node.js 22. From the repository root, run the following commands.

```sh
cd frontend
npm ci
npm run build
npm run preview
```

Open the loopback address printed by Vite. The preview serves the static build. Use `npm run dev` for development. Both use the current browser and hostname, including its port.

## Optional private server

Use this option for a single operator who needs the same database across trusted devices. The Cloudflare Pages site works independently of this installation.

1. Copy `.env.example` to `.env` in the repository root.
2. Set `CAREER_PASSWORD` and `POSTGRES_PASSWORD` to different URL-safe random values. Run `python -c "import secrets; print(secrets.token_urlsafe(32))"` twice.
3. Run `docker compose up --build -d`. The app applies the SQL migrations before starting FastAPI.
4. Open [localhost:8080](http://localhost:8080) as `operator` with `CAREER_PASSWORD`. Check for **Private server** in the top bar.
5. Stop with `docker compose down`. The database volume is retained.

Upgrading from v0.1 uses the existing Compose volume. Keep the existing database password and back up the volume before upgrading. The first migration adds a workspace without dropping old tables. HTTP Basic is intended for local use. Keep the loopback binding and read the [private hosting notes](docs/architecture.md) before planning remote access.

## Tests

From the repository root, use Python 3.12. Set `TEST_DATABASE_URL` to a disposable PostgreSQL database to include the migration and concurrent-write tests. They use isolated schemas and skip when that variable is unset.

```sh
python -m pip install -r backend/requirements-dev.txt
python -m pytest -q
cd frontend
npm ci
npm test
npm run build
npm run build:server
npx playwright install chromium --only-shell
npm run test:browser
```

The browser tests serve the production Pages output with the response headers from `_headers`. To use an installed Chromium binary, set `CHROMIUM_PATH` to its executable. Generated builds, exports, runtime data, personal documents and credentials belong outside the public Git history.
