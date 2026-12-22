import type { Sim } from "./sim";
import { hash, clamp } from "./world";
import { position } from "./space";
import { trace } from "./culture";

export const width = 32,
  base = 16 * width + 16;
export type Expedition = {
  p: number;
  sampled: number[];
  treaty?: boolean;
  last?: number;
};
type World = Sim["planets"][number];
// Cache a single 32² neighborhood, regardless of timeline and system count.
// No inspection writes to the simulation or consumes its random sequence.
function generate(p: World) {
  const terrain = new Uint8Array(width * width),
    heights = terrain.slice(),
    ore = terrain.slice();
  const seed = p.seed;
  for (let i = 0; i < terrain.length; i++) {
    const x = i % width,
      y = (i / width) | 0;
    const v =
      0.5 +
      0.18 * Math.sin(x * 0.32 + seed) +
      0.16 * Math.cos(y * 0.46 - x * 0.16 + seed) +
      0.11 * Math.sin(y * 0.76 + x * 0.54) +
      (hash(seed + i) - 0.5) * 0.13;
    const humid = p.air > 0.35 && p.temp > -50 && p.temp < 50;
    const floor = Math.abs(x - 16) + Math.abs(y - 16) <= 3;
    heights[i] = Math.round(clamp(v) * 255);
    terrain[i] =
      !floor && v > 0.83
        ? 5
        : !floor && humid && v < 0.27
          ? 0
          : p.temp < -35
            ? 4
            : p.temp > 38
              ? 3
              : humid
                ? 2
                : 1;
    if (terrain[i] && terrain[i] !== 5 && hash(seed + i * 31) > 0.92)
      ore[i] = 1;
  }
  // Starter ridge within walking distance of the landing site.
  ore[base] = 0;
  ore[base + 2] = 1;
  const port = base - 2 * width;
  ore[port] = 0;
  return { terrain, heights, ore, port };
}
let cache: { body: World; land: ReturnType<typeof generate> } | undefined;
function region(w: World) {
  if (!cache || cache.body !== w) cache = { body: w, land: generate(w) };
  return cache.land;
}
export function surface(s: Sim, id: number) {
  const w = s.planets[id],
    crew = s.citizens.find((a) => a.post === id && !a.frozen && a.health > 0);
  const land = region(w),
    exp = w.expedition,
    p = exp?.p ?? base;
  let nearest = -1;
  if (crew && w.ore > 0) {
    const depleted = new Set(exp?.sampled ?? []);
    nearest =
      search(
        land.terrain,
        p,
        (q) => q !== p && !!land.ore[q] && !depleted.has(q),
      )?.tile ?? -1;
  }
  return {
    nearest,
    id,
    world: w,
    crew: crew?.name,
    home: crew ? s.towns[crew.town].name : undefined,
    p,
    ...land,
  };
}
function search(
  terrain: Uint8Array,
  from: number,
  match: (q: number) => boolean,
) {
  const distances = new Int16Array(terrain.length).fill(-1);
  distances[from] = 0;
  const queue = new Set([from]);
  for (const p of queue) {
    if (match(p)) return { tile: p, distance: distances[p] };
    for (const q of [p - width, p + width, p - 1, p + 1]) {
      if (
        distances[q] !== -1 ||
        Math.abs((q % width) - (p % width)) > 1 ||
        !terrain[q] ||
        terrain[q] === 5
      )
        continue;
      distances[q] = distances[p] + 1;
      queue.add(q);
    }
  }
}
export function commandSurface(s: Sim, id: number, action: string) {
  const w = s.planets[id];
  if (!w || id === 4) return "No landable surface";
  const crew = s.citizens.find(
    (a) => a.post === id && !a.frozen && a.health > 0,
  );
  if (!crew) return "Requires a resident crew";
  const t = s.towns[crew.town],
    ship = t.agency;
  if (!t.city.grid || !t.counts[9] || ship.stage < 4)
    return "No powered mission control";
  const land = region(w),
    exp: Expedition = w.expedition ?? { p: base, sampled: [] };
  const travel = action.startsWith("walk ");
  const next = Number(action.slice(5));
  const distance = travel
    ? (search(land.terrain, exp.p, (q) => q === next)?.distance ?? -1)
    : 0;
  if (distance < 0) return "Impassable terrain";
  const fuel = 0.1 + distance * 0.01 * w.gravity;
  const food = 0.1 + distance * (0.02 + Math.abs(w.temp) * 0.0002);
  if (t.stock[8] < fuel || w.stores < food)
    return "Insufficient colony food or grid power";
  let result = "";
  if (travel) {
    if (!distance) return "Already there";
    exp.p = next;
    result = "Traversed " + distance + " tiles";
  } else if (action === "mine") {
    if (!land.ore[exp.p] || !w.ore || exp.sampled.includes(exp.p))
      return "Choose an untapped deposit";
    if (
      ship.returnAt ||
      ship.cool > s.tick ||
      t.stock[11] < 1 ||
      t.stock[7] < 2
    )
      return "Need a free launch window, vehicle and two fuel";
    t.stock[11]--;
    t.stock[7] -= 2;
    ship.target = id;
    ship.cargo = Math.min(w.ore, exp.treaty ? 6 : 4);
    w.ore -= ship.cargo;
    exp.sampled.push(exp.p);
    ship.cool = ship.returnAt = s.tick + position(w.seed, id, s.tick).travel;
    result = crew.name + " dispatched " + ship.cargo + " iron from " + w.name;
  } else if (action === "treaty") {
    const n = w.native;
    if (!n.people || !n.contact || exp.p !== land.port)
      return "Make contact and travel to the settlement";
    if (exp.treaty) return "Research pact already active";
    if (n.relations < 5 || w.stores < food + 3)
      return "Needs relations of 5 and three spare food";
    w.stores -= 3;
    exp.treaty = true;
    n.relations = clamp(n.relations + 10, -100, 100);
    result = t.name + " signed a research pact with " + n.name;
  } else if (action === "survey") {
    if (exp.last !== undefined && s.tick - exp.last < 100)
      return "Survey teams need ten days between studies";
    exp.last = s.tick;
    const gain = (1 + crew.education) * s.o.discovery * (exp.treaty ? 2 : 1);
    t.city.studies += gain;
    t.science += gain;
    if (exp.treaty && w.native.people)
      w.native.science = Math.min(1000, w.native.science + gain);
    result =
      crew.name + " surveyed " + w.name + " · " + gain.toFixed(1) + " research";
  } else return "Unavailable command";
  t.stock[8] -= fuel;
  w.stores -= food;
  w.expedition = exp;
  if (!travel) {
    s.remember(crew, result);
    s.event(result, t.p);
    trace(s, result, t.p);
    w.native.log.unshift("Year " + Math.floor(w.native.year) + " · " + result);
    w.native.log.length = Math.min(w.native.log.length, 12);
  }
  return result;
}
