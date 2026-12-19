import {
  Award, BriefcaseBusiness, Database, FolderKanban, GraduationCap, LayoutDashboard,
  BookOpen, Shapes, Target, Trophy, UserRound, type LucideIcon,
} from "lucide-react";
import type { Entry, Kind } from "./model";

export type Page = Kind | "overview" | "profile" | "guide" | "data";
type Section = { label: string; icon: LucideIcon };
type Category = Section & {
  single: string; description: string; title: string; organization?: string;
  start?: string; end?: string; details: string; color: string;
};
export const categories: Record<Kind, Category> = {
  experience: {
    label: "Experience", single: "experience", icon: BriefcaseBusiness, color: "blue",
    description: "Track your roles, responsibilities and the results you delivered.",
    title: "Job title", organization: "Employer", start: "Start month", end: "End month",
    details: "Responsibilities and impact",
  },
  education: {
    label: "Education", single: "education", icon: GraduationCap, color: "purple",
    description: "Keep a timeline of degrees, coursework and training.",
    title: "Degree or qualification", organization: "Institution", start: "Start month",
    end: "End month", details: "Field of study and highlights",
  },
  skill: {
    label: "Skills", single: "skill", icon: Shapes, color: "teal",
    description: "Rate your proficiency and document where you applied each skill.",
    title: "Skill name", details: "How you use this skill",
  },
  certification: {
    label: "Certifications", single: "certification", icon: Award, color: "orange",
    description: "Save qualifications, issuing organizations and verification links.",
    title: "Certification name", organization: "Issuer", start: "Issued", end: "Expires",
    details: "Credential details",
  },
  project: {
    label: "Projects", single: "project", icon: FolderKanban, color: "blue",
    description: "Describe the work you built and connect it to your achievements.",
    title: "Project name", organization: "Organization", start: "Start month", end: "End month",
    details: "Your role and contribution",
  },
  achievement: {
    label: "Achievements", single: "achievement", icon: Trophy, color: "orange",
    description: "Capture concrete outcomes and the evidence behind them.",
    title: "Achievement title", start: "Achieved in", details: "Result and impact",
  },
  goal: {
    label: "Career goals", single: "goal", icon: Target, color: "purple",
    description: "Set a target position, a date and a concrete next step.",
    title: "Goal or target position", end: "Target month", details: "Next steps",
  },
};
export const pages: Record<Page, Section> = {
  ...categories,
  overview: { label: "Overview", icon: LayoutDashboard },
  profile: { label: "My profile", icon: UserRound },
  guide: { label: "User guide", icon: BookOpen },
  data: { label: "Data & privacy", icon: Database },
};
export const recordPages: Kind[] = ["experience", "education", "skill", "certification", "project", "achievement"];

export function describe(entry: Entry) {
  const format = (month: string) => month ? new Date(month + "-01T00:00:00Z")
    .toLocaleDateString("en", { month: "short", year: "numeric", timeZone: "UTC" }) : "";
  const period = [format(entry.start), format(entry.end) || (entry.kind === "experience" ? "Present" : "")]
    .filter(Boolean).join(" – ");
  const prefix = entry.kind === "goal" ? "Target " : entry.kind === "certification" && !entry.start ? "Expires " : "";
  return [entry.organization, entry.level, entry.status, period && prefix + period].filter(Boolean).join(" · ");
}
