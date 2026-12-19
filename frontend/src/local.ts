import { blank, checked, snapshotSchema } from "./model.ts";
import type { Snapshot, Workspace } from "./model.ts";

export const conflict = "A newer version is saved. Reload the workspace before making more changes.";
export interface Store {
  load(): Promise<Snapshot>;
  save(revision: number, document: Workspace | null): Promise<Snapshot>;
}

// Reads and conditional writes use a single transaction. Successful request
// callbacks can precede a quota-related abort, so only resolve on completion.
function transaction(change?: { revision: number; document: Workspace | null }): Promise<Snapshot> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("career-manager", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("workspaces");
    request.onerror = () => reject(new Error("Browser storage is unavailable. Allow site data and retry."));
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("workspaces", change ? "readwrite" : "readonly");
      db.close();
      const store = tx.objectStore("workspaces");
      const read = store.get("personal");
      let result: Snapshot;
      let error = "Storage failed. Check free space and site permissions, then retry.";
      tx.onabort = () => reject(new Error(error));
      tx.oncomplete = () => resolve(result);
      read.onsuccess = () => {
        try {
          result = read.result === undefined ? { revision: 0, document: blank() } : snapshotSchema.parse(read.result);
          if (!change) return;
          if (result.revision !== change.revision) {
            error = conflict;
            tx.abort();
            return;
          }
          result = { revision: result.revision + 1, document: change.document ?? blank() };
          store.put(result, "personal");
        } catch {
          error = "Cannot read this workspace. The saved version has been left intact.";
          tx.abort();
        }
      };
    };
  });
}
export const localStore: Store = {
  load: () => transaction(),
  save: async (revision, document) => transaction({ revision, document: document && checked(document) }),
};
