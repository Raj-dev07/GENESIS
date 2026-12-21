import { post } from "./ledger";
import { tectonics } from "./geology";
import { commission, erosion } from "./services";
import { trace as consequence } from "./culture";
import { replaceFlames } from "./population";
import { depart } from "./bridges";
import { changeSea } from "./coast";
import { cycle, cell } from "./climate";
import { hash } from "./world";
import { dispatch } from "./industry";
import { clamp } from "./world";
import { dist, type Sim, type Citizen, type Town } from "./sim";
export function govern(s: Sim, t: Town, people: Citizen[], days: number) {
  if (!people.length) return;
  const level = t.pop > 200 ? "City" : t.pop > 70 ? "Town" : "Village";
  if (level !== t.level) {
    t.level = level;
    s.event(t.name + " is now a " + level.toLowerCase() + ".");
  }
  t.approval = clamp(
    people.reduce((v, a) => v + a.happy, 0) / people.length -
      t.tax * 45 -
      (t.crisis ? 30 : 0),
    0,
    100,
  );
  const adults = people.filter((a) => a.age >= 18);
  let chief = s.index.get(t.leader);
  if (chief && chief.town !== s.towns.indexOf(t)) chief = undefined;
  const state = t.city;
  if (chief) {
    if (state.audit) state.audit *= 0.99 ** days;
    state.corruption = clamp(
      (chief.traits[2] - 0.5) * 0.55 +
        (t.rule === "Dictatorship" ? 0.15 : 0) -
        (state.audit ?? 0),
    );
    const diverted = Math.min(state.corruption * 0.06 * days, t.budget);
    chief.account.bank += diverted;
    t.budget -= diverted;
    post(t, s.tick, "Treasury", chief.id, diverted, "Diversion");
    t.approval = Math.max(0, t.approval - state.corruption * 30);
    if (t.approval < 30 && !state.protest) {
      state.protest = true;
      t.tax = Math.max(0.04, t.tax - 0.025);
      s.event(t.name + " · protests forced a tax cut.");
    }
    if (t.approval > 50) state.protest = false;
    if (s.tick % 600 >= 500) state.campaign = chief.traits[0] * 0.15;
  }
  const election = s.tick % 600 < days * 10;
  if (
    adults.length &&
    (!chief || (election && (t.rule === "Democracy" || t.approval < 35)))
  ) {
    if (chief && t.approval < 35) {
      s.event("Rebels displaced " + chief.name + " in " + t.name + ".");
      chief.rep = 0;
      chief.traits[0] *= 0.5;
    }
    const votes = adults.filter(
      (a) =>
        a.money < 7 ||
        (state.campaign > a.traits[4] && chief ? chief.belief : a.belief) ===
          "Commons",
    ).length;
    state.campaign = 0;
    if (t.rule === "Democracy" && election)
      s.event(
        t.name +
          " election · Commons " +
          votes +
          ", Enterprise " +
          (adults.length - votes),
      );
    const policy = votes >= adults.length / 2 ? "Commons" : "Enterprise";
    const score = (a: Citizen) =>
      a.traits[0] * 20 +
      Math.sqrt(a.rep) +
      a.education * 5 +
      (a.belief === policy ? 10 : 0) +
      a.traits[1] * 6;
    const winner = adults.reduce((a, b) => (score(a) > score(b) ? a : b));
    t.rule =
      t.era < 1
        ? "Tribal council"
        : winner.traits[7] > 0.86
          ? "Dictatorship"
          : t.era < 4
            ? "Monarchy"
            : "Democracy";
    t.leader = winner.id;
    t.policy = t.rule === "Democracy" ? policy : winner.belief;
    t.tax = clamp(
      0.08 + winner.traits[2] * 0.1 + (t.policy === "Commons" ? 0.08 : 0),
      0.05,
      0.35,
    );
    if (chief !== winner) {
      s.event(winner.name + " took office in " + t.name + " (" + t.rule + ").");
      s.remember(winner, "Became leader of " + t.name);
    }
    chief = winner;
  }
  if (!chief) return;
  const neighbors = s.towns.filter(
    (b, i) =>
      b !== t &&
      !b.fallen &&
      (!t.band || t.band.contacts.includes(i)) &&
      (!b.band || !!b.band.mint),
  );
  const other = neighbors[Math.floor(s.tick / 600) % neighbors.length];
  if (!other) return;
  t.relations = state.partners[other.name] ?? "Neutral";
  if (election && chief.id < other.leader) {
    let rel =
      (t.crisis || dist(t.p, other.p, s.o.size) < 14) && chief.traits[7] > 0.6
        ? "Conflict"
        : t.relations === "Conflict"
          ? "Peace"
          : chief.traits[1] > 0.4
            ? "Alliance"
            : "Neutral";
    if (rel !== t.relations) {
      s.event(t.name + " and " + other.name + " · " + rel);
      t.relations = other.relations = rel;
      state.partners[other.name] = other.city.partners[t.name] = rel;
    }
  }
  if (t.relations === "Conflict") {
    commission(t, days, s.tick);
    if (s.rand() < 0.2) people[0].health = Math.max(0, people[0].health - 5);
  } else if (t.counts[2])
    for (let i = 0; i < t.stock.length; i++) {
      const price = other.prices[i];
      const qty = Math.min(
        days * (t.relations === "Alliance" ? 4 : 2),
        other.stock[i] / 5,
        t.budget / price,
      );
      if (qty > 0 && price < t.prices[i] * 0.6) {
        dispatch(s, other, t, i, qty);
      }
    }
  if (
    (t.crisis || t.pollution > 60 || cell(s, t.p).temp > 50) &&
    other.prices[2] < t.prices[2] &&
    people.length > 3
  ) {
    const a = adults.find(
      (a) =>
        !a.frozen &&
        !s.journeys[a.id] &&
        a.id !== s.control.id &&
        a.traits[4] < 0.5 &&
        a !== chief &&
        a.happy < 65,
    );
    if (a && depart(s, a, s.towns.indexOf(other))) {
      if (t.crisis && t.city.works?.shortage)
        consequence(
          s,
          a.name + " departed for cheaper food in " + other.name,
          a.p,
          t.city.works.shortage,
        );
      s.event(
        a.name + " set out from " + t.name + " for " + other.name + ".",
        a.p,
      );
    }
  }
}
export function environment(s: Sim, days: number) {
  const L = s.land,
    n = s.o.size,
    r = s.rand;
  if (s.tick >= s.until) {
    s.weather =
      r() < 0.25 * s.o.weather
        ? s.tick % 1200 > 900 || s.o.climate < -10
          ? "Snow"
          : r() < 0.16 * s.o.storms
            ? "Thunderstorm"
            : r() < 0.12 * s.o.storms
              ? "Drought"
              : "Rain"
        : "Clear";
    s.until = s.tick + 100 + Math.floor(r() * 140);
  }
  if (s.tick % 60 < days * 10) cycle(s);
  if (s.tick % 1200 < days * 10) tectonics(s);
  // One height unit of sea rise per two degrees of accumulated warming.
  if (
    s.tick % 1200 < days * 10 &&
    s.warming >= 2 * (s.seaRise + 1) &&
    s.o.sea < 70
  ) {
    s.seaRise++;
    changeSea(s, s.o.sea + 1);
  }
  for (const z of s.zones)
    if (z.name === "Winter" || z.name === "Oasis") {
      for (let y = -z.r; y <= z.r; y++)
        for (let x = -z.r; x <= z.r; x++) {
          const k = z.p + x + y * n;
          if (k < 0 || k >= L.tiles.length || dist(k, z.p, n) > z.r) continue;
          const c = cell(s, k);
          if (z.name === "Winter") {
            c.temp = -12;
            c.snow = 100;
            L.soil[k] = Math.min(70, L.soil[k]);
          } else {
            c.water = 100;
            L.soil[k] = 255;
          }
        }
    }
  for (let t of s.towns) {
    t.pollution = clamp(
      t.pollution + (0.009 * t.counts[5] + 0.006 * t.counts[7] - 0.022) * days,
      0,
      100,
    );
    s.warming = clamp(s.warming + t.pollution * 0.000005 * days, 0, 25);
    let p = t.farm;
    erosion(s, t, cell(s, p).rain);
    L.soil[p] = clamp(
      L.soil[p] +
        Math.round(
          (s.weather === "Drought"
            ? -3
            : s.weather === "Rain"
              ? 6
              : s.o.regen * (2 + Math.min(2, t.counts[1] * 0.35)) -
                t.pollution * 0.018) * days,
        ),
      0,
      255,
    );
    for (let j = 0; j < 5 * s.o.regen * days; j++) {
      const k = s.find(t.p, 15);
      if (L.tiles[k] === 6 && !t.sites.includes(k) && r() < 0.04 * s.o.growth)
        s.edit(k, 7);
      if (!L.ore[k] && L.tiles[k] === 11 && r() < 0.07) {
        L.ore[k] = 1 + ((r() * 5) | 0);
        s.dirty.add(k);
      }
    }
  }
  for (let a of s.animals.slice()) {
    const p = a.p;
    if (a.k === 1) {
      const prey = s.animals.find(
        (b) => b.k === 0 && b.energy > 0 && dist(p, b.p, n) < 4,
      );
      if (prey) {
        prey.energy = 0;
        a.energy += 30;
        a.p = prey.p;
      }
    }
    if (a.energy <= 0) continue;
    a.p = s.find(a.p, a.k === 2 ? 8 : 2, (k) =>
      a.k === 3 ? L.tiles[k] < 5 : a.k === 2 || L.tiles[k] >= 5,
    );
    if (a.k === 0 && L.soil[a.p] > 90) {
      L.soil[a.p]--;
      a.energy += 3;
    }
    if (a.k >= 2) a.energy += 1.12;
    a.adapt ??= 5 + hash(p) * 25;
    if (a.k === 3) {
      const drift = cell(s, a.p).current ?? 0;
      const q = a.p + Math.sign(drift);
      if (
        Math.abs(drift) > hash(s.tick + a.p) &&
        L.tiles[q] < 5 &&
        dist(q, a.p, n) === 1
      )
        a.p = q;
    }
    const mismatch = Math.abs(cell(s, a.p).temp - a.adapt);
    if (mismatch > 20) {
      const next = s.find(
        a.p,
        6,
        (k) =>
          (a.k === 3 ? L.tiles[k] < 5 : L.tiles[k] >= 5) &&
          Math.abs(cell(s, k).temp - a.adapt!) < mismatch,
      );
      a.p = next;
    }
    a.energy -= 1 + Math.max(0, mismatch - 16) * 0.015;
    if (
      s.o.breeding > 0 &&
      a.energy > 50 + 40 / s.o.breeding &&
      s.animals.length < Math.min(700, n * 3)
    ) {
      a.energy = 50;
      const child = {
        ...a,
        adapt: clamp(a.adapt + (hash(p + s.tick) - 0.5) * 4, -55, 75),
        generation: (a.generation ?? 0) + 1,
        ancestor: a.ancestor ?? a.p,
        niche: a.niche ?? a.adapt,
      };
      if (
        child.generation - (a.split ?? 0) >= 8 &&
        dist(child.ancestor, a.p, n) > n / 5 &&
        Math.abs(child.adapt - child.niche) > 5 &&
        Math.abs(child.adapt - cell(s, a.p).temp) < mismatch &&
        s.lineages.length < 64
      ) {
        const parent =
          a.species ?? ["Grazer", "Hunter", "Bird", "Fish"][a.k] ?? "Wildlife";
        child.species =
          ["Vale", "Glen", "Reef", "Ridge"][a.k % 4] +
          " " +
          (s.lineages.length + 1);
        child.split = child.generation;
        child.ancestor = a.p;
        child.niche = child.adapt;
        s.lineages.push({ name: child.species, parent, p: a.p, tick: s.tick });
        s.event(
          child.species + " diverged from " + parent + " in isolation",
          a.p,
        );
      }
      s.animals.push(child);
    }
  }
  s.animals = s.animals.filter((a) => a.energy > 0);
  if (!s.fires.length) return;
  const fire = new Set<number>();
  for (let p of s.fires) {
    if (s.weather === "Rain") break;
    if (r() < 0.55) fire.add(p);
    else s.edit(p, 14);
    for (let k of [p + 1, p - 1, p + n, p - n])
      if (
        Math.abs((k % n) - (p % n)) <= 1 &&
        L.tiles[k] === 7 &&
        r() < 0.32 * s.o.wind &&
        fire.size < 300
      )
        fire.add(k);
  }
  replaceFlames(s, fire);
}

