import type { Sim, Town, Citizen } from "./sim";
import { post } from "./ledger";
import { trace } from "./culture";
import { clamp } from "./world";

export function works() {
  return {
    condition: 100,
    power: false,
    pump: false,
    exchange: false,
    stale: true,
    access: 0,
    loss: 0,
    cut: 0,
    erosion: 0,
    harvest: 0,
    shortage: 0,
    materials: 0,
    repairs: 0,
    paid: 0,
    sold: 0,
    leases: 0,
    taxes: 0,
    components: 0,
  };
}
// Pipes and cables share the right of way. Bound a search to a district.
export function circuit(s: Sim, t: Town) {
  const n = s.o.size,
    road = s.land.tiles,
    found = new Set<number>();
  if (road[t.p] < 15) return found;
  found.add(t.p);
  for (const p of found) {
    if (found.size >= 1024) break;
    for (const k of [p - 1, p + 1, p + n, p - n])
      if (
        road[k] >= 15 &&
        Math.abs((k % n) - (p % n)) <= 1 &&
        Math.abs((k % n) - (t.p % n)) <= 24 &&
        Math.abs(k - t.p) <= 24 * n
      )
        found.add(k);
  }
  return found;
}
export function utilities(s: Sim, t: Town, people: Citizen[], days: number) {
  const u = (t.city.works ??= works());
  if (!t.counts[7] && !t.counts[11] && !t.counts[18]) {
    u.power = u.pump = u.exchange = false;
    return;
  }
  u.condition = clamp(
    u.condition - 0.015 * days * (1 + t.pollution / 50),
    0,
    100,
  );
  if (!u.stale && s.tick % 100 >= 10 * days && u.condition >= 68) return;
  u.stale = false;
  const reached = circuit(s, t),
    n = s.o.size;
  const on = (p: number) =>
    [p + n, p - n, p + 1, p - 1].some(
      (q) => reached.has(q) && Math.abs((p % n) - (q % n)) <= 1,
    );
  u.access = reached.size;
  u.power = u.pump = u.exchange = false;
  for (const h of s.houses) {
    if (s.towns[h.town] !== t || !on(h.p)) continue;
    if (h.type === 7) u.power = true;
    if (h.type === 11) u.pump = true;
    if (h.type === 18) u.exchange = true;
  }
  const before = u.condition + 0.015 * days * (1 + t.pollution / 50);
  if (u.condition < 68 && t.stock[1] >= 1 && t.budget >= 1) {
    const tech = people.find(
      (a) =>
        !a.frozen &&
        a.health > 0 &&
        a.age >= 16 &&
        (a.job === 3 || a.job === 6) &&
        a.task !== "Sleep",
    );
    if (tech) {
      t.stock[1]--;
      t.budget--;
      tech.money++;
      post(t, s.tick, "Treasury", tech.id, 1, "Utility repair");
      tech.skill = clamp(tech.skill + 0.01);
      u.condition = Math.min(100, u.condition + 25);
      u.repairs++;
      s.remember(tech, "Repaired the utility network");
    }
  }
  if (before >= 20 && u.condition < 20) {
    const cause = trace(
      s,
      t.name + " utility lines wore out without enough maintenance",
      t.p,
    );
    trace(s, "Utility service suspended until repaired", t.p, cause);
    s.event(t.name + " suspended utility service", t.p);
  }
}
export function erosion(s: Sim, t: Town, rain: number) {
  const w = t.city.works;
  if (!w || !w.loss || rain < 2) return;
  const soil = s.land.soil[t.farm];
  const delta = Math.min(soil, Math.ceil(w.loss * rain * 0.2));
  if (!delta) return;
  s.land.soil[t.farm] -= delta;
  w.loss = Math.max(0, w.loss - 1);
  w.erosion = trace(
    s,
    "Runoff over cleared ground removed " + delta + " soil at " + t.name,
    t.farm,
    w.cut,
  );
  w.harvest = 0;
}

// Water captured by farms and foragers must fit in local cisterns. Existing
// imports or legacy surpluses above capacity remain available for consumption.
export function collectWater(t: Town, amount: number) {
  const capacity = 128 + Math.max(0, t.pop) * 8 + t.counts[11] * 400;
  t.stock[3] += Math.min(
    Math.max(0, capacity - t.stock[3]),
    Math.max(0, amount),
  );
}

// Reserve actual cash for municipal contracts. Never draw from the treasury
// twice. If no worker can take the contract, its balance stays in the fund.
export function commission(t: Town, cost: number, tick = 0) {
  const amount = Math.min(t.budget, cost);
  t.budget -= amount;
  post(t, tick, "Treasury", "Contracts", amount, "Public contract");
  t.city.contracts = (t.city.contracts ?? 0) + amount;
}
export function payContract(t: Town, a: Citizen, request: number, tick = 0) {
  const amount = Math.min(t.city.contracts ?? 0, request);
  if (amount > 0) {
    t.city.contracts! -= amount;
    a.money += amount;
    post(t, tick, "Contracts", a.id, amount, "Contract pay");
    if (t.city.works) t.city.works.paid += amount;
  }
  return amount;
}

// Check the actual feeder when an appliance is used. A newly severed road
// can't keep serving a home until the next market update.
export function serviceAt(s: Sim, t: Town, p: number) {
  // Older saves have no surveyed network until the first utility pass.
  if (!t.city.works)
    return {
      power: t.city.grid && t.stock[8] >= 0.1,
      water: t.city.water && t.stock[3] >= 1,
      sewer: false,
    };
  const reached = circuit(s, t),
    n = s.o.size;
  const tap = (q: number) =>
    reached.has(q) ||
    [q - n, q + n, q - 1, q + 1].some(
      (k) => Math.abs((k % n) - (q % n)) <= 1 && reached.has(k),
    );
  let power = false,
    water = false,
    sewer = false;
  if (tap(p) && (t.city.works?.condition ?? 0) >= 20) {
    for (const h of s.houses)
      if (s.towns[h.town] === t && tap(h.p)) {
        if (h.type === 7) power = t.city.grid && t.stock[8] >= 0.1;
        if (h.type === 11) water = t.city.water && t.stock[3] >= 1;
        if (h.type === 12) sewer = true;
      }
  }
  return { power, water, sewer: power && sewer };
}
