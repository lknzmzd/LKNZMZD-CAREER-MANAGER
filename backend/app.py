import base64
import binascii
import hmac
import os
from pathlib import Path

import psycopg
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .workspace import router

VERSION = "0.2.0"
ROOT = Path(__file__).resolve().parents[1]
MODULES = [
    {"name": "Career profile", "state": "active"},
    {"name": "Portfolio intelligence", "state": "planned"},
    {"name": "Opportunity radar", "state": "planned"},
    {"name": "Application tracker", "state": "planned"},
    {"name": "Salary intelligence", "state": "planned"},
    {"name": "Interview preparation", "state": "planned"},
]


def valid_credentials(header: str, password: str) -> bool:
    scheme, _, encoded = header.partition(" ")
    if scheme.lower() != "basic" or not encoded or len(encoded) > 4096:
        return False
    try:
        supplied = base64.b64decode(encoded, validate=True)
    except (ValueError, binascii.Error):
        return False
    return hmac.compare_digest(supplied, ("operator:" + password).encode("utf-8"))


def database_ready(dsn: str) -> bool:
    if not dsn:
        return False
    try:
        with psycopg.connect(dsn, connect_timeout=3) as conn:
            return conn.execute("SELECT 1 FROM career_workspace WHERE singleton").fetchone() == (1,)
    except (psycopg.Error, ValueError):
        return False


def make_app() -> FastAPI:
    password = os.environ.get("CAREER_PASSWORD", "")
    if len(password) < 24 or not password.isascii() or any(c.isspace() for c in password):
        raise RuntimeError("Set CAREER_PASSWORD to a strong random ASCII secret (24+ characters)")
    dsn = os.environ.get("DATABASE_URL", "")
    app = FastAPI(title="Career Manager", version=VERSION,
                  docs_url=None, redoc_url=None, openapi_url=None)

    @app.middleware("http")
    async def protect(request: Request, call_next):
        if request.url.path != "/health/live" and not valid_credentials(
            request.headers.get("authorization", ""), password
        ):
            response = JSONResponse({"detail": "Authentication required"}, status_code=401,
                                    headers={"WWW-Authenticate": 'Basic realm="Career Manager", charset="UTF-8"'})
        else:
            response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; object-src 'none'; base-uri 'none'; "
            "frame-ancestors 'none'; form-action 'self'"
        )
        return response

    @app.get("/health/live")
    def live():
        return {"status": "ok"}

    @app.get("/api/v1/status")
    def status():
        return {"version": VERSION, "mode": "server", "modules": MODULES}

    @app.get("/api/v1/readiness")
    def readiness():
        ready = database_ready(dsn)
        return JSONResponse({"database": "ready" if ready else "unavailable"},
                            status_code=200 if ready else 503)

    app.include_router(router(dsn))
    dist = ROOT / "frontend" / "dist-server"
    if (dist / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

    @app.get("/")
    def index():
        if (dist / "index.html").is_file():
            return FileResponse(dist / "index.html")
        return JSONResponse({"detail": "Frontend not built. See README."}, status_code=503)

    return app
