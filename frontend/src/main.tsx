import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

type Status = { version: string; mode: string; modules: { name: string; state: string }[] };
function App() {
  const [status, setStatus] = useState<Status | null>(null);
  const [database, setDatabase] = useState("Checking");
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/v1/status", { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw Error("Status unavailable");
        setStatus(await response.json());
        const readiness = await fetch("/api/v1/readiness", { signal: controller.signal, cache: "no-store" });
        setDatabase(readiness.ok ? "Connected" : "Unavailable");
      } catch {
        if (!controller.signal.aborted) { setError("Unable to reach the authenticated service. Reload to retry."); setDatabase("Unknown"); }
      }
    }
    void load();
    return () => controller.abort();
  }, []);
  return <main>
    <aside><div className="brand">LKNZMZD<span>CAREER INTELLIGENCE</span></div><nav aria-label="Workspace"><strong>Overview</strong><small>Single-operator workspace</small></nav><footer>Foundation · {status?.version ?? "—"}</footer></aside>
    <section className="workspace"><header><p className="eyebrow">PERSONAL CAREER SYSTEM</p><h1>Career command center</h1><p className="muted">Build a stronger professional profile with evidence, not vanity metrics.</p></header>
    {error && <p role="alert">{error}</p>}
    <div className="metrics"><article><small>Application</small><h2>{status ? "Online" : "—"}</h2></article><article><small>Database</small><h2>{database}</h2></article><article><small>Release</small><h2>{status?.version ?? "—"}</h2></article></div>
    <h2>Capability roadmap</h2><p className="muted">These modules are planned, not operational yet.</p><div className="modules">{status?.modules.map(m => <article key={m.name}><h3>{m.name}</h3><span className="tag">{m.state}</span></article>)}</div>
    <div className="notice"><h3>Next: professional profile</h3><p>Private career records, skills, achievements and project evidence. No personal records are collected in this release.</p></div></section>
  </main>;
}
createRoot(document.getElementById("root")!).render(<App />);
