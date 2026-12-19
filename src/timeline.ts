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
    r.onerror = () => reject(r.error);
  });
}
export async function checkpoint(s: Sim) {
  const entry = summary(s),
    id = Date.now() + "-" + crypto.randomUUID();
  const stream = new Blob([save(s)])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const blob = await new Response(stream).blob();
  const old = await list(),
    db = await table();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("history", "readwrite"),
      store = tx.objectStore("history");
    store.put({ ...entry, blob, id });
    let size = blob.size;
    old.forEach((e, i) => {
      size += e.blob.size;
      if (i >= s.retention - 1 || size > 64000000) store.delete(e.id);
    });
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onabort = () => reject(tx.error);
  });
}
export async function rewind(id: string) {
  const entry = (await list()).find((e) => e.id === id);
  if (!entry) throw Error("Checkpoint expired");
  const raw = await new Response(
    entry.blob.stream().pipeThrough(new DecompressionStream("gzip")),
  ).text();
  const s = load(raw);
  s.branch = "Fork " + id.slice(-6) + " · " + crypto.randomUUID().slice(-4);
  return s;
}
