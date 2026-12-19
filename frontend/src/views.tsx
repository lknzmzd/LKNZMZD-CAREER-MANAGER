import {
  ArrowRight, ArrowUpRight, BadgeCheck, BookOpen, Check, ChevronRight, CircleCheck,
  Compass, Eye, Link2, MapPin, Pencil, Plus, Target, Trash2, UserRound, type LucideIcon,
} from "lucide-react";
import { categories, describe, type Page } from "./catalog";
import { byRecent, hasEvidence, type Entry, type Kind, type Workspace } from "./model";
import { serverMode } from "./store";

export type Controls = {
  data: Workspace; demo: boolean; visit: (page: Page) => void; editProfile: () => void;
  add: (kind?: Kind) => void; edit: (entry: Entry) => void; remove: (entry: Entry | "profile") => void;
  toggleExample: () => void;
};

export function Tile({ icon: Icon, tone }: { icon: LucideIcon; tone: string }) {
  return <span className={"tile " + tone}><Icon size={20} /></span>;
}

export function Overview({ ui }: { ui: Controls }) {
  const { data: { profile, records }, demo, visit, editProfile, add, toggleExample } = ui;
  const count = (kind: Kind) => records.filter(e => e.kind === kind).length;
  const evidenced = records.filter(r => r.kind === "achievement" && hasEvidence(r)).length;
  const steps: { label: string; done: boolean; open: () => void; icon: LucideIcon; color: string }[] = [
    { label: "Create your profile", done: !!profile, open: editProfile, icon: UserRound, color: "teal" },
    { label: "Add work experience", done: !!count("experience"), open: () => add("experience"), icon: categories.experience.icon, color: "blue" },
    { label: "List your skills", done: !!count("skill"), open: () => add("skill"), icon: categories.skill.icon, color: "purple" },
    { label: "Document an achievement", done: !!evidenced, open: () => count("achievement") ? visit("achievement") : add("achievement"), icon: categories.achievement.icon, color: "orange" },
    { label: "Set a career goal", done: !!count("goal"), open: () => add("goal"), icon: Target, color: "pink" },
  ];
  const complete = steps.filter(s => s.done).length;
  const nextGoal = records.filter(r => r.kind === "goal" && r.status !== "Completed").sort(byRecent)[0];
  const metrics: Kind[] = ["experience", "skill", "project", "achievement"];
  return <>
    <div className="page-title">
      <h1>Career overview</h1>
      {!demo && <button className="primary" onClick={() => add()}><Plus size={18} /> Add record</button>}
    </div>
    <section className="hero">
      <div className="hero-content">
        <div className="eyebrow"><Compass size={16} />{profile ? "Professional profile" : "Getting started"}</div>
        <h2>{profile ? profile.name : "Build your career profile"}</h2>
        <p>{profile ? [profile.headline, profile.location].filter(Boolean).join(" · ") || "Add a headline and location to introduce yourself." :
          "Keep your experience, skills and achievements together, with evidence for every milestone."}</p>
        <div className="hero-actions">
          <button className="light" onClick={() => profile ? visit("profile") : editProfile()}>
            {profile ? "View profile" : "Create profile"}<ArrowRight size={17} />
          </button>
          {!demo && !profile && <button className="ghost" onClick={toggleExample}><Eye size={17} /> View example</button>}
          {!demo && profile && <button className="ghost" onClick={editProfile}><Pencil size={16}/> Edit profile</button>}
        </div>
      </div>
    </section>
    <div className="dashboard">
      {complete < steps.length ? <section className="card setup">
        <div className="split"><h2>Profile checklist</h2><span className="badge">{complete} of {steps.length} complete</span></div>
        <progress value={complete} max={steps.length} aria-label="Profile checklist" />
        <div className="rows">
          {steps.map(({ label, done, open, icon, color }, index) =>
            <button key={label} onClick={done ? () => visit((["profile", "experience", "skill", "achievement", "goal"] as const)[index]) : open}
              className={"row" + (done ? " done" : "")}>
              <Tile icon={icon} tone={color} />
              <span>{label}{index === 3 && !done && !!count("achievement") && <small>Add a link or note to an achievement.</small>}</span>
              {done ? <CircleCheck size={19} /> : <ChevronRight size={18} />}
            </button>)}
        </div>
      </section> : <section className="card recent">
        <div className="split"><h2>Recent records</h2><BadgeCheck size={22} /></div>
        <div className="rows">{[...records].sort(byRecent).slice(0, 5).map(entry => {
          const spec = categories[entry.kind];
          return <button key={entry.id} className="row" onClick={() => demo ? visit(entry.kind) : ui.edit(entry)}>
            <Tile icon={spec.icon} tone={spec.color} /><span>{entry.title}<small>{spec.label}</small></span><ChevronRight size={17} />
          </button>;
        })}</div>
      </section>}
      <div className="dashboard-side">
        <section className="card snapshot">
          <h2>Career snapshot</h2>
          <div className="metrics">{metrics.map((kind, i) => {
            const spec = categories[kind];
            return <button key={kind} onClick={() => visit(kind)} className={"metric " + ["blue", "purple", "teal", "orange"][i]}>
              <spec.icon size={19} /><strong>{count(kind)}</strong>
              <span>{kind === "experience" ? "Roles" : spec.label}</span>
            </button>;
          })}</div>
        </section>
        <section className="card focus">
          <div className="focus-title"><Target size={19}/><h2>Current goal</h2></div>
          {nextGoal ? <>
            <h3>{nextGoal.title}</h3><p>{describe(nextGoal)}</p>
            <button className="inline" onClick={() => visit("goal")}>View goals <ArrowRight /></button>
          </> : <>
            <p>{count("goal") ? "All goals completed. What comes next?" : "What role do you want to work toward?"}</p>
            <button className="inline" onClick={() => add("goal")}><Plus /> Set a goal</button>
          </>}
        </section>
      </div>
    </div>
  </>;
}

