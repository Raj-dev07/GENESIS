import { post } from "./ledger";
import { commission } from "./services";
import { trace } from "./culture";
import type { Sim, Citizen } from "./sim";
export type Span = {
  cause?: number;
  a: number;
  b: number;
  d: number;
  deck: number[];
  bed: number[];
  kind: string;
  town: number;
  route: number;
  demand: number;
  cost: number;
  resource: number;
  crew: number;
  progress: number;
  durability: number;
  open: boolean;
  paid: boolean;
};
export function cut(s: Sim, p: number) {
  const old = s.spans.find((b) => b.deck.includes(p) || b.a === p || b.b === p);
  if (old) {
    s.spans.splice(s.spans.indexOf(old), 1);
    for (const [i, k] of old.deck.entries())
      if (k !== p) {
        if (s.land.tiles[k] === 16) s.edit(k, old.bed[i]);
        else if (
          s.land.tiles[k] < 5 &&
          s.cuts.length < 512 &&
          !s.cuts.includes(k)
        )
          s.cuts.push(k);
      }
    if (old.paid && !old.open) {
      const t = s.towns[old.town];
      t.stock[old.resource] += old.cost * (1 - old.progress);
      // The builder is paid on completion. Unpaid wages stay in escrow.
      t.budget += old.cost * 0.5;
      post(
        t,
        s.tick,
        "Bridge fund",
        "Treasury",
        old.cost * 0.5,
        "Cancelled bridge",
      );
    }
    s.event(old.kind + " closed after damage", p);
  }
  if (s.cuts.length < 512 && !s.cuts.includes(p)) s.cuts.push(p);
}
const distance = (s: Sim, a: number, b: number) =>
  Math.hypot(
    (a % s.o.size) - (b % s.o.size),
    Math.floor(a / s.o.size) - Math.floor(b / s.o.size),
  );
