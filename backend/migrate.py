"""Apply ordered SQL files once, in a single transaction."""
import os
from pathlib import Path

import psycopg


def migrate(dsn: str) -> None:
    if not dsn:
        raise RuntimeError("DATABASE_URL is required for migrations")
    with psycopg.connect(dsn, connect_timeout=5) as conn:
        conn.execute("SELECT pg_advisory_xact_lock(34191602)")
        conn.execute("""
            CREATE TABLE IF NOT EXISTS career_migrations (
                filename text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now()
            )
        """)
        applied = {row[0] for row in conn.execute("SELECT filename FROM career_migrations")}
        files = sorted(Path(__file__).with_name("migrations").glob("*.sql"))
        if applied != {f.name for f in files[:len(applied)]}:
            raise RuntimeError("Incompatible database version. Check migration files.")
        for path in files[len(applied):]:
            conn.execute(path.read_text(encoding="utf-8"))
            conn.execute("INSERT INTO career_migrations(filename) VALUES (%s)", (path.name,))


if __name__ == "__main__":
    try:
        migrate(os.environ.get("DATABASE_URL", ""))
    except (psycopg.Error, ValueError):
        raise SystemExit("Migration failed. Check database connectivity and schema.") from None
