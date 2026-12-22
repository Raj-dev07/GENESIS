import { post } from "./ledger";
import { collectWater } from "./services";
import { dialect, trace } from "./culture";
import { cell } from "./climate";
import { hash, clamp } from "./world";
import type { Sim, Town, Citizen } from "./sim";
import { road } from "./market";

export type Report = {
  p: number;
  kind: number;
  at: number;
  from: number;
  confidence: number;
};
export function fieldbook() {
  return {
    seen: [] as Report[],
    survey: -100,
    water: 75,
    temperature: 37,
    plan: "",
    visits: 0,
  };
}
export function band() {
  return {
    ...({} as { expedition?: import("./expansion").Expedition }),
    speakers: [] as number[],
    contacts: [] as number[],
    seeds: 0,
    cooperation: 0,
    village: false,
    mint: 0,
    cause: 0,
    labor: 0,
    water: 0,
    erosion: 0,
    failure: 0,
  };
}
// Walk a bounded ray. The target itself remains visible, even if opaque.
export function visible(s: Sim, p: number, q: number, r = 6) {
  const n = s.o.size,
    x = p % n,
    y = Math.floor(p / n),
    dx = (q % n) - x,
    dy = Math.floor(q / n) - y;
  if (dx * dx + dy * dy > r * r) return false;
  const len = Math.max(Math.abs(dx), Math.abs(dy));
  for (let j = 1; j < len; j++) {
    const h =
      s.land.tiles[
        Math.round(x + (j * dx) / len) + n * Math.round(y + (j * dy) / len)
      ];
    if (h === 11 || h === 13 || h === 7) return false;
  }
  return true;
}
function note(a: Citizen, v: Report) {
  const f = (a.mind.field ??= fieldbook());
  const old = f.seen.findIndex((x) => x.kind === v.kind);
  if (old >= 0) {
    if (f.seen[old].at >= v.at && f.seen[old].confidence >= v.confidence)
      return;
    f.seen.splice(old, 1);
  }
  f.seen.unshift(v);
  if (f.seen.length > 8) f.seen.pop();
}
export function survey(s: Sim, a: Citizen) {
  const f = (a.mind.field ??= fieldbook());
  if (f.survey + 10 > s.tick) return f;
  f.survey = s.tick;
  const n = s.o.size,
    p = a.p,
    range = s.weather === "Snow" || s.weather === "Rain" ? 3 : 6;
  // Rotate samples instead of tracing every tile in a disk for every agent.
  for (let j = 0; j < 13; j++) {
    const k = a.id * 7919 + s.tick * 23 + j * 47;
    const x = (p % n) + Math.floor(hash(k) * 13) - 6,
      y = Math.floor(p / n) + Math.floor(hash(k + 1) * 13) - 6;
    const q = j === 0 ? p : x + y * n;
    if (j && (x < 0 || y < 0 || x >= n || y >= n || !visible(s, p, q, range)))
      continue;
    const tile = s.land.tiles[q];
    const kind =
      tile < 5
        ? 4
        : s.land.ore[q]
          ? 20
          : tile === 7
            ? 7
            : s.land.soil[q] > 90 && tile !== 13
              ? 6
              : 0;
    if (kind) note(a, { kind, p: q, at: s.tick, from: 0, confidence: 1 });
  }
  return f;
}
export function convey(s: Sim, a: Citizen, b: Citizen) {
  const t = s.towns[a.town],
    v = t.band;
  if (!v) return;
  if (a.town !== b.town) {
    for (const [one, other] of [
      [a, b],
      [b, a],
    ]) {
      const local = s.towns[one.town],
        g = local.band;
      if (g && !g.contacts.includes(other.town)) {
        g.contacts.push(other.town);
        const msg =
          local.name + " met travelers from " + s.towns[other.town].name;
        s.event(msg, a.p);
        trace(s, msg, a.p);
        if (
          g.village &&
          s.towns[other.town].band?.village &&
          one === a &&
          local.stock[1] >= 6
        ) {
          local.stock[1] -= 6;
          road(s, local.p, s.towns[other.town].p);
        }
      }
    }
  }
  const lang = s.languages[a.town];
  if (!lang.name) {
    if (!v.speakers.includes(a.id)) v.speakers.push(a.id);
    if (v.speakers.length >= 5) {
      const words = dialect(s.o.seed + "-" + v.speakers.join("-"), a.town);
      words.name = words.name.replace(/zi/gi, "ze");
      Object.assign(lang, words);
      const msg = t.name + " agreed on shared signs · " + lang.name;
      v.cause = trace(s, msg, a.p);
      s.event(msg, a.p);
    }
  }
  v.cooperation += a.traits[1] + 0.2;
  const r = b.mind.field?.seen.find(
    (q) => q.at < s.tick && q.from !== a.id && q.confidence > 0.3,
  );
  if (!r || a.mind.mood.Trust < 30) return;
  const confidence = r.confidence * (0.6 + 0.003 * a.mind.mood.Trust);
  const error = hash(a.id + b.id * 17 + s.tick) > 0.7 + confidence * 0.3;
  const p = error && r.p % s.o.size > 0 ? r.p - 1 : r.p;
  note(a, { ...r, p, at: s.tick, from: b.id, confidence });
}
function announce(s: Sim, t: Town, msg: string, source: number) {
  s.event(msg, t.p);
  return trace(s, msg, t.p, source);
}
export function organize(s: Sim, t: Town, id: number, people: Citizen[]) {
  const v = t.band!;
  const l = t.stock,
    lang = s.languages[id];
  t.pop = people.length + t.extra;
  if (!t.pop) {
    s.checkTowns();
    return false;
  }
  if (
    !t.city.known[0] &&
    v.seeds >= 18 &&
    v.cooperation >= 5 &&
    s.land.soil[t.p] > 35
  ) {
    t.city.known[0] = true;
    v.cause = announce(
      s,
      t,
      t.name + " learned cultivation by tending wild seeds",
      v.cause,
    );
    (t.city.publications ??= t.city.known.map(() => 0))[0] = v.cause;
  }
  if (
    !v.village &&
    lang.name &&
    t.pop >= 6 &&
    v.cooperation >= 12 &&
    l[0] >= 3 &&
    l[1] >= 2 &&
    l[2] >= 4 &&
    s.build(id, 0)
  ) {
    l[0] -= 3;
    l[1] -= 2;
    l[2] -= 4;
    v.village = true;
    t.level = "Village";
    const name = lang.name[0].toUpperCase() + lang.name.slice(1);
    t.name = s.towns.some((other) => other !== t && other.name === name)
      ? name + " " + (id + 1)
      : name;
    s.edit(t.p, 15);
    for (const a of people) {
      a.job = Math.floor((a.traits.indexOf(Math.max(...a.traits)) + a.id) % 7);
      a.belief = a.traits[1] > a.traits[2] ? "Commons" : "Enterprise";
    }
    v.cause = announce(
      s,
      t,
      t.name + " founded a village with pooled timber, stone and meals",
      v.cause,
    );
  }
  if (
    v.village &&
    !v.mint &&
    t.counts[2] &&
    l[2] > t.pop &&
    v.cooperation >= 30
  ) {
    const issue = Math.floor(Math.min(l[2], t.pop * 6));
    v.mint = issue;
    t.budget += issue;
    post(t, s.tick, "Mint", "Treasury", issue, "Issuance");
    t.tax = 0.08;
    v.cause = announce(
      s,
      t,
      t.name + " adopted " + issue + " units of grain-backed currency",
      v.cause,
    );
  }
  return v.village && !!v.mint;
}
export function forage(s: Sim, a: Citizen, t: Town, d: number) {
  const v = t.band!,
    soil = s.land.soil[a.p],
    tile = s.land.tiles[a.p];
  if (tile < 5 || tile === 13 || tile === 14 || soil < 25) return;
  const water = cell(s, a.p).water;
  const yieldValue = Math.min(
    soil / 10,
    (0.15 + soil / 300) *
      Math.min(d, 10) *
      (s.weather === "Drought" ? 0.04 : 1) *
      (0.45 + water / 90),
  );
  t.stock[2] += yieldValue;
  s.land.soil[a.p] = Math.max(0, soil - Math.ceil(yieldValue));
  collectWater(t, yieldValue * 0.65);
  v.seeds += yieldValue * (a.intellect + a.traits[3]) * 0.3;
  a.skill = clamp(a.skill + d * 0.001);
}
type Offer = (score: number, task: string, p: number, why: string) => void;
export function pioneer(s: Sim, a: Citizen, t: Town, offer: Offer) {
  const v = t.band!,
    f = survey(s, a);
  if (v.expedition?.ids.includes(a.id)) {
    f.plan = "Establish a new community";
    offer(
      126,
      "Explore",
      v.expedition.target,
      "Travel with the settlement party",
    );
  }
  const timber = t.stock[0] < 6,
    stone = t.stock[1] < 5;
  for (let i = f.seen.length - 1; i >= 0; i--) {
    const r = f.seen[i];
    if (r.at + 500 < s.tick) {
      f.seen.splice(i, 1);
      continue;
    }
    if (r.kind === 4 || !visible(s, a.p, r.p, 4)) continue;
    const invalid =
      r.kind === 7
        ? s.land.tiles[r.p] !== 7
        : r.kind === 20
          ? !s.land.ore[r.p]
          : s.land.soil[r.p] < 25;
    if (invalid) {
      if (r.from)
        a.mind.opinion[r.from] = Math.max(
          -100,
          (a.mind.opinion[r.from] ?? 0) - 4,
        );
      f.seen.splice(i, 1);
    }
  }
  const source = (kind: number) => f.seen.find((r) => r.kind === kind);
  const forest = source(7),
    mine = source(20),
    crop = source(6);
  const hungry = t.stock[2] < t.pop * 1.4;
  const trail = s.find(a.p, v.village ? 10 : 5);
  f.plan = hungry
    ? "Secure food"
    : timber
      ? "Find timber for shelter"
      : stone
        ? "Locate a mineral seam"
        : !v.village
          ? "Gather to build"
          : "Support the village";
  offer(
    45 + a.traits[3] * 25,
    "Explore",
    trail,
    "Survey beyond familiar ground",
  );
  if (a.age < 16 || a.age >= 65) {
    if (v.village) offer(70, "Study", t.p, "Learn from the community");
    return;
  }
  const job = v.village ? a.job : a.id % 7;
  if (!t.city.known[0] || !v.village) {
    const fertile = s.land.soil[a.p] >= 65 && s.land.tiles[a.p] !== 14;
    if (fertile || crop)
      offer(
        (hungry ? 95 : 42) + (job === 0 ? 32 : 0),
        "Forage",
        fertile ? a.p : crop!.p,
        "Collect edible plants and seed",
      );
  } else if (job === 0 || hungry)
    offer(hungry ? 103 : 74, "Harvest", t.farm, "Cultivate known fields");
  if (forest && timber)
    offer(
      (job === 1 ? 109 : 77) * forest.confidence,
      "Log",
      forest.p,
      "Known grove for construction",
    );
  if (mine && (stone || job === 2 || t.stock[4] < 6))
    offer(
      (job === 2 ? 112 : stone ? 75 : 45) * mine.confidence,
      "Mine",
      mine.p,
      "Work a reported mineral seam",
    );
  if (!v.village || !v.mint)
    offer(59 + a.traits[1] * 29, "Socialize", t.p, "Coordinate shared work");
  if (v.village) {
    if (!timber && !stone && job === 3)
      offer(90, "Build", t.p, "Contribute labor to the settlement");
    if (job === 4 || a.intellect > 0.88)
      offer(72 + a.creativity * 11, "Study", t.p, "Investigate and teach");
    if (job === 5 && v.mint) offer(75, "Trade", t.p, "Meet buyers");
    if (job === 6 && t.era >= 4) offer(79, "Engineer", t.p, "Run the workshop");
  }
  if (a.hunger > 60 && t.stock[2] < 1 && s.land.soil[a.p] > 35)
    offer(170, "Forage", a.p, "Find a meal before returning");
}
export function metabolism(s: Sim, a: Citizen, t: Town, d: number) {
  const f = (a.mind.field ??= fieldbook()),
    air = cell(s, a.p);
  f.temperature =
    37 + clamp(air.temp - 18, -50, 50) * (a.home === a.p ? 0.012 : 0.038);
  f.water = Math.max(
    0,
    f.water - d * (0.4 + Math.max(0, air.temp - 25) * 0.018) * s.o.difficulty,
  );
  if (
    f.water < 55 &&
    t.stock[3] >= 1 &&
    (a.p === t.p || a.home === a.p || t.city.water)
  ) {
    t.stock[3]--;
    f.water = Math.min(100, f.water + 45);
  }
  if (f.water < 55 && air.water >= 1 && s.weather !== "Drought") {
    air.water -= 0.05;
    f.water += 20;
  }
  if (!a.immortal && f.water < 1) a.health = Math.max(0, a.health - d * 0.45);
}

