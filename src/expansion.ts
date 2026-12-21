import { trace } from "./culture";
import { dist, type Citizen, type Town, type Sim } from "./sim";
import { band } from "./frontier";
import { initializeDistricts } from "./population";

export type Expedition = {
  target: number;
  ids: number[];
  until: number;
  cause: number;
};
// A party can only propose land a scout has actually seen. Families travel
// together, retain their personal balances and establish contact with home.
export function expand(
  s: Sim,
  t: Town,
  id: number,
  people: Citizen[],
  days: number,
) {
  const v = t.band;
  if (!v?.mint || !v.village) return;
  const n = s.o.size;
  const free = (p: number) =>
    [6, 8].includes(s.land.tiles[p]) &&
    s.land.soil[p] > 75 &&
    !s.houses.some((h) => h.p === p) &&
    s.towns.every((b) => dist(b.p, p, n) >= 13);
  const eligible = (a: Citizen) =>
    a.town === id &&
    !a.frozen &&
    a.health > 0 &&
    a.post < 0 &&
    a.id !== t.leader &&
    !s.journeys[a.id] &&
    a.id !== s.control.id &&
    a.account.property < 0 &&
    !a.business;
  const party = v.expedition;
  if (party) {
    const group = people.filter((a) => party.ids.includes(a.id));
    if (
      s.tick >= party.until ||
      s.towns.length >= 12 ||
      !free(party.target) ||
      group.length !== party.ids.length ||
      group.some(
        (a) =>
          !eligible(a) ||
          (a.partner && !party.ids.includes(a.partner)) ||
          a.children.some((k) => {
            const b = s.index.get(k);
            return b && b.age < 16 && !party.ids.includes(k);
          }),
      )
    ) {
      delete v.expedition;
      trace(
        s,
        t.name + " settlers abandoned their route",
        party.target,
        party.cause,
      );
      return;
    }
    if (group.some((a) => dist(a.p, party.target, n) > 2)) return;
    const cargo = [4, 3, group.length * 2, group.length];
    if (cargo.some((x, i) => t.stock[i] < x)) return;
    const other = s.settle(party.target, true),
      dest = s.towns[other];
    dest.band = band();
    dest.band.contacts.push(id);
    v.contacts.push(other);
    dest.name = t.name + " Reach " + other;
    const lang = s.languages[other];
    lang.water = s.languages[id].water;
    lang.greeting = s.languages[id].greeting;
    dest.city.known = t.city.known.map(
      (k, i) =>
        k && (i === 0 || group.some((a) => a.education > 0.65 && a.job === 4)),
    );
    if (t.city.publications)
      dest.city.publications = dest.city.known.map((k, i) =>
        k ? t.city.publications![i] : 0,
      );
    dest.band.cooperation = group.reduce((x, a) => x + 2 + a.traits[1], 0);
    for (const [i, x] of cargo.entries()) {
      t.stock[i] -= x;
      dest.stock[i] += x;
    }
    for (const a of group) {
      s.relocate(a, other);
      a.home = -1;
      a.account.boss = 0;
      a.task = "Explore";
      a.target = dest.p;
      s.remember(a, "Left " + t.name + " to settle new land");
    }
    s.scan(dest);
    initializeDistricts(s, other);
    const msg =
      group.length +
      " settlers from " +
      t.name +
      " established an independent camp";
    dest.band.cause = trace(s, msg, dest.p, party.cause);
    s.event(msg, dest.p);
    delete v.expedition;
    return;
  }
  if (
    s.towns.length >= 12 ||
    s.tick % 600 >= days * 10 ||
    people.length < 36 ||
    (t.approval > 42 &&
      !t.crisis &&
      people.filter((a) => a.home < 0).length < people.length / 4)
  )
    return;
  const willing = people.filter(
    (a) =>
      eligible(a) &&
      a.age >= 18 &&
      a.age < 55 &&
      (a.home < 0 || a.happy < 55 || a.traits[3] > 0.7),
  );
  for (const a of willing) {
    const r = a.mind.field?.seen.find(
      (r) =>
        r.kind === 6 &&
        r.confidence >= 0.65 &&
        s.tick - r.at < 500 &&
        free(r.p),
    );
    if (!r) continue;
    const ids = new Set<number>();
    for (const b of [a, ...willing]) {
      if (
        ids.has(b.id) ||
        (dist(a.p, b.p, n) > 14 && !a.friends.includes(b.id))
      )
        continue;
      const mate = s.index.get(b.partner);
      const family = [b, ...(mate ? [mate] : [])];
      for (const parent of [...family])
        for (const k of parent.children) {
          const child = s.index.get(k);
          if (child && child.age < 16) family.push(child);
        }
      if (
        !family.every(
          (c) => eligible(c) && (c.p === r.p || s.nav.step(c.p, r.p) !== c.p),
        )
      )
        continue;
      for (const c of family) ids.add(c.id);
      if (ids.size >= 8) break;
    }
    if (ids.size < 6 || ids.size > people.length / 2 || !ids.has(a.id))
      continue;
    const msg =
      t.name +
      " · " +
      a.name +
      " recruited settlers after " +
      (t.crisis
        ? "food shortages"
        : t.approval <= 42
          ? "political unrest"
          : "a housing shortage");
    const cause = trace(
      s,
      msg,
      r.p,
      t.crisis ? t.city.works?.shortage : undefined,
    );
    s.event(msg, r.p);
    v.expedition = { target: r.p, ids: [...ids], until: s.tick + 300, cause };
    return;
  }
}
