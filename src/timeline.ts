import type { Journal } from "./replay";
import { save, load } from "./save";
import type { Sim } from "./sim";
type Entry = {
  id: string;
  branch: string;
  world: string;
  tick: number;
  total: number;
  towns: string[];
  events: string[];
  blob: Blob;
  journal?: Journal;
  checksum?: number;
};
export function summary(s: Sim) {
  return {
    branch: s.branch,
    world: s.o.name,
    tick: s.tick,
    total: s.total(),
    towns: s.towns.map(
      (t) =>
        t.name + " · " + t.level + " · " + t.pop + " people · era " + t.era,
    ),
    events: s.events.slice(-5),
  };
}
async function table() {
  const open = indexedDB.open("genesis-checkpoints", 1);
  open.onupgradeneeded = () =>
    open.result.createObjectStore("history", { keyPath: "id" });
  return new Promise<IDBDatabase>((resolve, reject) => {
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}
export async function list() {
  const db = await table(),
    r = db.transaction("history").objectStore("history").getAll();
  return new Promise<Entry[]>((resolve, reject) => {
    r.onsuccess = () => {
      db.close();
      resolve(r.result.reverse());
    };
    r.onerror = () => {
      db.close();
      reject(r.error);
    };
  });
}
export async function checkpoint(
  s: Sim,
  id: string,
  journal?: Journal,
  after = Promise.resolve(),
) {
  const entry = summary(s),
    raw = save(s);
  // Capture at the journal boundary, then wait for earlier writes.
  await after;
  const checksum = JSON.parse(raw).checksum;
  const stream = new Blob([raw])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const blob = await new Response(stream).blob();
  const db = await table();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("history", "readwrite"),
      store = tx.objectStore("history");
    // Read and prune inside the same transaction so two tabs cannot
    // both base retention on a stale list of entries.
    const existing = store.getAll();
    existing.onsuccess = () => {
      const old: Entry[] = existing.result.reverse();
      store.put({ ...entry, blob, id, journal, checksum });
      let size = blob.size + JSON.stringify(journal ?? {}).length;
      old.forEach((e, i) => {
        size += e.blob.size + JSON.stringify(e.journal ?? {}).length;
        if (i >= s.retention - 1 || size > 64000000) store.delete(e.id);
      });
    };
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}
export async function rewind(id: string, fork = true) {
  const entry = (await list()).find((e) => e.id === id);
  if (!entry) throw Error("Checkpoint expired");
  const raw = await new Response(
    entry.blob.stream().pipeThrough(new DecompressionStream("gzip")),
  ).text();
  const s = load(raw);
  if (fork)
    s.branch = "Fork " + id.slice(-6) + " · " + crypto.randomUUID().slice(-4);
  return s;
}

export async function startReplay(id: string) {
  const to = (await list()).find((e) => e.id === id);
  if (!to?.journal) throw Error("No recorded interval");
  const s = await rewind(to.journal.base, false);
  s.control = { ...to.journal.control };
  return { s, commands: to.journal.commands, checksum: to.checksum, at: 0 };
}