// Initial pooling is local. A line of people can link two foraging groups,
// but a nearby stranger on the other bank cannot contribute their inventory.
export function gatherings(s: Sim, sites: number[]) {
  const n = s.o.size;
  function reaches(p: number, q: number) {
    if (!visible(s, p, q, 6)) return false;
    const dx = (q % n) - (p % n),
      dy = Math.floor(q / n) - Math.floor(p / n);
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    let last = p;
    const dry = (k: number) => s.land.tiles[k] >= 5 && s.land.tiles[k] !== 13;
    for (let i = 1; i <= steps; i++) {
      const next =
        p + Math.round((i * dx) / steps) + n * Math.round((i * dy) / steps);
      if (!dry(next)) return false;
      if (
        Math.abs(next - last) !== 1 &&
        Math.abs(next - last) !== n &&
        !dry(last + Math.sign(dx)) &&
        !dry(last + Math.sign(dy) * n)
      )
        return false;
      last = next;
    }
    return true;
  }
  const membership = sites.map(() => -1),
    centers: number[] = [];
  for (let i = 0; i < sites.length; i++) {
    if (membership[i] >= 0) continue;
    const group = [i];
    membership[i] = centers.length;
    for (const j of group)
      for (let k = i + 1; k < sites.length; k++)
        if (membership[k] < 0 && reaches(sites[j], sites[k])) {
          membership[k] = centers.length;
          group.push(k);
        }
    // Use a real occupied tile near the group center, favoring fertile land.
    let best = -Infinity,
      center = sites[i];
    for (const j of group) {
      const p = sites[j];
      let score = (s.land.soil[p] * group.length) / 16;
      for (const k of group) {
        const q = sites[k];
        score -=
          Math.abs((p % n) - (q % n)) +
          Math.abs(Math.floor(p / n) - Math.floor(q / n));
      }
      if (score > best) {
        center = p;
        best = score;
      }
    }
    centers.push(center);
  }
  return { membership, centers };
}
export function gatherFounders(s: Sim) {
  const n = s.o.size,
    zones: number[] = [],
    sites: number[] = [];
  const start = (n / 2) * (n + 1);
  // Habitat patches only bias spawning. They do not define membership.
  for (let i = 0; i < 2; i++) {
    const p = s.find(
      start,
      i ? Math.min(n * 0.37, 40) : 10,
      (k) =>
        [6, 8].includes(s.land.tiles[k]) &&
        zones.every(
          (q) =>
            Math.hypot(
              (q % n) - (k % n),
              Math.floor(q / n) - Math.floor(k / n),
            ) > 20,
        ),
    );
    zones.push(p);
  }
  for (let i = 0; i < 100; i++) {
    const p = s.find(zones[i % zones.length], 5);
    sites.push(p);
  }
  return { ...gatherings(s, sites), sites };
}