export function ProfilePage({ ui }: { ui: Controls }) {
  const { data: { profile }, demo, editProfile, remove, toggleExample } = ui;
  return <>
    <div className="page-title"><h1>My profile</h1>
      {!demo && profile && <button className="primary" onClick={editProfile}><Pencil />Edit profile</button>}
    </div>
    <section className="card">
      {profile ? <>
        <div className="persona"><div className="avatar">{Array.from(profile.name)[0]}</div>
          <div><h2>{profile.name}</h2>{profile.headline && <p>{profile.headline}</p>}</div>
        </div>
        {profile.location && <p className="line"><MapPin size={16} /> {profile.location}</p>}
        {profile.summary && <p className="preserve">{profile.summary}</p>}
        {!demo && <button className="inline danger" onClick={() => remove("profile")}><Trash2 /> Remove profile details</button>}
      </> : <div className="empty">
        <Tile icon={UserRound} tone="teal" />
        <h2>Introduce yourself</h2><p>Start with your name and current role. You can add a summary later.</p>
        <button className="primary" onClick={editProfile}>Create profile <ArrowRight /></button>
        <button className="inline" onClick={toggleExample}>View example</button>
      </div>}
    </section>
  </>;
}

export function Records({ kind, ui }: { kind: Kind; ui: Controls }) {
  const { data: { records }, demo, add, edit, remove, visit } = ui;
  const spec = categories[kind];
  const entries = records.filter(r => r.kind === kind).sort(byRecent);
  return <>
    <div className="page-title"><h1>{spec.label}</h1>
      {!demo && <button className="primary" onClick={() => add(kind)}><Plus />Add {spec.single}</button>}
    </div>
    <p className="intro">{spec.description}</p>
    {kind === "achievement" && entries.length > 0 && <p className="evidence-count">
      <Link2 size={16}/> {entries.filter(hasEvidence).length} of {entries.length} with a link or note
    </p>}
    {entries.length === 0 && <section className="card empty">
      <Tile icon={spec.icon} tone={spec.color} />
      <h2>No {spec.label.toLowerCase()} yet</h2>
      <p>{kind === "achievement" ? "Include a result, how you measured it and a supporting source." :
        "Use Add " + spec.single + " to create your first entry."}</p>
    </section>}
    <div className="records">{entries.map(item => {
      const project = records.find(r => r.id === item.projectId);
      const linked = records.filter(r => r.projectId === item.id);
      return <article className="card record" key={item.id}>
        <div className="split">
          <div className="persona"><Tile icon={spec.icon} tone={spec.color} />
            <div><h2>{item.title}</h2>{describe(item) && <p>{describe(item)}</p>}</div>
          </div>
          {!demo && <div className="tools">
            <button className="icon-btn" aria-label={"Edit " + item.title} title="Edit" onClick={() => edit(item)}><Pencil /></button>
            <button className="icon-btn danger" aria-label={"Delete " + item.title} title="Delete" onClick={() => remove(item)}><Trash2 /></button>
          </div>}
        </div>
        {item.details && <p className="preserve">{item.details}</p>}
        {project && <button className="inline" onClick={() => visit("project")}><Link2 />{project.title}</button>}
        {linked.length > 0 && <button className="inline" onClick={() => visit("achievement")}>
          <Link2 /> {linked.length} linked {linked.length === 1 ? "achievement" : "achievements"}</button>}
        {hasEvidence(item) && <div className="evidence">
          <strong><Link2 size={16}/> Evidence</strong>
          {item.evidenceNote && <p>{item.evidenceNote}</p>}
          {item.evidenceUrl && <a className="inline" href={item.evidenceUrl} target="_blank" rel="noopener noreferrer">
            {new URL(item.evidenceUrl).hostname}<ArrowUpRight /></a>}
        </div>}
      </article>;
    })}</div>
  </>;
}

