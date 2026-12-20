import type { Sim } from "./sim";
import { clamp, hash } from "./world";
import { dialect } from "./culture";
// No off-world actor arrays. Colonists stay in the parent registry.
export function biosphere(seed: number, air: number, temp: number) {
  const native = dialect(String(seed), 0);
  const viable = air > 0.25 && temp > -85 && temp < 55;
  return {
    name:
      native.name + "-" + ["ri", "nu", "ka"][Math.floor(3 * hash(seed + 4))],
    language: native.greeting,
    tradition: hash(seed + 23) > 0.5 ? "Sky readers" : "Tide keepers",
    people: viable ? Math.floor(6000 + 90000 * hash(seed + 5)) : 0,
    tolerance: temp,
    science: Math.floor(hash(seed + 6) * 200),
    year: 0,
    contact: 0,
    relations: 0,
    log: [] as string[],
  };
}
export function evolvePlanets(s: Sim, days: number) {
  for (const p of s.planets) {
    const n = p.native;
    if (!n.people) continue;
    const year = Math.floor(n.year);
    n.year += days / (80 + Math.abs(p.temp));
    const capacity = Math.max(
      1,
      Math.round(
        (100000 + p.ore * 10) * Math.min(1, p.air) * Math.min(1, 2 / p.gravity),
      ),
    );
    const fitness = clamp(1 - Math.abs(n.tolerance - p.temp) / 80);
    n.people = Math.max(
      0,
      Math.round(
        n.people *
          (1 +
            days *
              (fitness * 0.00045 * (1 - n.people / capacity) -
                0.00016 * (1 - fitness))),
      ),
    );
    const before = Math.floor(n.science / 100);
    n.science = Math.min(
      1000,
      n.science + days * 0.05 * Math.sqrt(n.people / 50000),
    );
    const news = (line: string) => {
      n.log.unshift("Year " + Math.floor(n.year) + " · " + line);
      if (n.log.length > 12) n.log.pop();
    };
    if (Math.floor(n.science / 100) > before)
      news("Reached research level " + Math.floor(n.science / 100));
    if (Math.floor(n.year) > year && year % 20 === 19)
      n.language =
        n.language.slice(0, 2) +
        dialect(String(p.seed + year), 1).water.slice(2);
    if (!n.people) {
      news("Population lost");
      continue;
    }
    if (!p.crew) continue;
    const town = s.towns.find((t) =>
      t.agency.workers.some(
        (id) => s.index.get(id)?.post === s.planets.indexOf(p),
      ),
    );
    if (!town) continue;
    if (!n.contact) {
      s.event(
        town.name + " made first contact with the " + n.name + " on " + p.name,
        town.p,
      );
      news("Visitors arrived from " + town.name);
    }
    n.contact += days;
    n.relations = clamp(
      n.relations + days * (p.stores > 1 ? 0.08 : -0.1),
      -100,
      100,
    );
    if (
      n.relations >= 5 &&
      town.city.grid &&
      town.stock[8] >= 0.1 &&
      town.counts[9]
    ) {
      const funded = Math.min(days, town.stock[8] / 0.1);
      town.stock[8] = Math.max(0, town.stock[8] - 0.1 * funded);
      const rate = Math.min(1, n.relations / 100) * funded;
      n.science = Math.min(1000, n.science + rate);
      town.science += (rate * n.science) / 100;
      if (n.contact - days < 65 && n.contact >= 65) {
        news("Exchanged findings with " + town.name);
        s.event(
          town.name + " and " + n.name + " shared research on " + p.name,
          town.p,
        );
      }
    }
  }
}
