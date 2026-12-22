import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import type { Citizen, Sim } from "./sim";

// Imported pages pass through the same citizen validators as active records.
const batch = 128;
function summary(a: Citizen) {
  return {
    id: a.id,
    name: a.name,
    parents: a.parents,
    rank: a.history.some((e) => e.includes("leader")) ? "Leader" : a.goal,
  };
}
type Page = {
  ids: Set<number>;
  bytes: Uint8Array;
  index: ReturnType<typeof summary>[];
};
const pages = new WeakMap<Sim, Page[]>();
const last = new WeakMap<Sim, Citizen>();
export function compactArchive(s: Sim) {
  if (s.archive.length <= 2048) return;
  const cold = pages.get(s) ?? [];
  pages.set(s, cold);
  while (s.archive.length > 2048) {
    const records = s.archive.slice(0, batch);
    const bytes = deflateSync(strToU8(JSON.stringify(records)), { level: 1 });
    cold.push({
      index: records.map(summary),
      ids: new Set(records.map((a) => a.id)),
      bytes,
    });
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
    let bytes: Uint8Array;
    if (page instanceof Uint8Array) bytes = page;
    else {
      if (typeof page !== "string" || page.length > 6000000)
        throw Error("Invalid biography page");
      const raw = atob(page);
      bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    }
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
    cold.push({
      index: list.map(summary),
      ids: new Set<number>(list.map((a) => a.id)),
      bytes,
    });
  }
  pages.set(s, cold);
}

export function register(s: Sim) {
  const rows = s.citizens.map(summary),
    living = rows.length;
  for (const page of pages.get(s) ?? []) rows.push(...page.index);
  for (const a of s.archive) rows.push(summary(a));
  return {
    total: rows.length,
    living,
    search(query: string, start: number, full = false) {
      const q = query.trim().toLowerCase(),
        hits = [];
      let i = start;
      for (; i < rows.length && hits.length < 60; i++) {
        const v = rows[i];
        if (
          q &&
          !v.name.toLowerCase().includes(q) &&
          !String(v.id).includes(q) &&
          !(
            full &&
            (String(v.rank).toLowerCase().includes(q) ||
              v.parents.join(", ").includes(q))
          )
        )
          continue;
        hits.push([v.id, v.name, i >= living, v.parents, v.rank]);
      }
      return { hits, next: i < rows.length ? i : -1 };
    },
  };
}
export function registry<T>(s: Sim, project: (a: Citizen) => T): T[] {
  const rows = s.citizens.map(project);
  for (const p of pages.get(s) ?? [])
    for (const a of unpack(p.bytes)) rows.push(project(a));
  for (const a of s.archive) rows.push(project(a));
  return rows;
}
