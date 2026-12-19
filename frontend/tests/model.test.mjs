import { test } from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { checked, matching, hasEvidence, newEntry, parseBackup, blank, maxBytes } from "../src/model.ts";
import { localStore } from "../src/local.ts";

const record = (kind, fields) => ({ ...newEntry(kind), title: "Test", ...fields });
const project = record("project", { title: "Automation tooling" });
const achievement = record("achievement", { title: "Faster reporting", details: "Saved 30 minutes.", projectId: project.id, evidenceNote: "Release log" });
const document = { ...blank(), records: [project, achievement] };

test("a portable backup round-trips linked evidence", () => {
  assert.deepEqual(parseBackup(JSON.stringify(document)), document);
  assert.ok(hasEvidence(achievement));
  assert.ok(!hasEvidence(project));
});
test("search covers evidence and uses all terms", () => {
  assert.deepEqual(matching(document.records, "release FASTER"), [achievement]);
  assert.deepEqual(matching(document.records, "other"), []);
});
test("accepts every section and trims input", () => {
  const valid = checked({ ...blank(), records: [
    record("education", { organization: " Institute " }),
    record("certification", { organization: " Academy ", end: "2030-10" }),
    record("experience", { start: "2020-06", organization: "Example" }),
    record("skill"), record("goal"), project, achievement,
  ] });
  assert.equal(valid.records[0].organization, "Institute");
});
for (const [label, change] of Object.entries({
  "unknown format": { schemaVersion: 2 },
  "foreign file": { password: "example" },
  "repeated IDs": { records: [project, project] },
  "dangling project": { records: [achievement] },
  "wrong project type": { records: [{ ...project, kind: "education", organization: "Example" }, achievement] },
  "missing start": { records: [record("experience", { organization: "Test" })] },
  "invalid month": { records: [{ ...project, end: "2025-13" }] },
  "reversed dates": { records: [{ ...project, start: "2026-01", end: "2025-12" }] },
  "missing proficiency": { records: [record("skill", { level: "" })] },
  "unknown status": { records: [record("goal", { status: "Done" })] },
  "no result": { records: [record("achievement")] },
  "blank title": { records: [{ ...project, title: "  " }] },
  "oversized text": { records: [{ ...project, details: "x".repeat(2401) }] },
  "null character": { records: [{ ...project, details: "x\u0000y" }] },
  "invalid timestamp": { records: [{ ...project, updatedAt: "yesterday" }] },
  "excess records": { records: Array.from({ length: 501 }, () => record("project")) },
})) test("rejects " + label, () => assert.throws(() => checked({ ...document, ...change })));

for (const url of ["https://", "javascript:alert(1)", "file:///test", "//example.com", "https://a:b@example.com", "http://example.org", "https://exa mple.org", "https://x\\y"]) {
  test("rejects invalid evidence link " + url, () =>
    assert.throws(() => checked({ ...blank(), records: [{ ...project, evidenceUrl: url }] })));
}
test("rejects malformed or oversized backups", () => {
  assert.throws(() => parseBackup("{"));
  assert.throws(() => parseBackup(" ".repeat(maxBytes + 1)));
  assert.throws(() => checked({ ...blank(), records: Array.from({ length: 450 }, () => record("project", { details: "文".repeat(2400) })) }));
});
test("IndexedDB serializes concurrent edits, survives conflicts and keeps deletion revision", async () => {
  assert.deepEqual(await localStore.load(), { revision: 0, document: blank() });
  const result = await Promise.allSettled([localStore.save(0, document), localStore.save(0, blank())]);
  assert.equal(result.filter(r => r.status === "fulfilled").length, 1);
  assert.match(result.find(r => r.status === "rejected").reason.message, /newer version/);
  const loaded = await localStore.load();
  assert.equal(loaded.revision, 1);
  assert.deepEqual(loaded, result.find(r => r.status === "fulfilled").value);
  await assert.rejects(() => localStore.save(1, { ...blank(), records: [achievement] }));
  assert.deepEqual(await localStore.load(), loaded);
  await localStore.save(1, null);
  await assert.rejects(() => localStore.save(1, document), /newer version/);
  assert.deepEqual(await localStore.load(), { revision: 2, document: blank() });
});