// Trace recently submerged road cells when the old road turned inside the brush.
function alignment(s: Sim, p: number) {
  const bank = new Map<number, number>(),
    pred = new Map<number, number>([[p, -1]]),
    n = s.o.size;
  for (const k of pred.keys()) {
    if (pred.size > 64) break;
    for (const d of [-n, -1, 1, n]) {
      const q = k + d;
      if (q < 0 || q >= n * n || Math.abs((k % n) - (q % n)) > 1) continue;
      if (s.land.tiles[q] >= 15) bank.set(q, k);
      else if (!pred.has(q) && s.land.tiles[q] < 5 && s.cuts.includes(q))
        pred.set(q, k);
    }
  }
  for (const [a, x] of bank)
    for (const [b, y] of bank) {
      if (a >= b || s.nav.corridor(a, b).length) continue;
      const back = (i: number) => {
        const path: number[] = [];
        for (let k = i; k >= 0; k = pred.get(k)!) path.push(k);
        return path;
      };
      const left = back(x),
        right = back(y);
      while (
        left.length > 1 &&
        right.length > 1 &&
        left.at(-2) === right.at(-2)
      ) {
        left.pop();
        right.pop();
      }
      const deck = [...left, ...right.slice(0, -1).reverse()];
      if (deck.includes(p)) return { a, b, deck };
    }
}
export function plan(s: Sim, p: number, manual = false) {
  const n = s.o.size,
    L = s.land.tiles;
  if (L[p] >= 5 || s.spans.length >= 128) return;
  let best: Span | undefined;
  const prior = manual ? undefined : alignment(s, p);
  for (const d of prior ? [Math.abs(prior.a - prior.deck[0])] : [1, n]) {
    const bank = (step: number) => {
      let k = p;
      while (k >= 0 && k < L.length && L[k] < 5 && Math.abs(k - p) <= 64 * d) {
        k += step;
        if (d === 1 && Math.floor(k / n) !== Math.floor(p / n)) return -1;
      }
      return L[k] >= 5 && L[k] !== 13 ? k : -1;
    };
    let a = prior?.a ?? bank(-d),
      b = prior?.b ?? bank(d);
    if (a < 0 || b < 0) continue;
    const width = prior?.deck.length ?? (b - a) / d - 1;
    if (width > 64) continue;
    const deck =
      prior?.deck ?? Array.from({ length: width }, (_, i) => a + (i + 1) * d);
    if (s.spans.some((v) => v.deck.some((k) => deck.includes(k)))) continue;
    const road = L[a] >= 15 && L[b] >= 15;
    if (!manual && (!road || s.nav.corridor(a, b).length)) continue;
    const bed = deck.map((k) => L[k]);
    const closest = (k: number) =>
      s.towns
        .map((t, i) => ({
          i,
          steps: s.nav.corridor(t.p, k).length || Infinity,
        }))
        .sort((a, b) => a.steps - b.steps)[0];
    const left = closest(a),
      right = closest(b);
    const town = manual
      ? s.towns.reduce(
          (i, t, j) =>
            distance(s, t.p, a) < distance(s, s.towns[i].p, a) ? j : i,
          0,
        )
      : left.steps <= right.steps
        ? left.i
        : right.i;
    if (!manual && !Number.isFinite(Math.min(left.steps, right.steps)))
      continue;
    const t = s.towns[town],
      era = t.era,
      route = s.land.routes[a] & s.land.routes[b];
    const rise = Math.abs(s.land.height[a] - s.land.height[b]),
      depth = bed.reduce((v, b) => v + Math.max(0, 3 - b), 0);
    const kind =
      width + depth * 0.6 > (era >= 6 ? 24 : era >= 5 ? 15 : era >= 4 ? 9 : 5)
        ? "Ferry"
        : era >= 5 && route & 2
          ? "Railway bridge"
          : era >= 6
            ? width >= 6
              ? "Suspension bridge"
              : route
                ? "Highway bridge"
                : "Concrete bridge"
            : era >= 5
              ? "Steel bridge"
              : era >= 4
                ? width <= 3
                  ? "Stone bridge"
                  : "Wooden vehicle bridge"
                : width < 3
                  ? "Wooden footbridge"
                  : "Rope bridge";
    const resource = /Steel|Railway|Suspension/.test(kind)
      ? 10
      : /Stone|Concrete|Highway/.test(kind)
        ? 1
        : 0;
    const cost =
      kind === "Ferry"
        ? 8
        : Math.ceil(
            width * (resource === 10 ? 1 : 2) + rise / 60 + depth * 0.5,
          );
    const demand =
      (road ? 30 : 0) +
      Math.sqrt(t.pop) +
      Math.min(60, t.city.trade + s.traffic[p]) +
      (left.i !== right.i ? 30 : 0) -
      cost;
    if (!manual && demand < 1) continue;
    if (!best || best.demand < demand)
      best = {
        a,
        b,
        d,
        deck,
        bed,
        kind,
        town,
        route,
        demand,
        cost,
        resource,
        crew: 0,
        progress: 0,
        durability: 100,
        open: false,
        paid: false,
      };
  }
  if (best) {
    const entry = s.causes.findLast((e) => e.cuts?.includes(p));
    if (entry)
      best.cause = trace(
        s,
        s.towns[best.town].name + " commissioned " + best.kind,
        p,
        entry.id,
      );
    s.spans.push(best);
    s.event(s.towns[best.town].name + " planned a " + best.kind, p);
  }
  return best;
}
export function footOnly(s: Sim, p: number) {
  return (
    s.land.tiles[p] === 16 &&
    s.spans.some((v) => /footbridge|Rope/.test(v.kind) && v.deck.includes(p))
  );
}
function approach(s: Sim, a: Citizen, end: number) {
  const next = s.nav.step(a.p, end);
  if (next !== a.p || a.p === end) return next;
  const home = s.towns[a.town].p;
  return (
    s.nav.corridor(a.p, end)[1] ??
    (s.nav.corridor(home, end).length ? s.nav.step(a.p, home) : a.p)
  );
}
export function bridges(s: Sim, d: number) {
  if (s.cuts.length) {
    for (let i = 0; i < 8 && s.cuts.length; i++) {
      const b = plan(s, s.cuts.shift()!);
      if (b) s.cuts = s.cuts.filter((p) => !b.deck.includes(p));
    }
  }
  if (!s.spans.length) return;
  const crews = new Set(s.spans.map((b) => b.crew));
  for (const b of s.spans) {
    const t = s.towns[b.town];
    if (b.open) {
      if (s.tick % 600 < d) {
        const fee = b.cost * 0.04;
        if (t.budget >= fee && t.stock[b.resource] >= fee) {
          commission(t, fee, s.tick);
          t.stock[b.resource] -= fee;
          b.durability = 100;
        } else if ((b.durability -= 20) <= 0) {
          b.open = false;
          b.paid = false;
          b.progress = b.crew = 0;
          b.deck.forEach((p, i) => s.edit(p, b.bed[i], true));
          s.event(t.name + " closed a crossing for repairs", b.a);
        }
      }
      continue;
    }
    if (!b.paid) {
      if (t.budget < b.cost * 0.5 || t.stock[b.resource] < b.cost) continue;
      t.stock[b.resource] -= b.cost;
      t.budget -= b.cost * 0.5;
      post(t, s.tick, "Treasury", "Bridge fund", b.cost * 0.5, "Construction");
      b.paid = true;
    }
    const prior = s.index.get(b.crew);
    if (prior && !prior.frozen && prior.post < 0 && prior.id !== s.control.id)
      continue;
    crews.delete(b.crew);
    b.crew = 0;
    let score = -Infinity;
    for (const a of s.citizens) {
      if (
        s.journeys[a.id] ||
        a.age < 16 ||
        a.age >= 65 ||
        a.frozen ||
        a.post >= 0 ||
        a.id === s.control.id ||
        crews.has(a.id)
      )
        continue;
      const end = distance(s, a.p, b.a) < distance(s, a.p, b.b) ? b.a : b.b;
      const value =
        (a.job === 3 ? 12 : 0) + a.skill * 5 - distance(s, a.p, end);
      if (value > score && (a.p === end || approach(s, a, end) !== a.p)) {
        score = value;
        b.crew = a.id;
      }
    }
    if (b.crew) crews.add(b.crew);
  }
}
export function buildSpan(s: Sim, a: Citizen, d: number) {
  const b = s.spans.find((v) => v.crew === a.id);
  if (!b) return false;
  const end = distance(s, a.p, b.a) <= distance(s, a.p, b.b) ? b.a : b.b;
  const dest = b.open
    ? a.target === b.a || a.target === b.b
      ? a.target
      : b.b
    : end;
  a.task = b.open ? "Test crossing" : "Build crossing";
  a.reason = b.kind;
  a.target = dest;
  if (a.p !== dest) {
    const k = approach(s, a, dest);
    if (k === a.p) b.crew = 0;
    else {
      a.p = k;
      a.walk = 1;
      s.traffic[k] = Math.min(65535, s.traffic[k] + 1);
    }
  } else if (b.open) {
    b.crew = 0;
    s.remember(a, "Inspected " + b.kind);
  } else {
    a.walk = 0;
    b.progress = Math.min(
      1,
      b.progress + (d * (1 + a.skill)) / (10 + 3 * b.deck.length),
    );
    if (b.progress === 1) {
      b.open = true;
      b.durability = 100;
      a.money += b.cost * 0.5;
      post(
        s.towns[b.town],
        s.tick,
        "Bridge fund",
        a.id,
        b.cost * 0.5,
        "Bridge wages",
      );
      a.rep += 2;
      if (b.kind !== "Ferry")
        b.deck.forEach((p) => {
          s.edit(p, 16);
          s.land.routes[p] = b.route;
        });
      else b.crew = 0;
      a.target = end === b.a ? b.b : b.a;
      if (b.cause)
        b.cause = trace(s, a.name + " completed " + b.kind, b.a, b.cause);
      s.remember(a, "Completed " + b.kind);
      s.event(s.towns[b.town].name + " opened a " + b.kind, b.a);
    }
  }
  return true;
}
export function ferryRoute(s: Sim, from: number, to: number) {
  for (const b of s.spans) {
    if (!b.open || b.kind !== "Ferry") continue;
    for (const [a, z] of [
      [b.a, b.b],
      [b.b, b.a],
    ]) {
      const x = s.nav.corridor(from, a),
        y = s.nav.corridor(z, to);
      if (x.length && y.length)
        return [...x, ...(a === b.a ? b.deck : [...b.deck].reverse()), ...y];
    }
  }
  return [];
}

