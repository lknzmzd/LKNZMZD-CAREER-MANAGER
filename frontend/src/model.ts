import { z } from "zod";

export const kinds = ["experience", "education", "skill", "certification", "project", "achievement", "goal"] as const;
export type Kind = typeof kinds[number];
export const levels = ["Learning", "Working", "Advanced", "Expert"] as const;
export const statuses = ["Planned", "In progress", "Completed"] as const;
export const maxBytes = 2 * 1024 * 1024;

const text = (limit: number, required = false) => z.string().trim()
  .min(required ? 1 : 0, "Enter a value.")
  .max(limit, "Keep this field under " + (limit + 1) + " characters.")
  .refine(value => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff]/u.test(value), "Remove invalid characters.");
const month = z.string().regex(/^(?:[1-9]\d{3}-(?:0[1-9]|1[0-2]))?$/, "Use YYYY-MM.");
const timestamp = z.iso.datetime({ precision: 3 }).refine(value => !value.startsWith("0000-"), "Invalid year.");
const id = z.uuid().refine(value => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8]/i.test(value), "Unsupported record ID.");
const link = text(1024).refine(value => {
  if (!value) return true;
  if (!/^https:\/\/[^/\\\s]/i.test(value) || /[\s\\]/.test(value)) return false;
  try {
    const url = new URL(value);
    return !!url.hostname && !url.username && !url.password;
  } catch { return false; }
}, "Enter a full HTTPS link without sign-in details.");

export const profileSchema = z.strictObject({
  name: text(100, true), headline: text(150), location: text(100),
  summary: text(1600), updatedAt: timestamp,
});

export const entrySchema = z.strictObject({
  id, kind: z.enum(kinds), title: text(150, true),
  organization: text(150), start: month, end: month,
  level: z.union([z.enum(levels), z.literal("")]),
  status: z.union([z.enum(statuses), z.literal("")]),
  details: text(2400), evidenceUrl: link, evidenceNote: text(300),
  projectId: z.union([id, z.literal("")]),
  createdAt: timestamp, updatedAt: timestamp,
}).superRefine((entry, ctx) => {
  const issue = (name: keyof typeof entry, message: string) =>
    ctx.addIssue({ code: "custom", path: [name], message });
  if (["experience", "education", "certification"].includes(entry.kind) && !entry.organization)
    issue("organization", "Enter an organization.");
  if (entry.start && entry.end && entry.end < entry.start) issue("end", "The end must be on or after the start.");
  if ((entry.kind === "skill") !== !!entry.level) issue("level", "Choose a proficiency level for skills only.");
  if ((entry.kind === "goal") !== !!entry.status) issue("status", "Choose a status for goals only.");
  if (entry.kind !== "achievement" && entry.projectId) issue("projectId", "Only achievements link to projects.");
  if (entry.kind === "achievement" && !entry.details) issue("details", "Describe the result you achieved.");
  if (entry.kind === "experience" && !entry.start) issue("start", "Enter the starting month.");
  if ((entry.kind === "skill" || entry.kind === "goal") && entry.start) issue("start", "Unexpected start date.");
  if ((entry.kind === "skill" || entry.kind === "achievement") && entry.end) issue("end", "Unexpected end date.");
  if (["goal", "achievement", "skill"].includes(entry.kind) && entry.organization) issue("organization", "Unexpected organization.");
});

export const workspaceSchema = z.strictObject({
  schemaVersion: z.literal(1),
  profile: profileSchema.nullable(),
  records: z.array(entrySchema).max(500, "A workspace can contain up to 500 records."),
}).superRefine((workspace, ctx) => {
  const records = new Map(workspace.records.map(entry => [entry.id, entry]));
  if (records.size !== workspace.records.length)
    ctx.addIssue({ code: "custom", message: "Duplicate record IDs." });
  for (const entry of workspace.records) {
    if (entry.projectId && records.get(entry.projectId)?.kind !== "project")
      ctx.addIssue({ code: "custom", message: "An achievement refers to a missing project." });
  }
});
export const snapshotSchema = z.strictObject({
  revision: z.number().int().nonnegative(), document: workspaceSchema,
});
export type Profile = z.infer<typeof profileSchema>;
export type Entry = z.infer<typeof entrySchema>;
export type Workspace = z.infer<typeof workspaceSchema>;
export type Snapshot = z.infer<typeof snapshotSchema>;
export const blank = (): Workspace => ({ schemaVersion: 1, profile: null, records: [] });
export const newEntry = (kind: Kind, id = crypto.randomUUID() as string, now = new Date().toISOString()): Entry => ({
  id, kind, title: "", organization: "", start: "", end: "", details: "", evidenceUrl: "",
  evidenceNote: "", projectId: "", level: kind === "skill" ? "Learning" : "",
  status: kind === "goal" ? "Planned" : "", createdAt: now, updatedAt: now,
});
export function checked(input: unknown): Workspace {
  const result = workspaceSchema.safeParse(input);
  if (!result.success) throw new Error("Invalid career data. Check the backup format, dates, links and record count.");
  if (new TextEncoder().encode(JSON.stringify(result.data)).length > maxBytes)
    throw new Error("A workspace can hold up to 2 MB. Shorten some entries and try again.");
  return result.data;
}

export function parseBackup(raw: string): Workspace {
  if (new TextEncoder().encode(raw).length > maxBytes) throw new Error("This file exceeds 2 MB.");
  let data: unknown;
  try { data = JSON.parse(raw); } catch { throw new Error("Choose a valid Career Manager JSON export."); }
  return checked(data);
}

export const recordCount = (n: number) => n + (n === 1 ? " record" : " records");
export const hasEvidence = (entry: Entry) => !!(entry.evidenceNote || entry.evidenceUrl);
export const byRecent = (a: Entry, b: Entry) => b.updatedAt.localeCompare(a.updatedAt);
export const matching = (entries: Entry[], query: string) => {
  const words = query.toLowerCase().trim().split(/\s+/);
  return entries.filter(item => {
    const haystack = [item.title, item.kind, item.organization, item.details, item.level, item.status,
      item.evidenceNote, item.evidenceUrl].join(" ").toLowerCase();
    return words.every(word => haystack.includes(word));
  }).sort(byRecent);
};
