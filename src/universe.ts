import { commission } from "./services";
import { Sim } from "./sim";
import { defaults } from "./world";
export type Virtual = { host: number; world: Sim; online: boolean };
export const hosts = new WeakSet<Sim>();
function staffed(s: Sim, i: number) {
  const t = s.towns[i];
  return (
    !!t &&
    !!t.counts[9] &&
    t.city.grid &&
    t.city.known[9] &&
    t.stock[8] >= 0.1 &&
    t.budget >= 0.05 &&
    s.citizens.some(
      (a) =>
        a.town === i &&
        a.post < 0 &&
        !a.frozen &&
        a.education >= 0.5 &&
        a.job === 4 &&
        a.age >= 16 &&
        a.age < 65,
    )
  );
}
export function supported(s: Sim) {
  const v = s.virtual;
  return (
    !!v &&
    staffed(s, v.host) &&
    v.world.archive.length < 1500 &&
    v.world.towns.length <= 12 &&
    v.world.animals.length < 1000
  );
}
// Charge once per host day in background, or per child day when entered.
export function compute(s: Sim, active = false) {
  if (s.depth >= 2 || (!active && hosts.has(s))) return;
  if (!s.virtual) {
    const i = s.towns.findIndex(
      (t, i) =>
        t.budget >= 15 &&
        t.stock[9] >=
          2 + (t.city.known[11] ? Math.max(0, 3 - t.agency.stage) * 2 : 0) &&
        t.stock[8] >= 1 &&
        staffed(s, i),
    );
    if (i < 0) return;
    const t = s.towns[i];
    commission(t, 10, s.tick);
    t.stock[9] -= 2;
    const world = new Sim({
      ...defaults,
      name: t.name + " · Virtual " + (s.depth + 1),
      seed: s.o.seed + "-" + i + "-lab-" + s.tick,
      population: 24,
      limit: 80,
    });
    world.depth = s.depth + 1;
    s.virtual = { host: i, world, online: true };
    s.event(t.name + " scientists booted " + world.o.name, t.p);
  }
  const v = s.virtual,
    t = s.towns[v.host],
    ok = supported(s);
  if (ok !== v.online)
    s.event(
      t.name +
        (ok ? " restored laboratory computing" : " suspended its simulation"),
      t.p,
    );
  v.online = ok;
  if (!ok) return;
  t.stock[8] -= 0.1;
  commission(t, 0.05, s.tick);
  if (!active) v.world.step(1);
}
export function hierarchy(s: Sim, ancestors: Sim[]) {
  const path = [...ancestors, s];
  let child = s.virtual?.world;
  while (child && path.length < 3) {
    path.push(child);
    child = child.virtual?.world;
  }
  return path.map((w) => ({
    name: w.o.name,
    active: w === s,
    pop: w.total(),
    depth: w.depth,
    tick: w.tick,
    host: w.virtual ? w.towns[w.virtual.host].name : "",
    online: supported(w),
  }));
}
