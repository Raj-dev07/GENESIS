import type { Journal } from "./replay";
import { snapshot, load } from "./save";
import { exportPages } from "./archive";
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
  pages?: { id: string; size: number }[];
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
  const open = indexedDB.open("genesis-checkpoints", 2);
  open.onupgradeneeded = () => {
    if (!open.result.objectStoreNames.contains("history"))
      open.result.createObjectStore("history", { keyPath: "id" });
    open.result.createObjectStore("pages");
  };
  return new Promise<IDBDatabase>((resolve, reject) => {
    open.onsuccess = () => {
      open.result.onversionchange = () => open.result.close();
      resolve(open.result);
    };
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
// Immutable compressed buffers live as long as their world. Reuse their
// digests on subsequent checkpoints and allocate blobs only on first write.
const identifiers = new WeakMap<Uint8Array, string>();
export async function checkpoint(
  s: Sim,
  id: string,
  journal?: Journal,
  after = Promise.resolve(),
) {
  const entry = summary(s),
    envelope = snapshot(s),
    captured = exportPages(s);
  // Capture at the journal boundary, then wait for earlier writes.
  await after;

  const checksum = envelope.checksum;
  const segments = new Map<string, Uint8Array>();
  let pages: Entry["pages"];
  if (captured && crypto.subtle) {
    const world = JSON.parse(envelope.payload);
    pages = [];
    // Content-addressed compressed pages. IndexedDB retains only one copy
    // of a page across the branches that still refer to it.
    for (const bytes of captured) {
      let key = identifiers.get(bytes);
      if (!key) {
        const digest = await crypto.subtle.digest("SHA-256", bytes.slice());
        key = Array.from(new Uint8Array(digest), (b) =>
          b.toString(16).padStart(2, "0"),
        ).join("");
        identifiers.set(bytes, key);
      }
      pages.push({ id: key, size: bytes.length });
      segments.set(key, bytes);
    }
    world.biographies = [];
    envelope.payload = JSON.stringify(world);
  }
  const stream = new Blob([JSON.stringify(envelope)])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const blob = await new Response(stream).blob();
  const db = await table();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(["history", "pages"], "readwrite"),
      store = tx.objectStore("history"),
      pool = tx.objectStore("pages");
    const keys = pool.getAllKeys();
    // Read and prune inside the same transaction so two tabs cannot
    // both base retention on a stale list of entries.
    const existing = store.getAll();
    existing.onsuccess = () => {
      const old: Entry[] = existing.result.reverse();
      const present = new Set(keys.result);
      const used = new Set<string>();
      const current = { ...entry, blob, id, journal, checksum, pages };
      let size = 0;
      for (const [i, e] of [
        current,
        ...old.filter((e) => e.id !== id),
      ].entries()) {
        const missing = e.pages?.filter((p) => !used.has(p.id)) ?? [];
        const cost =
          e.blob.size +
          JSON.stringify(e.journal ?? {}).length +
          missing.reduce((n, p) => n + p.size, 0);
        if (i > 0 && (i >= s.retention || size + cost > 64000000)) {
          store.delete(e.id);
          continue;
        }
        size += cost;
        for (const page of missing) used.add(page.id);
      }
      for (const [key, data] of segments)
        if (!present.has(key)) pool.put(new Blob([data.slice()]), key);
      for (const key of present) if (!used.has(String(key))) pool.delete(key);
      store.put(current);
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
  // Read the manifest and every referenced blob in a single transaction.
  const db = await table();
  const { entry, blocks } = await new Promise<{ entry: Entry; blocks: Blob[] }>(
    (resolve, reject) => {
      const tx = db.transaction(["history", "pages"]),
        get = tx.objectStore("history").get(id);
      const blocks: Blob[] = [];
      get.onsuccess = () => {
        const e: Entry = get.result;
        e?.pages?.forEach((page, i) => {
          const req = tx.objectStore("pages").get(page.id);
          req.onsuccess = () => {
            blocks[i] = req.result;
          };
        });
      };
      tx.oncomplete = () => {
        db.close();
        resolve({ entry: get.result, blocks });
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    },
  );
  if (!entry) throw Error("Checkpoint expired");
  let raw = await new Response(
    entry.blob.stream().pipeThrough(new DecompressionStream("gzip")),
  ).text();
  if (entry.pages) {
    const envelope = JSON.parse(raw),
      world = JSON.parse(envelope.payload);
    for (const block of blocks) {
      if (!block) throw Error("Missing checkpoint biography page");
      const bytes = new Uint8Array(await block.arrayBuffer());
      let text = "";
      for (let k = 0; k < bytes.length; k += 8192)
        text += String.fromCharCode(...bytes.subarray(k, k + 8192));
      world.biographies.push(btoa(text));
    }
    envelope.payload = JSON.stringify(world);
    raw = JSON.stringify(envelope);
  }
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
