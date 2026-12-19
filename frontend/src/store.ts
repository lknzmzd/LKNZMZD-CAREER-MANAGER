import { checked, snapshotSchema } from "./model";
import { conflict, localStore, type Store } from "./local";

export const serverMode = import.meta.env.MODE === "server";
async function request(options: RequestInit = {}) {
  const response = await fetch("/api/v1/workspace", {
    ...options, credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(12000),
  });
  if (response.status === 409) throw new Error(conflict);
  if (response.status === 422) throw new Error("The server rejected the workspace. Check the record fields.");
  if (!response.ok) throw new Error("Private server unavailable. Check your login and the database migration.");
  const data = snapshotSchema.safeParse(await response.json());
  if (!data.success) throw new Error("Unexpected workspace version. Update the server and reload.");
  return data.data;
}
export const store: Store = serverMode ? {
  load: () => request(),
  save: async (revision, document) => request({
    method: document === null ? "DELETE" : "PUT",
    headers: {
      "Content-Type": "application/json", "If-Match": '"' + revision + '"',
      "X-Career-Action": document === null ? "erase" : "save",
    },
    body: document === null ? undefined : JSON.stringify(checked(document)),
  }),
} : localStore;
