import os
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg.conninfo import make_conninfo
from pydantic import ValidationError

from backend.app import make_app
from backend.migrate import migrate
from backend.workspace import MAX_BYTES, Workspace

PASSWORD = "local-test-operator-password-only"
PATH = "/api/v1/workspace"
EMPTY = {"schemaVersion": 1, "profile": None, "records": []}
STAMP = "2026-03-19T15:00:00.000Z"
PROJECT = {
    "id": str(uuid4()), "kind": "project", "title": "Example project",
    "organization": "", "start": "2021-08", "end": "", "level": "", "status": "",
    "details": "", "evidenceUrl": "https://example.org/project",
    "evidenceNote": "", "projectId": "", "createdAt": STAMP, "updatedAt": STAMP,
}
ACHIEVEMENT = {
    **PROJECT, "id": str(uuid4()), "kind": "achievement", "title": "Saved time",
    "details": "Cut review time by 10 minutes.", "projectId": PROJECT["id"],
}
DOCUMENT = {
    **EMPTY, "profile": {"name": "Test", "headline": "Design", "location": "", "summary": "", "updatedAt": STAMP},
    "records": [PROJECT, ACHIEVEMENT],
}


def headers(revision=0, action="save"):
    return {"If-Match": f'"{revision}"', "X-Career-Action": action}


def new_client(monkeypatch, dsn=""):
    monkeypatch.setenv("CAREER_PASSWORD", PASSWORD)
    monkeypatch.setenv("DATABASE_URL", dsn)
    client = TestClient(make_app())
    client.auth = ("operator", PASSWORD)
    return client


@pytest.mark.parametrize("method", ["PUT", "DELETE"])
def test_writes_require_credentials(method, monkeypatch):
    client = new_client(monkeypatch)
    client.auth = None
    response = client.request(method, PATH, headers=headers(), json=DOCUMENT)
    assert response.status_code == 401
    assert response.headers["cache-control"] == "no-store"


@pytest.mark.parametrize("extra,expected", [
    ({"Origin": "https://other.invalid"}, 403),
    ({"Sec-Fetch-Site": "same-site"}, 403),
    ({"X-Career-Action": ""}, 403),
    ({"X-Career-Action": "erase"}, 403),
    ({"If-Match": "*"}, 428),
    ({"If-Match": ""}, 428),
    ({"Content-Type": "text/plain"}, 415),
])
def test_write_guards(monkeypatch, extra, expected):
    client = new_client(monkeypatch)
    response = client.put(PATH, headers={**headers(), **extra}, json=DOCUMENT)
    assert response.status_code == expected
    assert "access-control-allow-origin" not in response.headers


def test_delete_requires_erase(monkeypatch):
    assert new_client(monkeypatch).delete(PATH, headers=headers()).status_code == 403


def test_offline_fails_closed(monkeypatch):
    client = new_client(monkeypatch)
    for response in (client.get(PATH), client.put(PATH, json=DOCUMENT, headers=headers())):
        assert response.status_code == 503
        assert response.json() == {"detail": "Workspace unavailable"}


def test_invalid_input_is_not_reflected(monkeypatch):
    client = new_client(monkeypatch)
    invalid = {**DOCUMENT, "private-test-value": "private-test-value"}
    for body in [invalid, {**EMPTY, "schemaVersion": True}, {**EMPTY, "records": [PROJECT, PROJECT]}]:
        res = client.put(PATH, json=body, headers=headers())
        assert res.status_code == 422
        assert res.json() == {"detail": "Invalid workspace"}
    res = client.put(PATH, content=b"{" * (MAX_BYTES + 1), headers={**headers(), "content-type": "application/json"})
    assert res.status_code == 413


@pytest.mark.parametrize("invalid", [
    {"start": "2020-13"}, {"end": "2019-04"}, {"title": "\t"}, {"title": "X" * 151},
    {"evidenceUrl": "javascript:alert(1)"}, {"evidenceUrl": "https://user:pass@example.org"},
    {"evidenceUrl": "http://example.org"}, {"level": "Learning"}, {"createdAt": "2020-01-01"},
    {"kind": "skill"}, {"kind": "experience"}, {"kind": "goal"}, {"kind": "certification"},
    {"kind": "education"}, {"kind": "other"}, {"details": "x\x00y"}, {"projectId": PROJECT["id"]},
])
def test_reject_invalid_entries(invalid):
    with pytest.raises(ValidationError):
        Workspace.model_validate({**EMPTY, "records": [{**PROJECT, **invalid}]})


def test_validate_project_links():
    assert Workspace.model_validate(DOCUMENT).model_dump() == DOCUMENT
    with pytest.raises(ValidationError):
        Workspace.model_validate({**EMPTY, "records": [ACHIEVEMENT]})


@pytest.fixture
def database():
    dsn = os.getenv("TEST_DATABASE_URL")
    if not dsn:
        pytest.skip("Set TEST_DATABASE_URL to run with PostgreSQL")
    # Each test owns a randomly named schema. Never wipe a configured workspace.
    schema = "test_" + uuid4().hex
    with psycopg.connect(dsn, autocommit=True) as conn:
        ident = psycopg.sql.Identifier(schema)
        conn.execute(psycopg.sql.SQL("CREATE SCHEMA {}").format(ident))
        try:
            yield make_conninfo(dsn, options=f"-c search_path={schema}")
        finally:
            conn.execute(psycopg.sql.SQL("DROP SCHEMA {} CASCADE").format(ident))


def test_database_cycle(monkeypatch, database):
    client = new_client(monkeypatch, database)
    assert client.get("/api/v1/readiness").status_code == 503
    migrate(database)
    assert client.get("/api/v1/readiness").status_code == 200
    assert client.get(PATH).json() == {"revision": 0, "document": EMPTY}
    first = client.put(PATH, json=DOCUMENT, headers={**headers(), "Origin": "http://testserver"})
    assert first.status_code == 200
    assert first.json() == {"revision": 1, "document": DOCUMENT}
    migrate(database)
    assert new_client(monkeypatch, database).get(PATH).json() == first.json()
    assert client.put(PATH, headers=headers(), json=EMPTY).status_code == 409
    assert client.delete(PATH, headers=headers(0, "erase")).status_code == 409
    assert client.get(PATH).json() == first.json()
    assert client.delete(PATH, headers=headers(1, "erase")).json() == {"revision": 2, "document": EMPTY}
    assert client.put(PATH, headers=headers(1), json=DOCUMENT).status_code == 409
    assert client.get(PATH).json() == {"revision": 2, "document": EMPTY}


def test_parallel_writers(monkeypatch, database):
    migrate(database)
    clients = [new_client(monkeypatch, database) for _ in range(2)]
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda c: c.put(PATH, json=DOCUMENT, headers=headers()), clients))
    assert sorted(result.status_code for result in results) == [200, 409]
    assert clients[0].get(PATH).json() == {"revision": 1, "document": DOCUMENT}
