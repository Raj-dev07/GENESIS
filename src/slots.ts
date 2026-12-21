import { exportPages } from "./archive";
import { pageId } from "./blocks";
import type { Sim } from "./sim";
import { key } from "./world";
import { load, snapshot } from "./save";

type Manifest = {
  format: "segments";
  active: Blob;
  refs: string[];
  check: number;
};
type Stored = string | Manifest | undefined;
function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open("genesis", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("slots");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export async function hasSlot(slot: string) {
  const db = await open();
  return new Promise<boolean>((resolve, reject) => {
    const tx = db.transaction("slots"),
      store = tx.objectStore("slots");
    const a = store.count(slot),
      b = store.count(slot + "-backup");
    tx.oncomplete = () => {
      db.close();
      resolve(!!(a.result || b.result));
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}
// The worker takes this snapshot synchronously before queuing compression.
// Cold pages are immutable and do not need to become a long base64 string.
export function capture(s: Sim) {
  const pages =
    crypto.subtle && typeof CompressionStream !== "undefined"
      ? exportPages(s)
      : undefined;
  return { raw: JSON.stringify(snapshot(s, Date.now(), !!pages)), pages };
}
// After recovery keep the verified backup until a new primary commits.
// A failed transaction must leave both the flag and backup intact.
const recovered = new Set<string>();
export async function writeSlot(
  slot: string,
  { raw, pages }: ReturnType<typeof capture>,
) {
  const parts = new Map<string, Uint8Array>();
  const refs: string[] = [];
  let value: Stored = raw;
  if (pages && typeof CompressionStream !== "undefined") {
    for (const bytes of pages) {
      const id = await pageId(bytes);
      parts.set(id, bytes);
      refs.push(id);
    }
    const active = await new Response(
      new Blob([raw]).stream().pipeThrough(new CompressionStream("gzip")),
    ).blob();
    value = {
      format: "segments",
      active,
      refs,
      check: key(raw + JSON.stringify(refs)),
    };
  } else if (pages) throw Error("Save compression unavailable");
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("slots", "readwrite"),
      store = tx.objectStore("slots");
    // Compound page keys belong to a single slot and both its generations.
    const keys = store.getAllKeys(IDBKeyRange.bound([slot], [slot, []]));
    const preserve = recovered.has(slot);
    const prior = store.get(preserve ? slot + "-backup" : slot);
    prior.onsuccess = () => {
      const prev = prior.result as Stored;
      const retained = new Set(refs);
      if (typeof prev === "object" && Array.isArray(prev?.refs))
        for (const k of prev.refs) retained.add(k);
      const present = new Set<string>();
      for (const k of keys.result)
        if (Array.isArray(k) && typeof k[1] === "string") {
          if (!retained.has(k[1])) store.delete(k);
          else present.add(k[1]);
        }
      for (const [id, bytes] of parts)
        if (!present.has(id)) store.put(new Blob([bytes.slice()]), [slot, id]);
      if (prev && !preserve) store.put(prev, slot + "-backup");
      store.put(value, slot);
    };
    tx.oncomplete = () => {
      db.close();
      recovered.delete(slot);
      resolve();
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? Error("Save transaction aborted"));
    };
  });
  let size =
    typeof value === "string" ? new Blob([value]).size : value.active.size;
  for (const bytes of parts.values()) size += bytes.byteLength;
  return size;
}
export async function readSlot(slot: string, backup = false) {
  const db = await open();
  const [value, blocks] = await new Promise<[Stored, Blob[]]>(
    (resolve, reject) => {
      const tx = db.transaction("slots"),
        store = tx.objectStore("slots"),
        blocks: Blob[] = [];
      const r = store.get(backup ? slot + "-backup" : slot);
      r.onsuccess = () => {
        const data = r.result;
        if (!data || typeof data === "string") return;
        if (
          data.format !== "segments" ||
          !Array.isArray(data.refs) ||
          data.refs.length > 4096 ||
          !data.refs.every((k: unknown) => typeof k === "string")
        ) {
          tx.abort();
          return;
        }
        data.refs.forEach((ref: string, i: number) => {
          const get = store.get([slot, ref]);
          get.onsuccess = () => {
            blocks[i] = get.result;
          };
        });
      };
      tx.oncomplete = () => {
        db.close();
        resolve([r.result, blocks]);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error ?? Error("Invalid save manifest"));
      };
    },
  );
  if (!value) return;
  function verified(s: Sim, stamp: number) {
    if (backup) recovered.add(slot);
    else recovered.delete(slot);
    return { s, stamp };
  }
  if (typeof value === "string")
    return verified(load(value), JSON.parse(value).stamp);
  const raw = await new Response(
    value.active.stream().pipeThrough(new DecompressionStream("gzip")),
  ).text();
  if (key(raw + JSON.stringify(value.refs)) !== value.check)
    throw Error("Invalid save manifest");
  const pages: Uint8Array[] = [];
  for (const [i, b] of blocks.entries()) {
    if (!b || b.size > 4500000) throw Error("Missing saved biography page");
    const bytes = new Uint8Array(await b.arrayBuffer());
    if ((await pageId(bytes)) !== value.refs[i])
      throw Error("Damaged saved biography page");
    pages.push(bytes);
  }
  return verified(load(raw, 0, pages), JSON.parse(raw).stamp);
}