export function Guide({ ui }: { ui: Controls }) {
  return <>
    <div className="page-title"><h1>User guide</h1></div>
    <section className="card guide">
      <div className="focus-title"><BookOpen /><h2>From a role to a result</h2></div>
      <p>Start with a profile, then choose <b>Add record</b> on Overview. You can fill the sections in any order. The checklist counts five setup steps, never your ability.</p>
      <ol>
        <li><b>Experience and education.</b> Use the month you started a role. Leave its end blank while you still work there. Record degrees under Education and time-limited credentials under Certifications.</li>
        <li><b>Skills and projects.</b> Rate a skill from Learning to Expert and explain how you used it. Describe your own contribution to a project.</li>
        <li><b>Achievements.</b> Link a result to a project. For example, “Cut weekly reconciliation from 90 to 35 minutes” is stronger with the method, date and source. An evidence note or HTTPS link completes the checklist step. Links are opened only when you follow them. A reference does not independently verify a claim.</li>
        <li><b>Goals.</b> Add a target role and a specific next action. The last edited unfinished goal appears on Overview. Mark it Completed to move to the next.</li>
      </ol>
      <button className="inline" onClick={ui.toggleExample}><Eye />{ui.demo ? "Leave example" : "Explore a read-only example"}</button>
      <h2>Find and change records</h2>
      <p>Use Search or Ctrl/⌘ K. Select a match to edit it. Use the pencil or bin in each section to edit or delete. Unlink achievements before deleting a project.</p>
      <h2>Where your data lives</h2>
      <p>{serverMode ? "This installation uses a private PostgreSQL database shared by anyone with operator access." :
        "This site saves to this browser on this address. Switching devices, browsers or domains opens separate workspaces. Clearing site data or closing a private window can erase your records."}</p>
      <p>Export a JSON copy before changing addresses. Restore replaces the current workspace after confirmation. Protect the file like a CV. Avoid confidential details, private tokens and links that grant access.</p>
      {!ui.demo && <button className="inline" onClick={() => ui.visit("data")}><Check />Manage data</button>}
    </section>
  </>;
}
