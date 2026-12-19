import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link2, X } from "lucide-react";
import { serverMode } from "./store";
import { categories } from "./catalog";
import { entrySchema, levels, profileSchema, statuses, type Entry, type Profile } from "./model";

export function Modal({ title, children, close, busy = false }: {
  title: string; children: ReactNode; close: () => void; busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    node.querySelector<HTMLElement>("input:not([type=hidden]),textarea")?.focus({ preventScroll: true });
    return () => node.close();
  }, []);
  return <dialog ref={ref} aria-labelledby="modal-heading" onCancel={event => {
    event.preventDefault();
    if (!busy) close();
  }}>
    <div className="modal-head">
      <h2 id="modal-heading">{title}</h2>
      <button className="icon-btn" aria-label="Close" disabled={busy} onClick={close}><X /></button>
    </div>
    {children}
  </dialog>;
}

type FormProps<T> = {
  item: T; busy: boolean; cancel: () => void; save: (item: T) => void; error: string;
};
function Actions({ cancel, label, busy, error }: {
  cancel: () => void; label: string; busy: boolean; error: string;
}) {
  return <>
    {error && <p role="alert">{error}</p>}
    <div className="actions">
      <button type="button" className="secondary" disabled={busy} onClick={cancel}>Cancel</button>
      <button className="primary" type="submit" disabled={busy}>{busy ? "Saving…" : label}</button>
    </div>
  </>;
}

export function ProfileForm({ item, cancel, busy, save, error }: FormProps<Profile>) {
  const [problem, setProblem] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = profileSchema.safeParse({
      ...Object.fromEntries(new FormData(event.currentTarget)), updatedAt: new Date().toISOString(),
    });
    if (result.success) {
      setProblem("");
      save(result.data);
    } else setProblem("Check " + String(result.error.issues[0].path[0]) + ". " + result.error.issues[0].message);
  }
  return <form onSubmit={submit}>
    {!item.updatedAt && <p>{serverMode ? "Saved to the private operator database." : "Saved only in this browser on this site. Use a private browser profile on shared devices."} Only your name is required.</p>}
    <label>Name<input name="name" defaultValue={item.name} required maxLength={100} autoComplete="off" /></label>
    <label>Professional headline<input name="headline" defaultValue={item.headline} maxLength={150} placeholder="e.g. Automation engineer" /></label>
    <label>Location<input name="location" defaultValue={item.location} maxLength={100} placeholder="City, country" /></label>
    <label>Professional summary<textarea name="summary" defaultValue={item.summary} maxLength={1600} rows={4} /></label>
    <Actions cancel={cancel} label="Save profile" busy={busy} error={problem || error} />
  </form>;
}

export function EntryForm({ item, cancel, busy, save, error, projects }: FormProps<Entry> & { projects: Entry[] }) {
  const spec = categories[item.kind];
  const [problem, setProblem] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = entrySchema.safeParse({
      ...item, ...Object.fromEntries(new FormData(event.currentTarget)), updatedAt: new Date().toISOString(),
    });
    if (result.success) {
      setProblem("");
      save(result.data);
    } else {
      const first = result.error.issues[0];
      setProblem(first.message);
      const target = event.currentTarget.elements.namedItem(String(first.path[0]));
      if (target instanceof HTMLElement) target.focus();
    }
  }
  return <form onSubmit={submit}>
    <label>{spec.title}<input name="title" defaultValue={item.title} required maxLength={150} /></label>
    {spec.organization && <label>{spec.organization}
      <input name="organization" defaultValue={item.organization} required={item.kind !== "project"} maxLength={150} />
    </label>}
    {(spec.start || spec.end) && <div className="fields">
      {spec.start && <label>{spec.start}
        <input type="month" name="start" defaultValue={item.start} placeholder="YYYY-MM" required={item.kind === "experience"} />
      </label>}
      {spec.end && <label>{spec.end}
        <input type="month" name="end" defaultValue={item.end} placeholder="YYYY-MM" />
        {item.kind === "experience" && <small>Leave blank for a current role.</small>}
      </label>}
    </div>}
    {item.kind === "skill" && <label>Proficiency<select name="level" defaultValue={item.level}>
      {levels.map(value => <option key={value}>{value}</option>)}
    </select></label>}
    {item.kind === "goal" && <label>Status<select name="status" defaultValue={item.status}>
      {statuses.map(value => <option key={value}>{value}</option>)}
    </select></label>}
    {item.kind === "achievement" && <label>Linked project<select name="projectId" defaultValue={item.projectId}>
      <option value="">No project</option>
      {projects.map(entry => <option key={entry.id} value={entry.id}>{entry.title}</option>)}
    </select></label>}
    <label>{spec.details}<textarea name="details" defaultValue={item.details} required={item.kind === "achievement"} rows={3} maxLength={2400} /></label>
    <fieldset>
      <legend><Link2 size={16}/> Supporting evidence <small>Optional</small></legend>
      <label>Evidence link<input type="url" name="evidenceUrl" placeholder="https://…" defaultValue={item.evidenceUrl} maxLength={1024} /></label>
      <label>Evidence note<input name="evidenceNote" defaultValue={item.evidenceNote} maxLength={300} placeholder="Report, reference or file location" /></label>
    </fieldset>
    <Actions cancel={cancel} label={"Save " + spec.single} busy={busy} error={problem || error} />
  </form>;
}
