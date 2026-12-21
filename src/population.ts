import type { Sim, Town } from "./sim";
import { cohorts } from "./cohorts";
import { destroyBuildings } from "./coast";

// A statistical household shares a location and exposure, not an NPC identity.
// Age bands and households are two partitions of the same population.
export type District = { p: number; count: number; health: number };

export function initializeDistricts(s: Sim, id: number) {
  const t = s.towns[id];
  const g = t.city.bands;
  if (!g || g.children + g.workers + g.elders !== t.extra) {
    t.city.bands = {
      ...cohorts(t.extra),
      born: g?.born ?? 0,
      died: g?.died ?? 0,
    };
  }
  if (!t.extra) return;
  const sites = new Set([t.p]);
  for (const h of s.houses)
    if (h.town === id && (h.type === 0 || h.type === 8)) sites.add(h.p);
  const districts = (s.districts[id] = [] as District[]);
  for (const p of sites) districts.push({ p, count: 1, health: 100 });
  resizeDistricts(s, id, sites.size, t.extra);
}

// Only demographics changes the number of people at surviving sites.
// Cumulative rounding keeps the sum exact, including for very small groups.
export function resizeDistricts(
  s: Sim,
  id: number,
  before: number,
  after: number,
) {
  if (before === after) return;
  let seen = 0,
    assigned = 0;
  for (const group of s.districts[id]) {
    seen += group.count;
    const end = Math.round((seen * after) / before);
    group.count = end - assigned;
    assigned = end;
  }
  s.districts[id] = s.districts[id].filter((g) => g.count > 0);
}

export function spawnGrouped(s: Sim, id: number, p: number) {
  const t = s.towns[id],
    sites = (s.districts[id] ??= []);
  const site = sites.find((g) => g.p === p && g.health === 100);
  if (site) site.count++;
  else sites.push({ p, count: 1, health: 100 });
  t.city.bands.workers++;
  t.extra++;
  t.pop++;
  t.fallen = false;
}

function loseResidents(t: Town, lost: number) {
  const g = t.city.bands,
    before = t.extra,
    left = before - lost;
  const children = Math.round((g.children * left) / before);
  const adults = Math.round(((g.children + g.workers) * left) / before);
  g.children = children;
  g.workers = adults - children;
  g.elders = left - adults;
  g.died += lost;
  if (!left) g.carry.fill(0);
  t.extra = left;
  t.pop -= lost;
}

// Compute exposure at the current position before evacuation or the next AI move.
export function expose(s: Sim, cause: string, damage: (p: number) => number) {
  let survivors = 0;
  for (const a of s.animals) {
    const hit = damage(a.p);
    if (hit) a.energy = hit >= 100 ? 0 : Math.max(0, a.energy - hit);
    if (a.energy > 0) s.animals[survivors++] = a;
  }
  s.animals.length = survivors;
  let individual = false,
    grouped = 0;
  for (const a of s.citizens) {
    if (a.post >= 0) continue;
    const hit = damage(a.p);
    if (!hit) continue;
    a.health = Math.max(a.immortal ? 1 : 0, a.health - hit);
    if (a.scared <= s.tick || cause !== "Fire")
      s.remember(a, "Caught in " + cause);
    a.scared = s.tick + 80;
    if (!a.health) individual = true;
  }
  for (const [id, t] of s.towns.entries()) {
    if (!t.extra) continue;
    let lost = 0;
    const sites = s.districts[id];
    for (const g of sites) {
      g.health = Math.max(0, g.health - damage(g.p));
      if (!g.health) lost += g.count;
    }
    if (lost) {
      s.districts[id] = sites.filter((g) => g.health > 0);
      loseResidents(t, lost);
      grouped += lost;
    }
  }
  if (!grouped && !individual) return;
  const before = s.deaths;
  s.deaths += grouped;
  if (individual) s.reap(cause);
  else s.checkTowns();
  s.disasterDeaths += s.deaths - before;
}

// Cache a membership index per fire generation. The serialized array remains
// compatible with older worlds and drives the existing particle renderer.
const indexes = new WeakMap<number[], Set<number>>();
export function flames(s: Sim) {
  let set = indexes.get(s.fires);
  if (!set || set.size !== s.fires.length) {
    set = new Set(s.fires);
    if (set.size !== s.fires.length) s.fires = [...set];
    indexes.set(s.fires, set);
  }
  return set;
}
export function replaceFlames(s: Sim, fire: Set<number>) {
  s.fires = [...fire];
  indexes.set(s.fires, fire);
}
export function burn(s: Sim, pulses: number) {
  if (!s.fires.length || !pulses || s.weather === "Rain") return;
  const fire = flames(s),
    n = s.o.size;
  if (s.houses.some((h) => fire.has(h.p)))
    destroyBuildings(s, (p) => fire.has(p));
  expose(s, "Fire", (p) => {
    if (fire.has(p)) return 15 * pulses;
    const x = p % n;
    for (let dy = -n; dy <= n; dy += n)
      if (
        fire.has(p + dy) ||
        (x > 0 && fire.has(p + dy - 1)) ||
        (x < n - 1 && fire.has(p + dy + 1))
      )
        return 4 * pulses;
    return 0;
  });
}
