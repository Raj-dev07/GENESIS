import type { Sim, Town, Citizen } from "./sim";
import { post } from "./ledger";
import { clamp } from "./world";

// Utilities follow road rights of way. Orient a shortest-path tree toward
// the town manifold, then reserve capacity on every segment of each branch.
export function network(s: Sim, t: Town) {
  const n = s.o.size,
    tiles = s.land.tiles,
    route = new Map<number, number>(),
    load = new Map<number, number>();
  if (tiles[t.p] >= 15) route.set(t.p, -1);
  const dirs = [-1, 1, n, -n];
  for (const p of route.keys()) {
    for (const d of dirs) {
      const q = p + d;
      if (route.size >= 1024) break;
      if (
        tiles[q] >= 15 &&
        !route.has(q) &&
        Math.abs((q % n) - (p % n)) <= 1 &&
        Math.abs((q % n) - (t.p % n)) <= 24 &&
        Math.abs(q - t.p) <= 24 * n
      )
        route.set(q, p);
    }
  }
  function tap(p: number) {
    if (route.has(p)) return p;
    for (const d of dirs)
      if (route.has(p + d) && Math.abs(((p + d) % n) - (p % n)) <= 1)
        return p + d;
    return -1;
  }
  function limit(p: number) {
    return s.land.routes[p] & 1 ? 24 : tiles[p] === 16 ? 6 : 12;
  }
  const connected = new Set<number>(),
    refused = new Set<number>(),
    priority = [7, 11, 12, 4, 18];
  const buildings = s.houses.filter((h) => s.towns[h.town] === t);
  let power = 0,
    pump = 0,
    sewer = 0,
    exchange = 0,
    clinics = 0;
  function attach(h: (typeof buildings)[number]) {
    const p = tap(h.p);
    if (p < 0) return;
    const weight = [5, 8, 10, 19].includes(h.type) ? 3 : 1;
    for (let q = p; q !== t.p; q = route.get(q)!)
      if ((load.get(q) ?? 0) + weight > limit(q)) {
        refused.add(h.p);
        return;
      }
    for (let q = p; q !== t.p; q = route.get(q)!)
      load.set(q, (load.get(q) ?? 0) + weight);
    connected.add(h.p);
    if (h.type === 7) power++;
    if (h.type === 11) pump++;
    if (h.type === 12) sewer++;
    if (h.type === 18) exchange++;
    if (h.type === 4) clinics++;
  }
  for (const kind of priority)
    for (const h of buildings) if (h.type === kind) attach(h);
  for (const h of buildings) if (!priority.includes(h.type)) attach(h);
  return {
    route,
    load,
    limit,
    tap,
    power,
    pump,
    sewer,
    exchange,
    clinics,
    connected,
    refused,
    count: s.houses.length,
  };
}
type Network = ReturnType<typeof network>;
const grids = new WeakMap<Town, Network>();
export function feeders(s: Sim, t: Town) {
  let net = grids.get(t);
  if (!net || net.count !== s.houses.length || t.city.works?.stale) {
    net = network(s, t);
    grids.set(t, net);
  }
  return net;
}
export function serveDistrict(s: Sim, t: Town, days: number) {
  const c = t.city,
    u = c.works!;
  if (!u.pump && !u.power && !u.exchange && !u.reservoir && !t.counts[12])
    return;
  const net = feeders(s, t),
    stock = t.stock;
  // Cisterns reserve water only from real surplus. Dispatch at most four
  // units per connected pump per day, regardless of batched simulation rate.
  const target = Math.max(12, t.pop),
    stored = u.reservoir ?? 0;
  if (u.condition >= 20 && net.pump) {
    const change = clamp(
      stock[3] - target,
      -Math.min(stored, net.pump * 4 * days),
      Math.max(0, Math.min(100 * net.pump - stored, net.pump * 4 * days)),
    );
    stock[3] -= change;
    u.reservoir = stored + change;
    if (stock[3] > 0.2) c.water = true;
  }
  const clean = c.grid && net.sewer && stock[8] >= 0.1 * days;
  if (clean) {
    const processed = Math.min(c.waste, 0.7 * net.sewer * days);
    stock[8] = Math.max(0, stock[8] - (processed * 0.1) / (0.7 * net.sewer));
    c.waste = Math.max(0, c.waste - processed);
    u.treated = (u.treated ?? 0) + processed;
  }
  // A clinic can dispatch one team per daily pass. No revived dead patients.
  if (
    !net.clinics ||
    !c.water ||
    !c.grid ||
    stock[3] < 1 ||
    stock[8] < 0.1 ||
    t.budget < 1
  )
    return;
  let patient, medic;
  const id = s.towns.indexOf(t);
  for (const a of s.citizens) {
    if (a.town !== id || a.post >= 0 || a.health <= 0 || a.frozen) continue;
    if (
      a.health < 45 &&
      (!patient || a.health < patient.health) &&
      net.tap(a.p) >= 0
    )
      patient = a;
    if (
      !medic &&
      a.id !== s.control.id &&
      a.age >= 18 &&
      a.age < 65 &&
      a.job === 4 &&
      a.energy >= 5 &&
      a.education >= 0.5 &&
      c.known[3] &&
      a.health >= 45
    )
      medic = a;
  }
  if (!medic || !patient) return;
  stock[3]--;
  stock[8] -= 0.1;
  t.budget--;
  medic.money++;
  medic.energy -= 5;
  post(t, s.tick, "Treasury", medic.id, 1, "Emergency care");
  patient.health = Math.min(100, patient.health + 12);
  u.rescues = (u.rescues ?? 0) + 1;
  s.remember(patient, "Received emergency care from " + medic.name);
  s.remember(medic, "Treated " + patient.name + " near a public road");
}

