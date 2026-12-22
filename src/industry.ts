import { dealership, type Vehicle } from "./dealer";
import { serveDistrict, reconnect } from "./feeders";
import { post } from "./ledger";
import { broadcast, hostReports, type Page, type Rack } from "./digital";
import { commission, utilities, works } from "./services";
import { trace } from "./culture";
import { footOnly, ferryRoute } from "./bridges";
import { cohorts } from "./cohorts";
import type { Sim, Town, Citizen } from "./sim";
import { clamp } from "./world";
export const discoveries = [
  "Agriculture",
  "Mathematics",
  "Engineering",
  "Medicine",
  "Electricity",
  "Industrial machinery",
  "Computers",
  "Internet",
  "Robotics",
  "Artificial intelligence",
  "Renewable energy",
  "Space exploration",
];
const era = [0, 1, 2, 3, 5, 5, 6, 7, 7, 8, 7, 8];
const needs = [
  [],
  [0],
  [1],
  [0, 1],
  [2],
  [2, 4],
  [4, 5],
  [6],
  [5, 6],
  [7, 8],
  [4, 6],
  [8, 10],
];
export function civic(e: number) {
  return {
    ...({} as {
      publications?: number[];
      books?: import("./ledger").Books;
      sites?: Page[];
      rack?: Rack;
      used?: Vehicle[];
      received?: Record<number, number>;
      assembly?: boolean;
      relief?: number;
      contracts?: number;
      works?: ReturnType<typeof works>;
    }),
    bands: cohorts(),
    log: [] as string[],
    partners: {} as Record<string, string>,
    corruption: 0,
    audit: undefined as number | undefined,
    campaign: 0,
    protest: false,
    known: era.map((k) => e >= k),
    studies: 0,
    decline: 0,
    gini: 0,
    cycle: 0,
    trade: 0,
    grid: false,
    water: false,
    waste: 0,
    credit: 0,
  };
}
export function account() {
  return {
    bank: 0,
    boss: 0,
    salary: 0,
    idle: 0,
    moving: 0,
    ride: 0,
    ...({} as { vehicle?: Vehicle }),
    property: -1,
  };
}
export const modes = [
  "Foot",
  "Bicycle",
  "Motorcycle",
  "Car",
  "Bus",
  "Truck",
  "Train",
  "Boat",
  "Aircraft",
];
export type Trip = {
  from: number;
  to: number;
  path: number[];
  step: number;
  mode: number;
  escrow: number;
  qty: number;
  item: number;
};
export function manufacture(t: Town) {
  const l = t.stock,
    c = t.counts,
    m = t.city;
  if (c[10] && l[4] >= 2 && l[5] >= 1 && m.known[5]) {
    l[4] -= 2;
    l[5]--;
    l[10] += 2;
    t.pollution += 0.035;
  }
  // Cover the next public launch before adding to the vehicle lot.
  // The agency spends these inputs through orbit, never through a second store.
  const launch =
    m.known[11] && c[9] && c[17] && t.agency.stage < 3 && t.science >= 400;
  if (
    l[11] < Math.max(3, t.pop * 0.2) &&
    c[5] &&
    ((t.band && m.works?.components) ||
      (l[10] >= (launch ? 3 : 2) &&
        l[8] >= (launch ? 4 : 1) &&
        l[9] >= (launch ? 3 : 1))) &&
    m.known[5]
  ) {
    if (t.band && m.works) {
      if (!m.grid) return 0;
      if (m.works.components === 0) {
        l[10] -= 2;
        l[9]--;
        l[8]--;
        m.works.components = 1;
        return 0;
      }
      m.works.components--;
    } else {
      l[10] -= 2;
      l[8]--;
      l[9]--;
    }
    l[11]++;
    return t.prices[11];
  }
  return 0;
}
export function develop(s: Sim, t: Town, people: Citizen[], days: number) {
  const c = t.counts,
    l = t.stock,
    m = t.city;
  if (!people.length && !t.extra) {
    m.decline += days;
    if (m.decline >= 120 && !c[6]) {
      const index = m.known.lastIndexOf(true);
      if (index >= 0) m.known[index] = false;
      m.decline = 0;
    }
    return;
  }
  const scholars = people.filter((a) => a.education > 0.5 && a.age >= 16);
  if (!scholars.length && !c[3] && !c[6]) m.decline += days;
  else m.decline = 0;
  if (m.decline > 240) {
    const i = m.known.lastIndexOf(true);
    if (i > 0) {
      m.known[i] = false;
      s.event(t.name + " lost access to " + discoveries[i]);
    }
    m.decline = 0;
  }
  const research = m.known.findIndex(
    (v, i) => !v && t.era >= era[i] && needs[i].every((j) => m.known[j]),
  );
  if (research >= 0 && m.studies >= 30 * (research + 1) && scholars.length) {
    m.known[research] = true;
    m.studies -= 30 * (research + 1);
    const a = scholars.reduce((a, b) =>
      a.education * a.intellect > b.education * b.intellect ? a : b,
    );
    const publications = (m.publications ??= discoveries.map(() => 0));
    publications[research] = trace(
      s,
      a.name + " published " + discoveries[research],
      a.p,
      a.mind.psyche?.source,
      needs[research].map((j) => publications[j]),
    );
    s.remember(a, "Published " + discoveries[research]);
    s.event(t.name + " · " + a.name + " published " + discoveries[research]);
  }
  if (s.tick % 300 < days * 10 && (c[7] || c[11])) reconnect(s, t, people);
  utilities(s, t, people, days);
  const u = m.works!;
  if (c[7] && m.known[10])
    l[8] += Math.min(days * s.o.energy, Math.max(0, t.pop - l[8]));
  m.grid = !!(
    u.power &&
    u.condition >= 20 &&
    c[7] &&
    l[8] >= 0.1 &&
    m.known[4]
  );
  if (m.grid) l[8] -= 0.1;
  broadcast(s, t, people);
  if (m.rack) hostReports(s, t);
  m.water = !!(u.pump && u.condition >= 20 && c[11] && l[3] > 0.2);
  if (m.water) l[3] -= 0.2;
  m.waste = clamp(m.waste + 0.001 * t.pop * days, 0, 100);
  serveDistrict(s, t, days);
  t.pollution = clamp(
    t.pollution +
      (0.001 * m.waste - 0.05 * c[13] - 0.025 * (m.grid ? c[12] : 0)) * days,
    0,
    100,
  );
  if (s.tick % 100 < days * 10) connect(s, t);
  const shops = people.filter((a) => a.business && !a.frozen);
  for (const a of people) {
    if (a.frozen) continue;
    if (a.money > 40) {
      post(t, s.tick, a.id, "Bank " + a.id, a.money - 40, "Deposit");
      a.account.bank += a.money - 40;
      a.money = 40;
    }
    if (a.money < 5) {
      const v = Math.min(8, a.account.bank);
      post(t, s.tick, "Bank " + a.id, a.id, v, "Withdrawal");
      a.account.bank -= v;
      a.money += v;
    }
    if (
      a.age >= 16 &&
      a.age < 65 &&
      a.job === 7 &&
      shops.length &&
      !a.account.boss
    ) {
      const shop = shops[a.id % shops.length],
        ask = 0.02 + 0.04 * a.skill;
      if (
        shop !== a &&
        shop.money > 10 &&
        ask <= 0.04 + 0.03 * shop.traits[1]
      ) {
        a.account.boss = shop.id;
        a.account.salary = ask;
        a.job = 5;
        s.remember(a, "Hired by " + shop.name);
      }
    }
    if (a.account.boss) {
      const boss = s.index.get(a.account.boss),
        pay = a.account.salary * days;
      if (!boss?.business || boss.town !== a.town || boss.money < pay) {
        a.account.boss = 0;
        a.account.salary = 0;
        a.job = 7;
      } else {
        boss.money -= pay;
        post(t, s.tick, boss.id, a.id, pay, "Salary");
        a.money += pay;
        boss.rep += 0.01;
      }
    }
    if (a.business) {
      a.account.idle = a.money < 2 ? a.account.idle + days : 0;
      if (a.account.idle > 20) {
        a.business = false;
        s.remember(a, "Closed an insolvent shop");
      }
    }
    if (a.money > 12 && a.goods < 1 && shops.length) {
      const shop = shops[a.id % shops.length],
        price = t.prices[9] / (1 + 0.1 * shops.length + 0.2 * c[19]);
      if (a !== shop && shop.goods && a.money >= price) {
        shop.goods--;
        a.goods++;
        a.money -= price;
        shop.money += price;
        post(t, s.tick, a.id, shop.id, price, "Goods");
      }
    }
    if (c[14] && a.age >= 16 && a.id !== s.control.id && a.post < 0) {
      if (
        !a.account.ride &&
        a.money >= 20 &&
        ((m.used?.length ?? 0) > 0 || l[11] >= 1)
      )
        dealership(s, t, a, m.used?.length ? "Buy used" : "Vehicle");
      else if (
        a.account.vehicle &&
        a.account.vehicle.condition < 20 &&
        a.money >= 5
      )
        dealership(s, t, a, "Service vehicle");
    }
    if (c[13]) a.happy = Math.min(100, a.happy + 0.15);
    if (u.exchange && c[18] && m.grid && m.known[7])
      a.education = clamp(a.education + 0.0005 * days);
    if (m.water && a.health > 0) a.health = Math.min(a.health + 0.15, 100);
  }
  if (s.tick % 100 < days * 10) {
    const values = people
        .map((a) => a.money + a.account.bank)
        .sort((a, b) => a - b),
      sum = values.reduce((v, k) => v + k, 0);
    m.gini = sum
      ? values.reduce((v, k, i) => v + k * (2 * i + 1 - values.length), 0) /
        (values.length * sum)
      : 0;
    const slump = t.gdp < t.pop * 0.01;
    if (slump !== !!m.cycle)
      s.event(
        t.name + (slump ? " entered recession." : " returned to growth."),
      );
    m.cycle = +slump;
  }
}
// Right of way is shared. A highway needs stone, a rail line needs steel.
export function connect(s: Sim, town: Town) {
  if (!town.counts[14] || town.budget < 3) return;
  for (const other of s.towns) {
    if (
      (town.band && !town.band.contacts.includes(s.towns.indexOf(other))) ||
      other === town ||
      !other.counts[14] ||
      other.fallen
    )
      continue;
    const path = s.nav.corridor(town.p, other.p);
    if (!path.length) continue;
    const bit = path.some((p) => !(s.land.routes[p] & 1)) ? 1 : 2;
    if (
      bit === 2 &&
      (!town.counts[15] || !other.counts[15] || !town.city.known[5])
    )
      continue;
    const missing = path.filter((p) => !(s.land.routes[p] & bit));
    const material = bit === 2 ? 10 : 1,
      cost = Math.ceil(missing.length / 12);
    if (!cost || town.stock[material] < cost) continue;
    town.stock[material] -= cost;
    commission(town, 3, s.tick);
    if (bit === 1)
      for (const district of s.towns)
        if (district.city.works) district.city.works.stale = true;
    for (const p of missing) {
      s.land.routes[p] |= bit;
      s.dirty.add(p);
    }
    s.event(
      town.name +
        " opened a " +
        (bit === 1 ? "highway" : "railway") +
        " to " +
        other.name +
        ".",
      town.p,
    );
    break;
  }
}
// The trip holds payment and goods until delivery. A cancellation still burns fuel.
export function dispatch(
  s: Sim,
  from: Town,
  to: Town,
  item: number,
  qty: number,
) {
  const src = s.towns.indexOf(from),
    dest = s.towns.indexOf(to);
  if (
    s.trips.some((v) => v.from === src && v.to === dest && v.item === item) ||
    s.trips.length >= 80
  )
    return;
  const n = s.o.size,
    c = from.counts;
  let path: number[] = [],
    mode = 0;
  if (c[17] && to.counts[17] && from.city.known[8]) {
    mode = 8;
    let p = from.p;
    path.push(p);
    while (p !== to.p) {
      p +=
        Math.sign((to.p % n) - (p % n)) +
        n * Math.sign(Math.floor(to.p / n) - Math.floor(p / n));
      path.push(p);
    }
  } else {
    if (c[16] && to.counts[16]) {
      path = s.nav.corridor(from.water, to.water, true);
      if (path.length > 2) mode = 7;
    }
    if (!mode) {
      path = s.nav.corridor(from.p, to.p);
      if (!path.length) {
        path = ferryRoute(s, from.p, to.p);
        if (path.length) mode = 7;
        else return;
      }
      if (!mode && !path.some((p) => footOnly(s, p))) {
        if (c[15] && to.counts[15] && path.every((p) => s.land.routes[p] & 2))
          mode = 6;
        else if (c[14]) mode = 5;
      }
    }
  }
  const fuel = mode === 6 ? 8 : 7,
    burn = mode ? path.length * 0.005 : 0;
  const price = qty * (from.prices[item] + 0.002 * path.length);
  if (
    qty <= 0 ||
    to.budget < price ||
    from.stock[item] < qty + (item === fuel ? burn : 0) ||
    from.stock[fuel] < burn
  )
    return;
  if (mode && from.stock[11] < 1 + (item === 11 ? qty : 0)) return;
  if (mode) from.stock[11]--;
  from.stock[fuel] -= burn;
  from.stock[item] -= qty;
  to.budget -= price;
  post(to, s.tick, "Treasury", "Freight escrow", price, "Import");
  s.trips.push({
    from: src,
    to: dest,
    path,
    step: 0,
    mode,
    qty,
    item,
    escrow: price,
  });
}
export function transit(s: Sim, d: number) {
  if (!s.trips.length) return;
  const busy = new Set<number>();
  s.trips = s.trips.filter((v) => {
    const n = s.o.size;
    for (
      let i = 0;
      i <
        d *
          (v.mode === 8
            ? 5
            : v.mode === 6
              ? 4
              : v.mode === 5 && s.land.routes[v.path[v.step]] & 1
                ? 3
                : v.mode
                  ? 2
                  : 1) && v.step + 1 < v.path.length;
      i++
    ) {
      const p = v.path[v.step + 1];
      const tile = s.land.tiles[p];
      const blocked =
        v.mode === 7
          ? v.step + 2 < v.path.length && tile >= 5 && tile < 15
          : v.mode < 7 &&
            (tile < 5 ||
              (v.mode > 0 && footOnly(s, p)) ||
              (v.mode && tile < 15 && v.step + 2 < v.path.length) ||
              (v.mode === 6 && !(s.land.routes[p] & 2)));
      if (blocked) {
        const t = s.towns[v.from];
        t.stock[v.item] += v.qty;
        s.towns[v.to].budget += v.escrow;
        post(
          s.towns[v.to],
          s.tick,
          "Freight escrow",
          "Treasury",
          v.escrow,
          "Refund",
        );
        if (v.mode) t.stock[11]++;
        return false;
      }
      if (v.mode < 7) {
        if (busy.has(p)) break;
        if (
          s.land.tiles[p - 1] === 15 &&
          s.land.tiles[p + n] === 15 &&
          s.tick % 4 < 2 === (Math.abs(v.path[v.step] - p) === 1)
        )
          break;
        busy.add(p);
        s.traffic[p] = Math.min(65535, s.traffic[p] + 1);
      }
      v.step++;
    }
    if (v.step + 1 < v.path.length) return true;
    const t = s.towns[v.to];
    t.stock[v.item] += v.qty;
    s.towns[v.from].budget += v.escrow;
    post(
      s.towns[v.from],
      s.tick,
      "Freight escrow",
      "Treasury",
      v.escrow,
      "Export",
    );
    t.city.trade += v.qty;
    if (s.spans.length)
      for (const b of s.spans)
        if (b.cause && v.path.includes(b.deck[0])) {
          trace(s, t.name + " received freight over " + b.kind, b.b, b.cause);
          break;
        }
    if (s.languages[v.from] && s.languages[v.to])
      s.languages[v.to].water = s.languages[v.from].water;
    if (v.mode) s.towns[v.from].stock[11]++;
    return false;
  });
}
export function district(type: number) {
  if (type === 1) return "Agricultural";
  if ([0, 8, 13].includes(type)) return "Residential";
  if ([2, 14, 19].includes(type)) return "Commercial";
  return [5, 7, 10, 11, 12, 15, 16, 17].includes(type) ? "Industrial" : "Civic";
}
