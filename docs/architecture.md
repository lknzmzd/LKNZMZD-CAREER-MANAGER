# Architecture and security

React/TypeScript UI and FastAPI share one origin. PostgreSQL is isolated in the Compose network; only the application loopback port is published. Authentication is fail-closed when the operator password is missing or too short. Only liveness is public. Readiness reports a generic state without connection details.

HTTP Basic is a bootstrap mechanism, not a production identity system. Before remote deployment require TLS, rate limiting, secure sessions or upstream identity, CSRF defenses for writes, backups and restoration drills. Do not rely on gitignore alone; review staged changes. Never store real personal information in public fixtures or issue descriptions.

v0.2 proposed data model: profile, employment records, education, skills, achievements and evidence references. All private, with timestamps and explicit validation. Use reviewed schema migrations, not automatic destructive changes. Future AI calls need opt-in disclosure of what data leaves the server. No agents may apply or post without explicit operator approval.

No data mutations exist in v0.1. Database readiness tests currently mock successful connectivity; a real integration test runs separately in CI. Dependency ranges are not a lockfile; reproducible builds and dependency audit remain release gates before remote hosting.