// A regional assembly exists while three or more governments can each reach
// at least two allies. Aid uses the existing, funded freight system.
export function assembly(s: Sim) {
  for (const t of s.towns) {
    const allies =
      t.fallen || !t.leader
        ? []
        : s.towns.filter(
            (o, i) =>
              o !== t &&
              o.leader &&
              !o.fallen &&
              (!t.band || t.band.contacts.includes(i)) &&
              t.city.partners[o.name] === "Alliance" &&
              o.city.partners[t.name] === "Alliance" &&
              s.nav.corridor(t.p, o.p).length,
          );
    if (!!t.city.assembly !== allies.length >= 2) {
      t.city.assembly = allies.length >= 2;
      s.event(
        t.name +
          (t.city.assembly
            ? " joined the regional assembly"
            : " left the regional assembly"),
        t.p,
      );
    }
    if (!t.city.assembly) continue;
    for (const other of allies) {
      if (
        !other.crisis ||
        t.crisis ||
        t.stock[2] <= 2 * t.pop + 4 ||
        t.budget < 3
      )
        continue;
      const cost = 2,
        from = s.towns.indexOf(t),
        to = s.towns.indexOf(other);
      if (
        s.trips.length >= 80 ||
        s.trips.some((v) => v.from === from && v.to === to && v.item === 2)
      )
        continue;
      const path = s.nav.corridor(t.p, other.p);
      t.stock[2] -= 4;
      commission(t, cost, s.tick);
      s.trips.push({
        from,
        to,
        path,
        step: 0,
        mode: 0,
        qty: 4,
        item: 2,
        escrow: 0,
      });
      s.event(t.name + " sent four emergency meals to " + other.name, t.p);
      break;
    }
  }
}