// Migration starts at the town gate. Keep a bounded path per traveller,
// rechecking its next edge against the live terrain on every step.
export type Journey = { to: number; path: number[]; at: number };
export function depart(s: Sim, a: Citizen, to: number) {
  if (s.journeys[a.id] || a.id === s.control.id || a.post >= 0) return false;
  const start = s.towns[a.town].p,
    dest = s.towns[to].p;
  const path = s.nav.corridor(start, dest);
  const route = path.length ? path : ferryRoute(s, start, dest);
  if (
    !route.length ||
    route.length > 2048 ||
    (a.p !== start && s.nav.step(a.p, start) === a.p)
  )
    return false;
  s.journeys[a.id] = { to, path: route, at: 0 };
  return true;
}
export function travel(s: Sim, a: Citizen, steps: number) {
  const trip = s.journeys[a.id];
  if (!trip) return false;
  const dest = s.towns[trip.to];
  const fail = () => {
    delete s.journeys[a.id];
    a.target = a.p;
    s.remember(a, "Migration route lost");
    return false;
  };
  a.task = "Migrate";
  a.reason = "Seeking a better life in " + dest.name;
  a.target = dest.p;
  for (let j = 0; j < Math.min(steps, 30); j++) {
    let next: number;
    if (a.p !== trip.path[trip.at]) {
      if (trip.at !== 0) return fail();
      next = s.nav.step(a.p, trip.path[0]);
      if (next === a.p) return fail();
    } else {
      next = trip.path[++trip.at];
      if (s.land.tiles[next] < 5) {
        const ferry = s.spans.find(
          (b) =>
            b.kind === "Ferry" &&
            b.open &&
            (b.a === a.p || b.b === a.p) &&
            b.deck.includes(next),
        );
        if (!ferry) return fail();
        trip.at += ferry.deck.length;
        next = trip.path[trip.at];
        if (next !== (a.p === ferry.a ? ferry.b : ferry.a)) return fail();
        a.account.moving = 7;
      } else if (a.account.ride && !footOnly(s, next)) {
        const t = s.towns[a.town];
        if (a.account.ride === 1 || t.stock[7] >= 0.01) {
          if (a.account.ride > 1) t.stock[7] -= 0.01;
          a.account.moving = a.account.ride;
        }
      }
      if (!(s.land.tiles[next] >= 15)) return fail();
    }
    a.walk = 1;
    a.p = next;
    s.traffic[next] = Math.min(65535, s.traffic[next] + 1);
    if (a.p === dest.p) {
      s.relocate(a, trip.to);
      a.home = -1;
      delete s.journeys[a.id];
      s.remember(a, "Migrated to " + dest.name);
      s.event(a.name + " arrived in " + dest.name + ".", dest.p);
      break;
    }
  }
  return true;
}
