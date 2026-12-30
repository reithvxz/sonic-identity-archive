import type { Dataset } from "./types";

// Optional: remembers the history in this browser only (IndexedDB), when the person ticks the box.
function open(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open("sonic-identity", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("history");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  try {
    const db = await open();
    return await new Promise<T>((ok, no) => {
      const r = fn(db.transaction("history", mode).objectStore("history"));
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
  } catch {
    return undefined; // private windows may refuse storage; the site works without it
  }
}

export const keepHistory = (d: Dataset) => run("readwrite", (s) => s.put(d, "me"));
export const keptHistory = () => run<Dataset | undefined>("readonly", (s) => s.get("me"));
export const forgetHistory = () => run("readwrite", (s) => s.delete("me"));
