import { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ChevronRight, CircleCheck, CircleHelp, Database, Eye, HardDrive, Menu, Search, UserRound, X,
} from "lucide-react";
import "@fontsource-variable/inter/wght.css";
import { categories, pages, recordPages, type Page } from "./catalog";
import { example } from "./example";
import { EntryForm, Modal, ProfileForm } from "./forms";
import { kinds, matching, newEntry, recordCount, type Entry, type Snapshot, type Workspace } from "./model";
import { Privacy } from "./privacy";
import { serverMode, store } from "./store";
import { Guide, Overview, ProfilePage, Records, Tile, type Controls } from "./views";
import "./style.css";

type Panel =
  | { type: "profile" | "choose" | "search" | "erase" }
  | { type: "entry"; item: Entry; editing: boolean }
  | { type: "remove"; item: Entry | "profile" }
  | { type: "restore"; document: Workspace };

function currentPage(): Page {
  const name = location.hash.slice(1);
  return Object.hasOwn(pages, name) ? name as Page : "overview";
}

function App() {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(currentPage);
  const [demo, setDemo] = useState(false);
  const [menu, setMenu] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [confirm, setConfirm] = useState("");
  const navigation = useRef<HTMLDialogElement>(null);

  const show = useCallback((next: Panel | null) => {
    setQuery("");
    setError("");
    setConfirm("");
    setPanel(next);
    setMenu(false);
  }, []);
  function visit(next: Page) {
    show(null);
    location.hash = next;
    setPage(next);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    store.load().then(setSnapshot).catch(() => setLoadError(true));
    const hash = () => {
      setPage(currentPage());
      setMenu(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", hash);
    return () => window.removeEventListener("hashchange", hash);
  }, []);
  useEffect(() => {
    if (menu) navigation.current?.showModal();
    else navigation.current?.close();
  }, [menu]);
  useEffect(() => {
    document.title = pages[page].label + " · Career Manager";
    function key(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!panel && !busy) show({ type: "search" });
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [page, panel, busy, show]);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(timeout);
  }, [notice]);

  if (!snapshot) return <main className="loading">
    <img src="/assets/mark.svg" width="44" alt="" />
    {loadError ? <>
      <h1>Workspace unavailable</h1>
      <p>{serverMode ? "Check your operator login, database connection and migration." :
        "Allow site storage in your browser and retry. Existing records have been left intact."}</p>
      <button className="primary" onClick={() => location.reload()}>Retry</button>
    </> : <p>Opening workspace…</p>}
  </main>;

  const data = demo ? example : snapshot.document;
  const { profile, records } = data;
  const shownPage = demo && page === "data" ? "overview" : page;
  const save = async (document: Workspace | null, message: string, destination?: Page) => {
    if (busy || demo) return;
    setBusy(true);
    setError("");
    try {
      const result = await store.save(snapshot.revision, document);
      setSnapshot(result);
      if (destination) visit(destination);
      else show(null);
      setNotice(message);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not confirm changes. Reload and retry.");
    } finally { setBusy(false); }
  };
  const ui: Controls = {
    data, demo, visit,
    editProfile: () => show({ type: "profile" }),
    add: kind => show(kind ? { type: "entry", item: newEntry(kind), editing: false } : { type: "choose" }),
    edit: item => show({ type: "entry", item, editing: true }),
    remove: item => show({ type: "remove", item }),
    toggleExample: () => {
      setDemo(!demo);
      setNotice("");
      visit("overview");
    },
  };
  const nav = (list: Page[]) => list.map(name => {
    const { label, icon: Icon } = pages[name];
    return <a key={name} href={"#" + name} aria-current={shownPage === name ? "page" : undefined}
      onClick={() => setMenu(false)}><Icon size={18}/>{label}</a>;
  });
  const sidebar = <>
    <a className="brand" href="#overview" onClick={() => setMenu(false)}>
      <img src="/assets/mark.svg" alt="" width="38" height="38" />
      <div><small>LKNZMZD</small>Career Manager</div>
    </a>
    <nav aria-label="Workspace">
      <div className="nav-label">Workspace</div>
      {nav(["overview", "profile", "goal"])}
      <div className="nav-label">Career records</div>
      {nav(recordPages)}
    </nav>
    <nav className="bottom" aria-label="Settings">
      {nav(demo ? ["guide"] : ["data", "guide"])}
      <div className="version">LKNZMZD <span>v0.2.0</span></div>
    </nav>
  </>;
  const initials = profile?.name.split(/\s+/).slice(0, 2).map(p => Array.from(p)[0]).join("").toUpperCase();
  const close = () => show(null);
  const actions = (label: string, action: () => void, disabled = false) => <>
    {error && <p role="alert">{error}</p>}
    <div className="actions">
      <button className="secondary" disabled={busy} onClick={close}>Cancel</button>
      <button className="destructive" disabled={busy || disabled} onClick={action}>{busy ? "Saving…" : label}</button>
    </div>
  </>;

  function dialog() {
    if (!panel) return null;
    const props = { close, busy };
    const formProps = { cancel: close, busy, error };
    switch (panel.type) {
      case "choose":
        return <Modal title="Add record" {...props}>
          <div className="rows choices">{kinds.map(kind => {
            const spec = categories[kind];
            return <button key={kind} className="row" onClick={() => ui.add(kind)}>
              <Tile icon={spec.icon} tone={spec.color}/>{spec.label}<ChevronRight />
            </button>;
          })}</div>
        </Modal>;
      case "search": {
        const results = matching(records, query);
        return <Modal title="Search records" {...props}>
          <input type="search" aria-label="Search records" placeholder="Search title, organization, evidence…" value={query} onChange={e => setQuery(e.target.value)} />
          {!results.length && <p>{records.length ? "No records match this search." : "Your saved records will appear here."}</p>}
          <div className="rows choices">{results.map(entry => {
            const spec = categories[entry.kind];
            return <button className="row" key={entry.id} onClick={() => demo ? visit(entry.kind) : ui.edit(entry)}>
              <Tile icon={spec.icon} tone={spec.color} /><span>{entry.title}<small>{spec.label}</small></span><ChevronRight />
            </button>;
          })}</div>
        </Modal>;
      }
      case "profile":
        return <Modal title={profile ? "Edit profile" : "Create profile"} {...props}>
          <ProfileForm {...formProps} item={profile ?? { name: "", headline: "", location: "", summary: "", updatedAt: "" }}
            save={item => save({ ...data, profile: item }, "Profile saved")} />
        </Modal>;
      case "entry": {
        const { item, editing } = panel;
        return <Modal title={(editing ? "Edit " : "Add ") + categories[item.kind].single} {...props}>
          <EntryForm {...formProps} item={item} projects={records.filter(entry => entry.kind === "project")}
            save={updated => save({ ...data, records: editing ?
              records.map(old => old.id === updated.id ? updated : old) : [updated, ...records] },
            "Record saved", editing ? undefined : updated.kind)} />
        </Modal>;
      }
      case "remove": {
        const { item } = panel;
        if (item === "profile") return <Modal title="Remove profile details?" {...props}>
          <p>Remove your name, headline, location and summary? Your career records will stay.</p>
          {actions("Remove details", () => save({ ...data, profile: null }, "Profile details removed"))}
        </Modal>;
        const links = records.filter(record => record.projectId === item.id);
        return <Modal title={links.length ? "Project is in use" : "Delete record?"} {...props}>
          {links.length ? <>
            <p>Unlink these achievements before deleting this project.</p>
            <ul>{links.map(entry => <li key={entry.id}>{entry.title}</li>)}</ul>
            <button className="primary" onClick={() => visit("achievement")}>Open achievements</button>
          </> : <>
            <p>Delete “{item.title}”? This cannot be undone.</p>
            {actions("Delete record", () => save({ ...data, records: records.filter(r => r.id !== item.id) }, "Record deleted"))}
          </>}
        </Modal>;
      }
      case "restore": {
        const incoming = panel.document;
        return <Modal title="Replace workspace?" {...props}>
          <p>The backup contains {incoming.profile ? "a profile" : "no profile"} and {recordCount(incoming.records.length)}.</p>
          <p>Restoring replaces {profile ? "your profile and " : ""}{recordCount(records.length)} in this workspace. Export your current data first if you need to keep it.</p>
          {actions("Replace workspace", () => save(incoming, "Backup restored", "overview"))}
        </Modal>;
      }
      case "erase":
        return <Modal title="Delete all data?" {...props}>
          <p>This permanently removes the profile and {recordCount(records.length)} from this workspace.</p>
          <label>Type DELETE to confirm<input autoComplete="off" value={confirm} onChange={e => setConfirm(e.target.value)} /></label>
          {actions("Delete permanently", () => save(null, "Workspace cleared", "overview"), confirm !== "DELETE")}
        </Modal>;
    }
  }

  return <>
    <aside className="sidebar">{sidebar}</aside>
    <dialog className="drawer" ref={navigation} onCancel={() => setMenu(false)} aria-label="Navigation">
      <button className="icon-btn" onClick={() => setMenu(false)} aria-label="Close menu"><X /></button>
      {sidebar}
    </dialog>
    <div className="shell">
      <header className="topbar">
        <button className="icon-btn menu" aria-label="Open menu" onClick={() => setMenu(true)}><Menu /></button>
        <button className="search" onClick={() => show({ type: "search" })} aria-label="Search records">
          <Search size={18}/><span>Search records…</span><kbd>Ctrl K</kbd>
        </button>
        <div className="toolbar">
          <button className="storage" onClick={demo ? ui.toggleExample : () => visit("data")}>
            {demo ? <Eye /> : serverMode ? <Database/> : <HardDrive/>}
            {demo ? "Example" : serverMode ? "Private server" : "This browser"}
          </button>
          <button aria-label="Open guide" className="icon-btn help" onClick={() => visit("guide")}><CircleHelp /></button>
          <button aria-label="Open profile" className="avatar" onClick={() => visit("profile")}>{initials || <UserRound size={18}/>}</button>
        </div>
      </header>
      <main>
        {demo && <div className="demo"><span>Read-only example · Fictional records</span>
          <button className="inline" onClick={ui.toggleExample}>Exit example <X /></button></div>}
        {shownPage === "overview" ? <Overview ui={ui} /> :
          shownPage === "profile" ? <ProfilePage ui={ui} /> :
          shownPage === "guide" ? <Guide ui={ui} /> :
          shownPage === "data" ? <Privacy data={data} restore={document => show({ type: "restore", document })} erase={() => show({ type: "erase" })} /> :
          <Records ui={ui} kind={shownPage} />}
      </main>
    </div>
    {notice && <div className="toast" role="status"><CircleCheck size={18}/>{notice}</div>}
    <div key={panel?.type}>{dialog()}</div>
  </>;
}
createRoot(document.getElementById("root")!).render(<App />);
