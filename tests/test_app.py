import base64

import pytest
from fastapi.testclient import TestClient

from backend import app

PASSWORD = "test-only-random-secret-not-production"


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("CAREER_PASSWORD", PASSWORD)
    monkeypatch.delenv("DATABASE_URL", raising=False)
    return TestClient(app.make_app())


def auth():
    return ("operator", PASSWORD)


def test_liveness_public(client):
    assert client.get("/health/live").json() == {"status": "ok"}


@pytest.mark.parametrize("path", ["/", "/api/v1/status", "/api/v1/readiness", "/docs", "/assets/test.js"])
def test_private_by_default(client, path):
    response = client.get(path)
    assert response.status_code == 401
    assert "Basic" in response.headers["www-authenticate"]


@pytest.mark.parametrize("header", ["Basic !!!", "Bearer fake", "Basic", "Basic " + "A" * 4097])
def test_bad_auth(client, header):
    assert client.get("/api/v1/status", headers={"Authorization": header}).status_code == 401


def test_wrong_credentials(client):
    assert client.get("/api/v1/status", auth=("operator", "wrong")).status_code == 401
    assert client.get("/api/v1/status", auth=("other", PASSWORD)).status_code == 401


def test_status(client):
    response = client.get("/api/v1/status", auth=auth())
    assert response.status_code == 200
    assert response.json()["version"] == "0.1.0"
    assert all(m["state"] == "planned" for m in response.json()["modules"])
    assert response.headers["cache-control"] == "no-store"
    assert response.headers["x-frame-options"] == "DENY"


def test_readiness_unconfigured(client):
    assert client.get("/api/v1/readiness", auth=auth()).status_code == 503


def test_readiness_success(client, monkeypatch):
    monkeypatch.setattr(app, "database_ready", lambda _: True)
    assert client.get("/api/v1/readiness", auth=auth()).json() == {"database": "ready"}


@pytest.mark.parametrize("password", ["", "short", "a" * 24 + " "])
def test_fail_closed(monkeypatch, password):
    monkeypatch.setenv("CAREER_PASSWORD", password)
    with pytest.raises(RuntimeError):
        app.make_app()
