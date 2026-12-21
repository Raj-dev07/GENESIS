import { post } from "./ledger";
import { trace } from "./culture";
import { works, collectWater, payContract } from "./services";
import { resizeDistricts } from "./population";
import { demographics } from "./cohorts";
import { cell } from "./climate";
import { manufacture, develop } from "./industry";
import type { Sim, Town, Citizen } from "./sim";
import { clamp, eras, hash } from "./world";

export function road(s: Sim, a: number, b: number, initial = false) {
  const n = s.o.size;
  const blocked = new Set(s.houses.map((h) => h.p));
  const next = (p: number) =>
    p + (p % n !== b % n ? Math.sign((b % n) - (p % n)) : Math.sign(b - p) * n);
  const pave = (p: number) =>
    !initial && s.land.tiles[p] < 5
      ? s.cuts.length < 512 && s.cuts.push(p)
      : s.edit(p, s.land.tiles[p] < 5 || s.land.tiles[p] === 16 ? 16 : 15);
  // Follow the cheap straight alignment until a building blocks the road.
  // Buildings have a one-tile setback. Route around one side of the footprint.
  while (a !== b) {
    const p = next(a);
    if (p === b && blocked.has(p)) break;
    if (!blocked.has(p)) {
      pave(p);
      a = p;
      continue;
    }
    const q = next(p);
    if (Math.abs(a - q) === n + 1 || Math.abs(a - q) === n - 1) {
      const corner = a + (q - p);
      if (!blocked.has(corner)) pave(corner);
    } else {
      const side =
        Math.abs(p - a) === 1 ? (p < n ? n : -n) : p % n === 0 ? 1 : -1;
      for (const k of [a + side, p + side, q + side])
        if (!blocked.has(k)) pave(k);
    }
    if (!blocked.has(q)) pave(q);
    a = q;
  }
}
function construction(s: Sim, t: Town, id: number) {
  const c = t.counts,
    e = t.era;
  let type =
    c[0] * 5 + c[8] * 35 < Math.min(1200, t.pop)
      ? e >= 6
        ? 8
        : 0
      : c[1] < Math.ceil(Math.min(1200, t.pop) / 36)
        ? 1
        : [2, 3, 4, 5, 6, 7, 9].find(
            (v, i) => !c[v] && e >= [0, 1, 3, 5, 5, 5, 7][i],
          );
  if (e >= 5 && (type === undefined || (c[8] >= 2 && c[8] % 3 === 2)))
    type =
      [7, 5, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19].find(
        (i) =>
          !c[i] &&
          e >= (i === 18 ? 7 : i >= 15 ? 6 : 5) &&
          (i !== 16 || t.water !== t.p),
      ) ?? type;
  if (
    type === undefined ||
    t.stock[0] < 3 ||
    t.stock[1] < 2 ||
    (t.budget < 1 && (!t.band || !!t.band.mint))
  )
    return 0;
  if (t.band) {
    t.band.labor++;
    if (t.band.labor < 3 + Math.floor(type / 3)) return 0;
    t.band.labor = 0;
  }
  if (!s.build(id, type)) return 0;
  t.stock[0] -= 3;
  t.stock[1] -= 2;
  road(s, t.p, t.sites.at(-1)!);
  return 4;
}
export function reserve(s: Sim, p: number) {
  return s.land.ore[p]
    ? (s.reserves[p] ?? 8 + Math.floor(20 * hash(p + s.land.ore[p] * 211)))
    : 0;
}
export function work(s: Sim, a: Citizen, t: Town, d: number) {
  const v =
      (0.5 + a.skill + a.strength * 0.4 + a.mind.skills[a.job] * 0.15) *
      d *
      (t.city.known[8] && t.city.grid ? 1.1 : 1),
    l = t.stock,
    c = t.counts;
  let value = 0;
  switch (a.task) {
    case "Harvest": {
      const rain = s.weather === "Rain" || s.weather === "Thunderstorm";
      const drought = s.weather === "Drought",
        soil = s.land.soil[t.farm];
      collectWater(
        t,
        v * (rain ? 1.2 : drought ? 0.015 : t.water === t.p ? 0.18 : 0.55),
      );
      const local = cell(s, t.farm);
      let crops = Math.min(
        l[3],
        v *
          (0.12 + (0.88 * soil) / 255) *
          (0.85 + local.water * 0.003) *
          (t.city.known[0] ? 1 : 0.85) *
          (drought ? 0.015 : 1) *
          (Math.floor(s.tick / 300) % 4 === 3 ? 0.48 : 1) *
          (0.29 + 0.04 * Math.min(c[1], 6) + t.era * 0.028) *
          clamp(1 - Math.abs(s.o.climate + s.warming) / 65, 0.12, 1),
      );
      const w = t.city.works;
      if (t.band) crops *= clamp(1 - Math.abs(local.temp - 20) / 56, 0.18, 1);
      if (w?.erosion && !w.harvest && soil < 255 && crops > 0 && crops < l[3]) {
        w.harvest = trace(
          s,
          "Thinner soil limited " +
            t.name +
            " harvest to " +
            crops.toFixed(2) +
            " food",
          t.farm,
          w.erosion,
        );
      }
      l[3] -= crops * 0.5;
      l[2] += crops;
      value = crops * t.prices[2];
      if (s.rand() < 0.06 && soil > 50) s.land.soil[t.farm]--;
      break;
    }
    case "Log":
      if (s.land.tiles[a.p] === 7) {
        const w = (t.city.works ??= works());
        if (
          Math.abs((a.p % s.o.size) - (t.farm % s.o.size)) <= 10 &&
          Math.abs(a.p - t.farm) <= 10 * s.o.size
        ) {
          if (!w.loss)
            w.cut = trace(
              s,
              a.name + " cleared trees near " + t.name + " fields",
              a.p,
            );
          w.loss = Math.min(20, w.loss + 1);
        }
        l[0] += 6;
        value = 6 * t.prices[0];
        s.edit(a.p, 6);
        s.scan(t);
      }
      break;
    case "Mine": {
      const ore = s.land.ore[a.p];
      if (!ore) break;
      // Only partially worked deposits need individual storage.
      const left = reserve(s, a.p);
      const extracted = Math.min(left, (ore === 1 ? 0.18 : 0.3) * v);
      const stone = ore === 1 ? extracted : extracted * 0.6;
      l[1] += stone;
      value = stone * t.prices[1];
      if (ore > 1) {
        l[ore + 2] += extracted - stone;
        value += (extracted - stone) * t.prices[ore + 2];
      }
      if (extracted === left) {
        delete s.reserves[a.p];
        s.land.ore[a.p] = 0;
        s.dirty.add(a.p);
        s.scan(t);
      } else s.reserves[a.p] = left - extracted;
      break;
    }
    case "Build":
      value = construction(s, t, a.town);
      break;
    case "Study": {
      const mentor = s.near
        .get(s.cell(a.p))
        ?.find(
          (b) =>
            b !== a &&
            b.town === a.town &&
            !b.frozen &&
            b.age >= 16 &&
            b.education > a.education + 0.1 &&
            b.task === "Study" &&
            b.p === a.p,
        );
      if (mentor) {
        a.mind.skills[4] = clamp(
          a.mind.skills[4] + 0.001 * d * mentor.education,
        );
        a.education = clamp(a.education + 0.001 * d * mentor.education);
        mentor.rep += 0.002 * d;
        t.city.studies +=
          d * s.o.discovery * a.intellect * mentor.education * 0.1;
      }
      a.education = clamp(
        a.education +
          (t.policy === "Commons" ? 0.0022 : 0.002) * d * (1 + c[3] + c[6]),
      );
      t.city.studies +=
        d *
        s.o.discovery *
        a.education *
        (1 + Math.min(0.5, c[6] * 0.2 + c[3] * 0.1)) *
        (1 + c[6] + (t.city.known[9] ? 1 : 0));
      t.science +=
        d *
        s.o.discovery *
        a.education *
        (a.intellect + a.creativity) *
        (0.12 + 0.06 * c[3] + 0.12 * c[6] + 0.24 * c[9]);
      value = 0.04 * v;
      break;
    }
    case "Engineer": {
      if (
        s.o.energy > 0 &&
        c[7] &&
        t.city.known[4] &&
        l[8] < t.pop &&
        (l[5] >= 1 || l[7] >= 1)
      ) {
        l[l[5] >= 1 ? 5 : 7]--;
        l[8] += 5 * s.o.energy;
        t.pollution += 0.012;
      }
      value += manufacture(t);
      if (c[5] && l[4] >= 1 && (l[9] < 4 || !c[10]) && l[8] >= 1) {
        l[8]--;
        l[4]--;
        l[9] += 3;
        t.pollution += 0.025;
        value += 3 * t.prices[9];
      }
      break;
    }
    case "Trade": {
      if (!a.business && a.money > 18 && c[2]) {
        a.business = true;
        a.money -= 5;
        t.budget += 5;
        post(t, s.tick, a.id, "Treasury", 5, "Shop permit");
        s.remember(a, "Opened a market stall");
      }
      if (a.business && l[9] >= (t.era >= 8 ? 3 : 1)) {
        l[9]--;
        a.goods++;
        value = t.prices[9];
      }
      break;
    }
  }
  a.skill = clamp(a.skill + 0.0007 * d);
  a.rep += value * 0.012;
  const wage = Math.min(Math.max(0, t.budget), value * 0.26);
  if (t.city.works) {
    t.city.works.paid += wage * (1 - t.tax);
    t.city.works.taxes += wage * t.tax;
  }
  a.money += wage * (1 - t.tax);
  t.budget -= wage * (1 - t.tax);
  post(t, s.tick, "Treasury", a.id, wage * (1 - t.tax), "Wage");
  if (
    t.band &&
    (a.task === "Engineer" || a.task === "Build" || a.task === "Study")
  )
    payContract(t, a, Math.min(value * 0.08, 0.08 * d), s.tick);
  t.output += value;
}
export function market(s: Sim, t: Town, people: Citizen[], days: number) {
  const l = t.stock,
    c = t.counts;
  develop(s, t, people, days);
  if (t.extra) {
    const g = t.city.bands,
      { born, died } = g,
      before = t.extra;
    // Credit the shared granary once, then return only the unconsumed stock.
    const shared = Math.min(l[2], 8 * t.extra);
    g.food = shared;
    t.extra = demographics(
      g,
      days,
      (s.weather === "Drought" ? 0.08 : 1) *
        (0.55 + s.land.soil[t.farm] / 400) *
        (1 - t.pollution * 0.002),
      s.o.limit - s.total() + t.extra,
      s.o.age,
      !!(c[0] || c[8]),
    );
    s.births += g.born - born;
    s.deaths += g.died - died;
    resizeDistricts(s, s.towns.indexOf(t), before, t.extra);
    l[2] += g.food - shared;
    g.food = 0;
    t.output += g.harvest * t.prices[2];
  }
  t.pop = people.length + t.extra;
  if (!t.pop) {
    if (!t.fallen) s.event(t.name + " has fallen.");
    t.fallen = true;
    return;
  }
  t.fallen = false;
  l[2] *= 0.966 ** days;
  const prev = t.prices.reduce((a, b) => a + b);
  for (let i = 0; i < l.length; i++) {
    const target = (i === 2 ? 1.8 : i === 6 ? 0.05 : 0.45) * t.pop;
    t.prices[i] = clamp(
      ((0.8 + i * 0.12) * (target + 5)) / (l[i] + 5),
      0.18,
      30,
    );
  }
  t.inflation = (t.prices.reduce((a, b) => a + b) / prev - 1) * 100;
  t.gdp = t.output / days;
  t.output = 0;
  if (!t.crisis && t.prices[2] > 5) {
    t.crisis = true;
    const w = t.city.works;
    if (w) {
      const id = trace(
        s,
        t.name +
          " had " +
          l[2].toFixed(1) +
          " food left for " +
          t.pop +
          " residents",
        t.p,
        w.harvest,
      );
      w.shortage = trace(
        s,
        "Scarcity drove the price of food to " + t.prices[2].toFixed(2),
        t.p,
        id,
      );
    }
    s.event("Food shortages triggered a crisis in " + t.name + ".");
  }
  if (t.crisis && t.prices[2] < 2) {
    t.crisis = false;
    if (t.city.works) {
      t.city.works.shortage = 0;
      t.city.works.harvest = t.city.works.erosion = 0;
    }
    s.event(t.name + " recovered from famine.");
  }
  for (const a of people) {
    if (
      a.home >= 0 &&
      a.account.property !== a.home &&
      a.age >= 16 &&
      !a.frozen
    ) {
      const rent = Math.min(
        a.money,
        (0.012 * days * t.pop) / (5 * c[0] + 35 * c[8] + 1),
      );
      a.money -= rent;
      t.budget += rent;
      post(t, s.tick, a.id, "Treasury", rent, "Rent");
      if (t.city.works) t.city.works.leases += rent;
    }
    if (
      a.job === 7 &&
      a.age >= 16 &&
      a.age < 65 &&
      t.budget > 15 &&
      s.rand() < 0.08 * days
    ) {
      a.job = t.crisis ? 0 : Math.floor(s.rand() * 7);
      s.remember(a, "Found employment");
    }
    if (a.job !== 7 && t.budget < 1 && s.rand() < 0.02 * days) a.job = 7;
    if (a.age < 16 && a.hunger > 30)
      for (const id of a.parents) {
        const parent = s.index.get(id);
        if (parent && parent.money > 2 && a.money < 1) {
          parent.money--;
          post(t, s.tick, parent.id, a.id, 1, "Support");
          a.money++;
        }
      }
    if (a.goods && a.happy < 70) {
      a.goods--;
      a.happy += 8;
    }
  }
  const cost = 150 * (1 + t.era) * (t.band ? 24 : 1),
    metal = t.era < 2 ? 1 : 4;
  if (
    t.era < 8 &&
    t.science > cost &&
    l[metal] >= 5 &&
    t.pop >= 8 &&
    people.some((a) => a.education > 0.5)
  ) {
    l[metal] -= 5;
    t.era++;
    t.science -= cost;
    const inventor = people.reduce((a, b) =>
      a.intellect * a.education > b.intellect * b.education ? a : b,
    );
    s.remember(inventor, "Led research into the " + eras[t.era] + " Age");
    s.event(
      inventor.name +
        " brought " +
        t.name +
        " into the " +
        eras[t.era] +
        " Age.",
    );
  }
}
