import { useState } from "react";
import { Database, Download, FileUp, ShieldCheck, Trash2 } from "lucide-react";
import { maxBytes, parseBackup, recordCount, type Workspace } from "./model";
import { serverMode } from "./store";

export function Privacy({ data, restore, erase }: {
  data: Workspace; restore: (document: Workspace) => void; erase: () => void;
}) {
  const [problem, setProblem] = useState("");
  const [reading, setReading] = useState(false);
  const empty = !data.profile && data.records.length === 0;
  async function read(file: File) {
    setProblem("");
    setReading(true);
    try {
      if (file.size > maxBytes) throw new Error("Choose a JSON backup under 2 MB.");
      restore(parseBackup(await file.text()));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Cannot read this file.");
    } finally { setReading(false); }
  }
  function download() {
    const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "career-manager-" + new Date().toISOString().slice(0, 10) + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  return <>
    <div className="page-title"><h1>Data &amp; privacy</h1></div>
    <div className="records">
      <section className="card">
        <div className="focus-title"><ShieldCheck /><h2>{serverMode ? "Private server" : "This browser only"}</h2></div>
        <p>{serverMode ? "Records are stored in the operator’s PostgreSQL database. All sessions using that login share this workspace." :
          "Your records are saved in this browser’s IndexedDB for this site. No account or automatic sync. Anyone using this browser profile can see them. They are not encrypted by the app."}</p>
        <p>{serverMode ? "Use a trusted private connection and limit who has the password." :
          "Changing the site address, browser or device opens a separate workspace. Clearing site data or ending a private browsing session may erase your records."}</p>
        <div className="line"><Database size={16}/> {data.profile ? "1 profile" : "No profile"} · {recordCount(data.records.length)}</div>
      </section>
      <section className="card">
        <h2>Export or restore</h2>
        <p>Save a personal backup before switching devices or addresses. JSON exports contain plain text, including evidence links. Store them privately.</p>
        <button className="secondary" onClick={download} disabled={empty}><Download />Export JSON</button>
        <hr />
        <p>Restore a Career Manager export up to 2 MB. You’ll review the counts before it replaces your current workspace.</p>
        <label className="secondary upload"><FileUp /> {reading ? "Reading…" : "Choose backup"}
          <input type="file" accept=".json,application/json" disabled={reading} onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void read(file);
          }} />
        </label>
        {problem && <p role="alert">{problem}</p>}
      </section>
      <section className="card">
        <h2>Delete all data</h2>
        <p>This clears your profile and all career records from {serverMode ? "the active database" : "this site in this browser"}. It leaves exported files and backups intact.</p>
        <button className="secondary danger" onClick={erase} disabled={empty}><Trash2 />Delete all data</button>
      </section>
    </div>
  </>;
}
