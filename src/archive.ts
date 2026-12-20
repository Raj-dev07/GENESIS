import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import type { Citizen, Sim } from "./sim";

// Only internally generated pages are inflated. Imports always pass through the
// regular citizen validators before being paged. Keep the v4 wire format intact.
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
