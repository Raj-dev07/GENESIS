import type { room } from "./human";
type House = ReturnType<typeof room>;
export const roomArea = 15,
  entrance = 12;
export function layout(r: House) {
  return {
    slots:
      r.slots ??
      r.items.map((_, i) => roomArea * Math.floor(i / 3) + 2 * (i % 3)),
    doors: r.doors ?? Array.from({ length: r.rooms - 1 }, () => 1),
  };
}
// A doorway connects the bottom edge of one room to the room below it.
// Reject layouts that strand a resident or make any appliance unreachable.
export function floorPath(r: House, from: number, to: number, beside = false) {
  const { slots, doors } = layout(r),
    size = r.rooms * roomArea;
  if (
    !Number.isInteger(from) ||
    from < 0 ||
    from >= size ||
    !Number.isInteger(to) ||
    to < 0 ||
    r.walls?.includes(from) ||
    r.walls?.includes(to) ||
    to >= size
  )
    return -1;
  const visited = new Set([from]);
  for (const p of visited) {
    if (!beside && p === to) return p;
    for (const q of [p - 5, p + 5, p - 1, p + 1]) {
      if (q < 0 || q >= size || Math.abs((q % 5) - (p % 5)) > 1) continue;
      const i = Math.floor(p / roomArea),
        j = Math.floor(q / roomArea);
      if (i !== j && doors[Math.min(i, j)] !== p % 5) continue;
      if (beside && q === to) return p;
      if (!slots.includes(q) && !r.walls?.includes(q)) visited.add(q);
    }
  }
  return -1;
}
export function navigable(r: House) {
  const { slots, doors } = layout(r);
  if (
    (r.walls !== undefined &&
      (!Array.isArray(r.walls) || r.walls.length > 60)) ||
    !Array.isArray(slots) ||
    slots.length !== r.items.length ||
    new Set(slots).size !== slots.length ||
    !Array.isArray(doors) ||
    doors.length !== r.rooms - 1 ||
    doors.some((c) => !Number.isInteger(c) || c < 0 || c >= 5) ||
    slots.includes(entrance)
  )
    return false;
  const occupied = [...slots, ...(r.walls ?? [])];
  if (
    occupied.some(
      (p) =>
        !Number.isInteger(p) ||
        p < 0 ||
        p >= roomArea * r.rooms ||
        p === entrance,
    ) ||
    new Set(occupied).size !== occupied.length
  )
    return false;
  for (let i = 0; i < doors.length; i++) {
    const p = i * roomArea + 10 + doors[i];
    if (occupied.includes(p) || occupied.includes(p + 5)) return false;
  }
  for (let i = 0; i < r.rooms * roomArea; i++)
    if (
      !r.walls?.includes(i) &&
      floorPath(r, entrance, i, slots.includes(i)) < 0
    )
      return false;
  return true;
}
export function place(r: House, index: number, avoid = -1) {
  const cells = [...layout(r).slots];
  for (let q = 0; q < r.rooms * roomArea; q++) {
    if (q === avoid) continue;
    cells[index] = q;
    if (navigable({ ...r, slots: cells })) {
      r.slots = cells;
      return true;
    }
  }
  return false;
}
