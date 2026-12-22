import { biosphere } from "./galaxy";
import { hash, key } from "./world";
import type { Sim, Town } from "./sim";
export function planets(seed: string) {
  return ["Selene", "Cinder", "Nereid", "Orison"].map((name, i) => {
    const k = key(seed) + i * 31;
    const temp = Math.floor(hash(k + 1) * 150 - 95),
      air = i ? hash(k + 2) * 1.5 : 0;
    return {
      name,
      ...({} as { expedition?: import("./surface").Expedition }),
      native: biosphere(k, air, temp),
      seed: k,
      gravity: i ? 0.4 + hash(k) * 1.4 : 0.16,
      temp,
      air,
      terrain: ["Crater fields", "Basalt ridges", "Ice shelves", "Dust plains"][
        i
      ],
      ore: 1000 + Math.floor(hash(k + 3) * 8000),
      crew: 0,
      stores: 0,
    };
  });
}
export function agency() {
  return {
    stage: 0,
    cool: 0,
    target: 0,
    returnAt: 0,
    cargo: 0,
    workers: [] as number[],
  };
}
export const stages = [
  "Grounded",
  "Agency funded",
  "Launch complex",
  "Satellite network",
  "Orbital station",
  "Lunar outpost",
  "Interplanetary",
];
export function orbit(s: Sim, t: Town) {
  const a = t.agency,
    l = t.stock;
  if (a.returnAt && a.returnAt <= s.tick) {
    l[4] += a.cargo;
    s.event(
      t.name +
        " received " +
        a.cargo +
        " iron from " +
        s.planets[a.target].name,
    );
    a.returnAt = 0;
    a.cargo = 0;
  }
  if (
    t.fallen ||
    t.era < 8 ||
    !t.city.known[11] ||
    a.cool > s.tick ||
    !t.counts[9]
  )
    return;
  if (a.stage < 3) {
    if (t.science < 400 || l[9] < 2 || l[8] < 3 || l[10] < 1 || !t.counts[17])
      return;
    l[9] -= 2;
    l[8] -= 3;
    l[10]--;
    t.science -= 400;
    a.stage++;
    a.cool = s.tick + 100;
    if (a.stage === 3) t.space = true;
    s.event(t.name + " · " + stages[a.stage]);
    return;
  }
  if (a.stage === 3) {
    if (l[11] < 1 || l[8] < 5) return;
    l[11]--;
    l[8] -= 5;
    a.stage++;
    a.cool = s.tick + 200;
    s.event(t.name + " built an orbital station.");
    return;
  }
  if (a.returnAt) return;
  // An observatory requires a networked, staffed spacefaring settlement.
  if (
    a.stage >= 6 &&
    s.planets.length === 4 &&
    t.city.grid &&
    t.city.known[9] &&
    t.science >= 800 &&
    l[8] >= 8 &&
    l[10] >= 3 &&
    t.counts[6] &&
    s.citizens.some(
      (c) =>
        c.town === s.towns.indexOf(t) &&
        c.post < 0 &&
        !c.frozen &&
        c.job === 4 &&
        c.education > 0.6,
    )
  ) {
    t.science -= 800;
    l[8] -= 8;
    l[10] -= 3;
    const survey = planets(s.o.seed + "-Lumen");
    for (const [i, p] of survey.entries()) {
      p.name = ["Drift", "Aster", "Iris", "Ember"][i];
      if (!i) {
        p.terrain = "Asteroid belt";
        p.gravity = 0.06;
        p.ore *= 2;
      }
      s.planets.push(p);
    }
    s.event(t.name + " mapped the Lumen system and its asteroid belt", t.p);
  }
  const destinations = s.planets
    .map((p, i) => i)
    .filter((i) => i > 0 && s.planets[i].ore > 0);
  const lunar = a.stage === 4 && s.planets[0].ore > 0;
  if (!lunar && !destinations.length) return;
  const index = lunar
    ? 0
    : destinations[Math.floor(s.tick / 300) % destinations.length];
  const dest = s.planets[index];
  const fuel = Math.ceil(1 + dest.gravity * 2) + (index >= 4 ? 5 : 0);
  if (
    !dest.ore ||
    l[11] < 1 ||
    l[7] < fuel ||
    l[2] < (index === 4 ? 0 : 20) ||
    l[8] < 2
  )
    return;
  if (!dest.crew && index !== 4) {
    // A remote outpost is staffed from this town's working population.
    const staff = s.citizens.find(
      (v) =>
        v.town === s.towns.indexOf(t) &&
        v.job === 6 &&
        v.id !== s.control.id &&
        v.id !== t.leader &&
        v.age >= 18 &&
        v.age < 62 &&
        !v.frozen &&
        !s.towns.some((h) => h.agency.workers.includes(v.id)),
    );
    if (!staff) return;
    a.workers.push(staff.id);
    s.relocate(staff, staff.town, index);
    dest.crew++;
    s.remember(staff, "Assigned to " + dest.name);
    s.event(t.name + " founded a settlement on " + dest.name + ".");
  }
  l[11]--;
  l[7] -= fuel;
  l[8] -= 2;
  if (index !== 4) l[2] -= 20;
  if (index !== 4) dest.stores += 20;
  a.stage = index === 0 ? 5 : 6;
  a.cargo = Math.min(
    dest.ore,
    Math.max(1, Math.round(16 - dest.gravity * 4 - Math.abs(dest.temp) / 25)),
  );
  dest.ore -= a.cargo;
  a.target = index;
  a.returnAt = s.tick + position(dest.seed, index, s.tick).travel;
  a.cool = a.returnAt;
}

// Circular two-body approximation in units of the home world's orbital radius.
// The satellite moves with its parent, the other destinations orbit the star.
export function position(seed: number, index: number, tick: number) {
  const phase = (tick / 1200) * Math.PI * 2,
    rx = Math.cos(phase),
    ry = Math.sin(phase);
  const radius = [0.032, 0.64, 1.54, 2.26, 1.92, 0.64, 1.54, 2.26][index],
    period = index ? 120 * radius ** 1.5 : 28;
  const angle = 2 * Math.PI * (tick / (10 * period) + hash(seed));
  const x = (index ? 0 : rx) + Math.cos(angle) * radius,
    y = (index ? 0 : ry) + Math.sin(angle) * radius;
  const distance = Math.hypot(x - rx, y - ry) + (index >= 4 ? 12 : 0);
  return { x, y, period, distance, travel: Math.ceil(75 + 80 * distance) };
}
