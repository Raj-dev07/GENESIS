import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import type { Citizen, Sim } from "./sim";

// Imported pages pass through the same citizen validators as active records.
const batch = 128;
const pages = new WeakMap<
  Sim,
  Array<{ ids: Set<number>; bytes: Uint8Array }>
>();
const last = new WeakMap<Sim, Citizen>();
export function compactArchive(s: Sim) {
  if (s.archive.length <= 2048) return;
  const cold = pages.get(s) ?? [];
  pages.set(s, cold);
  while (s.archive.length > 2048) {
    const records = s.archive.slice(0, batch);
    const bytes = deflateSync(strToU8(JSON.stringify(records)), { level: 1 });
    cold.push({ ids: new Set(records.map((a) => a.id)), bytes });
    s.archive.splice(0, batch);
  }
}
export function archiveCount(s: Sim) {
  return s.archive.length + (pages.get(s)?.length ?? 0) * batch;
}
function unpack(bytes: Uint8Array): Citizen[] {
  return JSON.parse(strFromU8(inflateSync(bytes)));
}
export function allArchived(s: Sim) {
  const cold = pages.get(s);
  return cold
    ? cold.flatMap((p) => unpack(p.bytes)).concat(s.archive)
    : s.archive;
}
export function archived(s: Sim, id: number) {
  const cached = last.get(s);
  if (cached?.id === id) return cached;
  const hot = s.archive.find((a) => a.id === id);
  if (hot) return hot;
  const page = pages.get(s)?.find((p) => p.ids.has(id));
  if (!page) return;
  const record = unpack(page.bytes).find((a) => a.id === id);
  if (record) last.set(s, record);
  return record;
}
// The same immutable page is reused at every checkpoint. Import one page at
// a time with bounded output, validating IDs across cold and active people.
export function exportPages(s: Sim) {
  return pages.get(s)?.map((p) => p.bytes);
}
export function importPages(
  s: Sim,
  data: unknown,
  validate: (a: Citizen) => void,
) {
  if (!Array.isArray(data) || data.length > 4096)
    throw Error("Invalid biography archive");
  const out = new Uint8Array(4 * 1024 * 1024 + 1);
  const cold = [];
  let total = 0;
  for (const page of data) {
    if (typeof page !== "string" || page.length > 6000000)
      throw Error("Invalid biography page");
    const raw = atob(page),
      bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const decoded = inflateSync(bytes, { out });
    total += decoded.length;
    if (decoded.length >= out.length || total > 384 * 1024 * 1024)
      throw Error("Biography archive too large");
    const list = JSON.parse(strFromU8(decoded));
    if (!Array.isArray(list) || list.length !== batch)
      throw Error("Incomplete biography page");
    for (const a of list) {
      validate(a);
      if (!a.mind || !a.account) throw Error("Missing archived state");
    }
    cold.push({ ids: new Set<number>(list.map((a) => a.id)), bytes });
  }
  pages.set(s, cold);
}
export function registry<T>(s: Sim, project: (a: Citizen) => T): T[] {
  const rows = s.citizens.map(project);
  for (const p of pages.get(s) ?? [])
    for (const a of unpack(p.bytes)) rows.push(project(a));
  for (const a of s.archive) rows.push(project(a));
  return rows;
}
