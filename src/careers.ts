import { post } from "./ledger";
import { payContract } from "./services";
import { footOnly } from "./bridges";
import type { Citizen, Sim } from "./sim";
import { dist } from "./sim";
import { log } from "./human";
import { clamp } from "./world";
// Name, autonomous profession, workplace (-1 for town hall), discovery, education, task
export const careers: [string, number, number, number, number, string][] = [
  ["Farmer", 0, 1, -1, 0, "Irrigate and harvest"],
  ["Builder", 3, -1, -1, 0, "Repair streets"],
  ["Carpenter", 3, -1, -1, 0, "Craft goods"],
  ["Shopkeeper", 5, 2, -1, 0, "Sell goods"],
  ["Teacher", 4, 3, 1, 0.3, "Teach a class"],
  ["Doctor", 4, 4, 3, 0.5, "Treat a patient"],
  ["Engineer", 6, 5, 5, 0.4, "Assemble machinery"],
  ["Programmer", 6, 18, 7, 0.4, "Improve automation"],
  ["Scientist", 4, 9, 1, 0.5, "Run experiments"],
  ["Architect", 3, -1, 2, 0.35, "Build housing"],
  ["Artist", 5, 13, -1, 0, "Perform in park"],
  ["Driver", 5, 14, 5, 0, "Deliver cargo"],
  ["Pilot", 6, 17, 5, 0.6, "Fly cargo"],
  ["Government employee", 5, -1, 1, 0.1, "Audit expenses"],
  ["Entrepreneur", 5, 2, 0, 0.1, "Open business"],
  ["Researcher", 4, 6, 1, 0.35, "Publish findings"],
  ["Astronaut", 6, 9, 11, 0.75, "Supply mission"],
];
export function interview(a: Citizen, id: number) {
  const [, job, , , minimum] = careers[id];
  const evidence = [
    ["Show qualifications", a.education * 0.8 + a.intellect * 0.2],
    [
      "Try a practical task",
      a.mind.skills[job] * 0.6 + a.skill * 0.3 + a.creativity * 0.1,
    ],
    [
      "Give references",
      Math.min(0.65, a.friends.length * 0.13) + Math.min(0.35, a.rep * 0.01),
    ],
  ] as const;
  return { evidence, required: 0.28 + 0.65 * minimum };
}
export function career(s: Sim, a: Citizen, cmd: string) {
  const l = s.lives[a.id],
    t = s.towns[a.town],
    reply = cmd.startsWith("Interview"),
    apply = cmd.startsWith("Apply") || reply,
    i = reply ? (l.applying ?? -1) : apply ? Number(cmd.slice(5)) : l.career;
  const role = careers[i];
  if (!role || a.age < 16 || a.age >= 65)
    return "Choose a job during working age";
  const [name, job, building, tech, education, task] = role;
  if (
    (tech >= 0 && !t.city.known[tech]) ||
    (building >= 0 && !t.counts[building]) ||
    a.education < education
  )
    return "Requirements not met";
  if (apply) {
    if (t.band && !t.band.mint)
      return "Local wages need a working market and currency";
    if (education > 0) {
      if (!reply) {
        l.applying = i;
        return "Interview for " + name;
      }
      const { evidence, required } = interview(a, i);
      const choice = evidence[Number(cmd.slice(9))];
      if (!choice || a.energy < 2) return "Rest before the interview";
      a.energy -= 2;
      if (choice[1] < required) {
        s.remember(a, "Interview for " + name + " · more experience needed");
        return "Below the hiring threshold · try other experience or study";
      }
      s.remember(a, "Qualified through " + choice[0].toLowerCase());
    }
    delete l.applying;
    l.career = i;
    l.shifts = 0;
    a.job = job;
    s.remember(a, "Hired as " + name);
    return "Hired as " + name;
  }
  const site =
    building < 0
      ? t.p
      : s.houses.find(
          (h) =>
            h.town === a.town &&
            h.type === building &&
            dist(h.p, a.p, s.o.size) <= 3,
        )?.p;
  if (site === undefined || dist(site, a.p, s.o.size) > 3)
    return "Move within three tiles of the workplace";
  const pay =
    Math.round(
      (2 + education * 6 + a.mind.skills[job] * 3) * (1 - t.tax) * 100,
    ) / 100;
  const publicWork = [1, 4, 5, 6, 7, 8, 9, 13, 15, 16].includes(i);
  if (
    t.budget + (publicWork ? (t.city.contracts ?? 0) : 0) < pay ||
    a.energy < 6
  )
    return "Need energy and a funded treasury";
  const k = t.stock;
  switch (i) {
    case 0:
      if (k[3] < 1) return "Need water";
      k[3]--;
      k[2] += s.weather === "Drought" ? 0.25 : 1 + s.land.soil[site] / 128;
      break;
    case 1: {
      const bridge = s.spans.find(
        (b) => b.town === a.town && b.open && b.durability < 100,
      );
      const p = t.sites.find(
        (q) =>
          s.land.tiles[q] === 6 &&
          [1, -1, s.o.size, -s.o.size].some(
            (d) =>
              dist(q, q + d, s.o.size) === 1 &&
              s.land.tiles[q + d] === 6 &&
              !t.sites.includes(q + d),
          ),
      );
      if (k[1] < 1) return "Need stone";
      if (bridge) bridge.durability = Math.min(100, bridge.durability + 10);
      else if (p !== undefined) {
        const d = [1, -1, s.o.size, -s.o.size].find(
          (d) =>
            dist(p, p + d, s.o.size) === 1 &&
            s.land.tiles[p + d] === 6 &&
            !t.sites.includes(p + d),
        )!;
        s.edit(p + d, 15);
      } else return "No repairs due";
      k[1]--;
      break;
    }
    case 2:
      if (k[0] < 2) return "Need two timber";
      k[0] -= 2;
      k[9]++;
      break;
    case 3: {
      const customer = s.citizens.find(
        (b) =>
          b !== a && b.town === a.town && b.money >= t.prices[9] && !b.goods,
      );
      if (!customer || k[9] < 1) return "Need goods and a customer";
      k[9]--;
      customer.goods++;
      customer.money -= t.prices[9];
      t.budget += t.prices[9];
      post(t, s.tick, customer.id, "Treasury", t.prices[9], "Retail");
      break;
    }
    case 4:
    case 5:
    case 10: {
      const b = s.citizens.find(
        (b) =>
          b !== a &&
          b.town === a.town &&
          b.post < 0 &&
          (i === 4
            ? b.age < 18 && b.education < 1
            : i === 5
              ? b.health < 100
              : b.happy < 100),
      );
      if (!b) return "No one needs this service";
      if (i === 4) b.education = clamp(b.education + 0.03);
      else if (i === 5) b.health = Math.min(100, b.health + 15);
      else b.happy = Math.min(100, b.happy + 10);
      break;
    }
    case 6:
      if (k[10] < 2 || k[9] < 1) return "Need steel and goods";
      k[10] -= 2;
      k[9]--;
      k[11]++;
      break;
    case 7:
    case 8:
    case 15:
      if (i === 7) {
        if (k[8] < 1) return "Need electricity";
        k[8]--;
      }
      t.science += 1 + a.education;
      t.city.studies++;
      break;
    case 9:
      if (k[0] < 3 || k[1] < 2 || !s.build(a.town, 0))
        return "Need space, wood and stone";
      k[0] -= 3;
      k[1] -= 2;
      break;
    case 11:
    case 12: {
      const trip = s.trips.find(
        (v) =>
          v.from === a.town &&
          v.mode === (i === 11 ? 5 : 8) &&
          v.step + 1 < v.path.length &&
          (i === 12 ||
            (!footOnly(s, v.path[v.step + 1]) &&
              s.land.tiles[v.path[v.step + 1]] >= 15)),
      );
      if (!trip || k[7] < 0.1) return "No fueled shipment available";
      trip.step++;
      k[7] -= 0.1;
      break;
    }
    case 13:
      if (t.city.corruption <= 0) return "No irregularities";
      t.city.audit = (t.city.audit ?? 0) + Math.min(t.city.corruption, 0.02);
      t.city.corruption = Math.max(0, t.city.corruption - 0.02);
      break;
    case 14:
      if (a.business || a.money < 10)
        return "Requires $10 and no existing business";
      a.money -= 10;
      t.budget += 10;
      post(t, s.tick, a.id, "Treasury", 10, "License");
      a.business = true;
      break;
    case 16:
      if (t.agency.stage < 3 || k[2] < 1)
        return "Need satellite program and supplies";
      k[2]--;
      s.planets[t.agency.target].stores++;
      break;
  }
  a.energy -= 6;
  const remaining = pay - (publicWork ? payContract(t, a, pay, s.tick) : 0);
  a.money += remaining;
  t.budget = Math.max(0, t.budget - remaining);
  post(t, s.tick, "Treasury", a.id, remaining, "Shift");
  a.task = task;
  l.shifts++;
  a.mind.skills[job] = clamp(a.mind.skills[job] + 0.025);
  log(s, a, task + " +$" + pay);
  return task + " · earned $" + pay;
}
