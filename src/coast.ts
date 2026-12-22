import type { Sim } from "./sim";
export function destroyBuildings(s: Sim, damaged: (p: number) => boolean) {
  const lost = new Set<number>();
  s.houses = s.houses.filter((h) => {
    if (!damaged(h.p)) return true;
    lost.add(h.p);
    delete s.homes[h.p];
    const town = s.towns[h.town];
    town.counts[h.type]--;
    const u = town.city.works;
    if (u) {
      u.stale = true;
      if (h.type === 11 && u.reservoir)
        u.reservoir *= town.counts[11] / (town.counts[11] + 1);
      if (!town.counts[7]) town.city.grid = u.power = false;
      if (!town.counts[11]) town.city.water = u.pump = false;
      if (!town.counts[18]) u.exchange = false;
    }
    town.sites = town.sites.filter((k) => k !== h.p);
    return false;
  });
  for (const a of s.citizens) {
    const l = s.lives[a.id];
    if (l) {
      if (lost.has(l.plot)) l.plot = -1;
      if (lost.has(l.inside)) l.inside = -1;
    }
    if (lost.has(a.account.property)) a.account.property = -1;
    if (lost.has(a.home)) {
      a.home = -1;
      s.remember(a, "Lost home");
    }
  }
}
export function evacuate(s: Sim, p: number) {
  for (let r = 4; r <= s.o.size; r *= 2) {
    const dest = s.find(p, r);
    if (s.land.tiles[dest] >= 5) return dest;
  }
  return p;
}
export function changeSea(s: Sim, sea: number) {
  for (let k = 0; k < s.land.tiles.length; k++) {
    const h = s.land.height[k];
    if (h < 75 + sea && s.land.tiles[k] >= 5 && s.land.tiles[k] !== 16)
      s.edit(k, 2);
    if (h >= 75 + sea && s.land.tiles[k] < 3) s.edit(k, 5);
  }
  destroyBuildings(s, (p) => s.land.tiles[p] < 5);
  for (const t of s.towns)
    if (s.land.tiles[t.p] < 5) {
      t.p = evacuate(s, t.p);
      s.scan(t);
      s.event(t.name + " lost its center to the sea.");
    }
  for (const a of s.citizens)
    if (a.post < 0 && s.land.tiles[a.p] < 5) {
      a.p = a.target = evacuate(s, a.p);
      a.scared = s.tick + 80;
      s.remember(a, "Displaced by the sea");
    }
  for (const sites of Object.values(s.districts))
    for (const group of sites)
      if (s.land.tiles[group.p] < 5) group.p = evacuate(s, group.p);
  s.event("Sea level changed to " + sea + ".");
  s.o.sea = sea;
}