// Survey from an isolated building towards a live street. Repave only
// the first missing segment on the town side so a long project can stall.
export function reconnect(s: Sim, t: Town, people: Citizen[]) {
  if (t.stock[1] < 1 || t.budget < 1 || t.fallen || !t.city.known[2]) return;
  const net = feeders(s, t);
  if (!net.route.size) return;
  const tech = people.find(
    (a) =>
      s.towns[a.town] === t &&
      a.id !== s.control.id &&
      (a.job === 3 || a.job === 6) &&
      a.age >= 16 &&
      a.age < 65 &&
      a.post < 0 &&
      !a.frozen &&
      a.task !== "Sleep" &&
      a.energy >= 5 &&
      a.health > 0,
  );
  if (!tech) return;
  const n = s.o.size;
  let blocked: Set<number> | undefined;
  for (const kind of [7, 11, 4, 12, 18]) {
    if (!t.counts[kind]) continue;
    const site = s.houses.find(
      (h) => s.towns[h.town] === t && h.type === kind && net.tap(h.p) < 0,
    );
    if (!site) continue;
    blocked ??= new Set(s.houses.map((h) => h.p));
    const seen = new Set([site.p]);
    for (const p of seen) {
      if (p !== site.p && net.tap(p) >= 0) {
        s.edit(p, 15);
        t.stock[1]--;
        t.budget--;
        tech.money++;
        tech.energy -= 5;
        post(t, s.tick, "Treasury", tech.id, 1, "Access road");
        s.remember(tech, "Repaired a utility road in " + t.name);
        if (Math.abs(site.p - p) === 1 || Math.abs(site.p - p) === n)
          s.event(t.name + " restored a utility road", p);
        return p;
      }
      for (const q of [p - 1, p + 1, p - n, p + n]) {
        if (seen.size >= 320) break;
        if (
          Math.abs((q % n) - (p % n)) > 1 ||
          Math.abs((q % n) - (t.p % n)) > 24 ||
          Math.abs(q - t.p) > 24 * n ||
          blocked.has(q)
        )
          continue;
        const tile = s.land.tiles[q];
        if (tile === 5 || tile === 6 || tile === 10 || tile === 14) seen.add(q);
      }
    }
  }
}
