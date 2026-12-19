"""Single-operator portfolio contract and optimistic PostgreSQL writes."""
import re
from typing import Annotated, Literal

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Request
from psycopg.types.json import Jsonb
from pydantic import (
    BaseModel, ConfigDict, Field, TypeAdapter, ValidationError, HttpUrl, model_validator,
    field_validator, AwareDatetime,
)

MAX_BYTES = 2 * 1024 * 1024
MONTH = r"^([1-9][0-9]{3}-(0[1-9]|1[0-2]))?$"
ID = r"[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[1-8][a-fA-F0-9]{3}-[89abAB][a-fA-F0-9]{3}-[a-fA-F0-9]{12}"
STAMP = r"^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z$"


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, strict=True)

    @field_validator("*")
    @classmethod
    def clean(cls, value, info):
        if isinstance(value, str):
            if re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", value):
                raise ValueError("Invalid control character")
            if info.field_name in ("createdAt", "updatedAt"):
                TypeAdapter(AwareDatetime).validate_python(value)
        return value


class Profile(Strict):
    name: str = Field(min_length=1, max_length=100)
    headline: str = Field(max_length=150)
    location: str = Field(max_length=100)
    summary: str = Field(max_length=1600)
    updatedAt: str = Field(pattern=STAMP)


class Entry(Strict):
    id: str = Field(pattern="^" + ID + "$")
    kind: Literal["experience", "education", "skill", "certification", "project", "achievement", "goal"]
    title: str = Field(min_length=1, max_length=150)
    organization: str = Field(max_length=150)
    start: str = Field(pattern=MONTH)
    end: str = Field(pattern=MONTH)
    level: Literal["", "Learning", "Working", "Advanced", "Expert"]
    status: Literal["", "Planned", "In progress", "Completed"]
    details: str = Field(max_length=2400)
    evidenceUrl: str = Field(max_length=1024)
    evidenceNote: str = Field(max_length=300)
    projectId: str = Field(pattern="^(" + ID + ")?$")
    createdAt: str = Field(pattern=STAMP)
    updatedAt: str = Field(pattern=STAMP)

    @model_validator(mode="after")
    def check_fields(self):
        if self.evidenceUrl:
            link = HttpUrl(self.evidenceUrl)
            if (link.scheme != "https" or link.username or link.password
                    or not re.match(r"^https://[^/]", self.evidenceUrl, re.I)
                    or re.search(r"[\s\\]", self.evidenceUrl)):
                raise ValueError("Invalid link")
        if self.start and self.end and self.end < self.start:
            raise ValueError("Reversed months")
        if self.kind in ("experience", "education", "certification") and not self.organization:
            raise ValueError("Organization required")
        if self.kind in ("skill", "goal", "achievement") and self.organization:
            raise ValueError("Unexpected organization")
        if (self.kind == "skill") != bool(self.level) or (self.kind == "goal") != bool(self.status):
            raise ValueError("Invalid level or status")
        if self.kind == "achievement" and not self.details:
            raise ValueError("Result required")
        if self.kind != "achievement" and self.projectId:
            raise ValueError("Project link requires achievement")
        if self.kind == "experience" and not self.start:
            raise ValueError("Start required")
        if (self.start and self.kind in ("skill", "goal")) or (self.end and self.kind in ("skill", "achievement")):
            raise ValueError("Unexpected date")
        return self


class Workspace(Strict):
    schemaVersion: int = Field(ge=1, le=1)
    profile: Profile | None
    records: list[Entry] = Field(max_length=500)

    @model_validator(mode="after")
    def relationships(self):
        records = {item.id: item.kind for item in self.records}
        if len(records) != len(self.records):
            raise ValueError("Duplicate record")
        if any(item.projectId and records.get(item.projectId) != "project" for item in self.records):
            raise ValueError("Missing linked project")
        return self


async def payload(request: Request) -> Workspace:
    if request.headers.get("content-type", "").split(";")[0].strip().lower() != "application/json":
        raise HTTPException(415, "JSON required")
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > MAX_BYTES:
            raise HTTPException(413, "Workspace too large")
        body.extend(chunk)
    try:
        return Workspace.model_validate_json(body)
    except ValidationError:
        # Never echo CV contents, URLs or invalid personal data in API errors.
        raise HTTPException(422, "Invalid workspace") from None


def revision(request: Request) -> int:
    action = "erase" if request.method == "DELETE" else "save"
    origin = request.headers.get("origin")
    if (request.headers.get("x-career-action") != action
            or request.headers.get("sec-fetch-site", "same-origin") != "same-origin"
            or (origin is not None and origin != str(request.base_url).rstrip("/"))):
        raise HTTPException(403, "Same-origin action required")
    match = re.fullmatch(r'"([0-9]{1,15})"', request.headers.get("if-match", ""))
    if not match:
        raise HTTPException(428, "Workspace revision required")
    return int(match[1])


def transact(dsn: str, expected: int | None = None, document: Workspace | None = None):
    unavailable = HTTPException(503, "Workspace unavailable")
    if not dsn:
        raise unavailable
    try:
        with psycopg.connect(dsn, connect_timeout=4) as conn:
            conn.execute("SET LOCAL statement_timeout = 5000")
            if expected is None:
                row = conn.execute("SELECT revision, document FROM career_workspace WHERE singleton").fetchone()
                if not row:
                    raise unavailable
            else:
                row = conn.execute("""
                    UPDATE career_workspace
                    SET document = %s, revision = revision + 1, updated_at = now()
                    WHERE singleton AND revision = %s RETURNING revision, document
                """, (Jsonb(document.model_dump()), expected)).fetchone()
                if not row:
                    raise HTTPException(409, "Workspace changed")
            return {"revision": row[0], "document": Workspace.model_validate(row[1]).model_dump()}
    except (psycopg.Error, ValueError):
        raise unavailable from None


def router(dsn: str) -> APIRouter:
    routes = APIRouter(prefix="/api/v1")

    @routes.get("/workspace")
    def load():
        return transact(dsn)

    @routes.put("/workspace")
    def save(expected: Annotated[int, Depends(revision)], document: Annotated[Workspace, Depends(payload)]):
        return transact(dsn, expected, document)

    @routes.delete("/workspace")
    def erase(expected: Annotated[int, Depends(revision)]):
        return transact(dsn, expected, Workspace(schemaVersion=1, profile=None, records=[]))

    return routes
