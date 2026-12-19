import { checked, newEntry, type Entry, type Kind } from "./model";

// Example records exist only in memory. Dates and identifiers are fixed for a
// consistent, clearly separate read-only example in both builds.
const time = "2026-03-01T10:00:00.000Z";
function entry(n: number, kind: Kind, title: string, extra: Partial<Entry>) {
  const id = "00000000-0000-4000-8000-" + n.toString().padStart(12, "0");
  return { ...newEntry(kind, id, time), title, ...extra };
}
const project = entry(1, "project", "Assembly line telemetry", {
  start: "2025-08", details: "Built a dashboard that groups equipment events by workstation and shift.",
  evidenceNote: "Release notes and dashboard screenshots in the project archive.",
});
export const example = checked({
  schemaVersion: 1,
  profile: {
    name: "Alex Morgan", headline: "Automation engineer", location: "Bristol, UK",
    summary: "I build monitoring tools for manufacturing teams and turn equipment data into maintenance plans.",
    updatedAt: time,
  },
  records: [
    entry(2, "achievement", "Shortened fault triage by 12 minutes", {
      projectId: project.id, start: "2025-11", details: "Compared 30 incidents before and after introducing shift-level alerts.",
      evidenceNote: "November reliability review, page 4.",
    }),
    entry(3, "experience", "Automation engineer", { organization: "Example Works", start: "2023-06", details: "Maintain line controls and coach technicians." }),
    entry(4, "education", "BEng Mechatronics", { organization: "Example Institute", start: "2019-09", end: "2023-05" }),
    entry(5, "skill", "Python", { level: "Advanced", details: "Parse machine events and automate reporting." }),
    entry(6, "skill", "PLC programming", { level: "Working", evidenceNote: "Commissioning record for Line 2." }),
    entry(7, "certification", "Industrial networks", { organization: "Example Academy", start: "2025-02" }),
    entry(8, "goal", "Lead automation engineer", { status: "In progress", end: "2027-06", details: "Lead a commissioning review and document the handover." }),
    project,
  ],
});
