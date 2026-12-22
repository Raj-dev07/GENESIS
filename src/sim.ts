import { wear, returnVehicle } from "./dealer";
import { post, sample } from "./ledger";
import { expand } from "./expansion";
import { skyAt } from "./planet";
import {
  band,
  fieldbook,
  gatherFounders,
  metabolism,
  organize,
  pioneer,
  forage,
} from "./frontier";
import { compactArchive } from "./archive";
import { initializeDistricts, burn, type District } from "./population";
import { evolvePlanets } from "./galaxy";
import { compute, type Virtual } from "./universe";
import { dialect, trace, dream, tradition, type Cause } from "./culture";
import { identity, room, survival } from "./human";
import {
  travel,
  type Journey,
  footOnly,
  cut,
  bridges,
  buildSpan,
  type Span,
} from "./bridges";
import { clock } from "./clock";
import { agency, planets, orbit } from "./space";
import { move } from "./citizen";
import { climate, cell } from "./climate";
import { account, civic, transit, district, type Trip } from "./industry";
import { mind, recall, reflect, preference, talk } from "./mind";
import { relay } from "./digital";
import { assembly, environment, govern } from "./society";
import { market, work, road } from "./market";
import { clamp, defaults, generate, hash, key, type Options } from "./world";
import { Navigation } from "./path";
import { traits } from "./world";
export { traits };
export const jobs = [
  "Farmer",
  "Forester",
  "Miner",
  "Builder",
  "Scholar",
  "Merchant",
  "Engineer",
  "Unemployed",
];
export const resources = [
  "Wood",
  "Stone",
  "Food",
  "Water",
  "Iron",
  "Coal",
  "Gold",
  "Oil",
  "Electricity",
  "Goods",
  "Steel",
  "Vehicles",
];
const tasks = ["Harvest", "Log", "Mine", "Build", "Study", "Trade", "Engineer"];
export const places = [
  "House",
  "Farm",
  "Market",
  "School",
  "Hospital",
  "Factory",
  "University",
  "Power station",
  "Skyscraper",
  "Laboratory",
  "Refinery",
  "Waterworks",
  "Waste plant",
  "Park",
  "Transit hub",
  "Rail terminal",
  "Harbor",
  "Airport",
  "Internet exchange",
  "Shopping center",
];
export const seasons = ["Spring", "Summer", "Autumn", "Winter"];
export function birthChance(days: number) {
  return 1 - Math.pow(0.97, days / 3);
}
export const date = (tick: number) =>
  "Year " +
  (1 + Math.floor(tick / 1200)) +
  " · " +
  seasons[Math.floor(tick / 300) % 4] +
  " · " +
  "Month " +
  (1 + (Math.floor(tick / 100) % 12)) +
  " · Day " +
  (1 + (Math.floor(tick / 10) % 10));
export const dist = (a: number, b: number, n: number) =>
  Math.hypot((a % n) - (b % n), ((a / n) | 0) - ((b / n) | 0));
export function person(
  id: number,
  p: number,
  town: number,
  age: number,
  r: () => number,
) {
  const name =
    [
      "Ada",
      "Mira",
      "Bo",
      "Cai",
      "Anya",
      "Finn",
      "Yara",
      "Kai",
      "Sol",
      "Eli",
      "Rin",
      "Oren",
      "Ivo",
      "Luna",
      "Nia",
      "Ari",
    ][(r() * 16) | 0] +
    " " +
    [
      "Dawn",
      "Brook",
      "Vale",
      "Moss",
      "Storm",
      "Reed",
      "Quill",
      "Hill",
      "Shore",
      "Moon",
      "Fox",
      "Ash",
    ][(r() * 12) | 0];
  return {
    id,
    name,
    p,
    town,
    age,
    post: -1,
    mind: mind(id),
    account: account(),
    look: (r() * 12) | 0,
    parents: [] as number[],
    children: [] as number[],
    partner: 0,
    home: -1,
    job: id % 8,
    money: 8 + r() * 28,
    food: 1,
    goods: 0,
    health: 100,
    energy: 50 + r() * 50,
    hunger: r() * 50,
    happy: 70,
    intellect: r(),
    creativity: r(),
    strength: r(),
    traits: traits.map(() => r()),
    skill: r(),
    education: age > 16 ? r() : 0,
    history: [] as string[],
    friends: [] as number[],
    goal: "Find a home",
    belief: r() > 0.5 ? "Commons" : "Enterprise",
    rep: 0,
    task: "Explore",
    reason: "New surroundings",
    target: p,
    frozen: false,
    immortal: false,
    business: false,
    lastBirth: -10000,
    scared: 0,
    limit: 68 + 25 * r(),
    walk: 0,
  };
}
export type Citizen = ReturnType<typeof person>;
function town(p: number, o: Options, id: number) {
  return {
    p,
    ...({} as { band?: ReturnType<typeof band> }),
    agency: agency(),
    space: false,
    city: civic(o.era),
    name:
      ["Haven", "Willow", "Highmere", "Sunward", "Rivergate", "Alder"][id % 6] +
      (id > 5 ? " " + id : ""),
    stock: [40, 35, 80, 80, 10, 10, 4, 5, 0, 3, 0, 0].map((v) => v * o.stock),
    prices: resources.map(() => 1),
    era: o.era,
    science: 0,
    budget: 100,
    tax: 0.1,
    approval: 70,
    pollution: 0,
    leader: 0,
    rule: "Tribal council",
    policy: "Commons",
    relations: "Neutral",
    pop: 0,
    extra: 0,
    output: 0,
    gdp: 0,
    inflation: 0,
    crisis: false,
    level: "Village",
    sites: [] as number[],
    counts: places.map(() => 0),
    forest: p,
    mine: p,
    farm: p,
    water: p,
    trail: p,
    fallen: false,
  };
}
export type Town = ReturnType<typeof town>;
export type Building = { p: number; town: number; type: number; start: number };
export class Sim {
  journeys: Record<number, Journey> = {};
  depth = 0;
  virtual: Virtual | null = null;
  sequence = 0;
  causes: Cause[] = [];
  languages: ReturnType<typeof dialect>[] = [];
  player = 0;
  lives: Record<number, ReturnType<typeof identity>> = {};
  homes: Record<number, ReturnType<typeof room>> = {};
  drops: Record<number, number> = {};
  clock = clock();
  cuts: number[] = [];
  spans: Span[] = [];
  o: Options;
  land;
  nav: Navigation;
  traffic;
  planets: ReturnType<typeof planets>;
  branch = "Origin";
  retention = 6;
  news: { p: number; text: string; tick: number }[] = [];
  control: {
    id: number;
    dx: number;
    dy: number;
    drive: boolean;
    destination?: number;
  } = { id: 0, dx: 0, dy: 0, drive: false };
  zones: { name: string; p: number; r: number; end: number }[] = [];
  trips: Trip[] = [];
  tick = 0;
  rng: number;
  next = 1;
  citizens: Citizen[] = [];
  archive: Citizen[] = [];
  towns: Town[] = [];
  houses: Building[] = [];
  reserves: Record<number, number> = {};
  eventCount = 0;
  events: string[] = [];
  population: number[] = [];
  bookmarks: { name: string; p: number; id: number }[] = [];
  births = 0;
  deaths = 0;
  disasterDeaths = 0;
  districts: Record<number, District[]> = {};
  life = 0;
  weather = "Clear";
  until = 0;
  fires: number[] = [];
  lineages: { name: string; parent: string; p: number; tick: number }[] = [];
  animals: {
    p: number;
    k: number;
    energy: number;
    adapt?: number;
    generation?: number;
    species?: string;
    ancestor?: number;
    niche?: number;
    split?: number;
  }[] = [];
  dirty = new Set<number>();
  index = new Map<number, Citizen>();
  near = new Map<number, Citizen[]>();
  // Never serialize transient spatial data or retain the occupants of a bucket.
  #freeCells: Citizen[][] = [];
  private clearCells() {
    for (const group of this.near.values()) {
      group.length = 0;
      this.#freeCells.push(group);
    }
    this.near.clear();
  }
  focus = -1;
  air: ReturnType<typeof climate>;
  warming = 0;
  seaRise = 0;
  constructor(o: Options = defaults, empty = false) {
    if (o.beginning)
      o = {
        ...o,
        population: 100,
        limit: Math.max(o.limit, 100),
        era: 0,
        stock: 0,
      };
    this.o = { ...o };
    this.air = climate(o.size);
    this.planets = planets(o.seed);
    this.rng = key(o.seed);
    this.land = generate(o);
    this.nav = new Navigation(o.size, this.land.tiles);
    this.traffic = new Uint16Array(o.size ** 2);
    if (empty) return;
    const n = o.size,
      founders = o.beginning ? gatherFounders(this) : undefined,
      count =
        founders?.centers.length ??
        Math.min(5, Math.max(1, Math.ceil(o.population / 90)));
    for (let i = 0; i < count; i++) {
      const p =
        founders?.centers[i] ??
        this.find(
          (n / 2) * (n + 1),
          i ? Math.min(n * 0.37, 40) : 10,
          (k) =>
            [6, 8].includes(this.land.tiles[k]) &&
            this.towns.every((t) => dist(t.p, k, n) > 20),
        );
      if (o.beginning) {
        const t = town(p, o, i);
        t.band = band();
        t.budget = t.tax = 0;
        t.city.known.fill(false);
        t.level = "Unsettled";
        t.rule = t.policy = "None";
        t.name = "Wanderers " + (i + 1);
        this.towns.push(t);
        this.languages.push({
          name: "",
          greeting: "",
          sky: "",
          water: "",
          shrine: -1,
          rites: 0,
          reverse: false,
        });
      } else this.settle(p);
    }
    for (let i = 0; i < Math.min(1200, o.population); i++) {
      const t = founders?.membership[i] ?? i % count;
      const a = this.spawn(
        t,
        founders?.sites[i] ?? this.find(this.towns[t].p, 6),
        16 + this.rand() * 33,
      );
      if (!o.beginning) a.job = Math.floor(i / count) % 8;
    }
    for (let i = 0; i < count; i++) {
      const t = this.towns[i];
      t.extra = Math.max(
        0,
        Math.floor((o.population - 1200 + count - 1 - i) / count),
      );
      t.pop += t.extra;
      initializeDistricts(this, i);
      this.scan(t);
    }
    for (let i = 0; i < Math.min(500, n); i++) {
      let p = (this.rand() * n * n) | 0;
      this.animals.push({
        p,
        k: this.land.tiles[p] < 5 ? 3 : i % 7 === 0 ? 1 : i % 3 === 0 ? 2 : 0,
        energy: 60,
      });
    }
  }
  rand = () => hash(++this.rng);
  event(s: string, p?: number) {
    const mentions = (t: Town) => {
      for (
        let at = s.indexOf(t.name);
        at >= 0;
        at = s.indexOf(t.name, at + 1)
      ) {
        // A longer generated name may start with this one (Haven 6).
        if (
          !this.towns.some(
            (other) =>
              other.name.length > t.name.length &&
              other.name.startsWith(t.name) &&
              s.startsWith(other.name, at),
          )
        )
          return true;
      }
      return false;
    };
    const location = p ?? this.towns.find(mentions)?.p ?? this.towns[0]?.p;
    if (location !== undefined) {
      this.news.push({ tick: this.tick, text: s, p: location });
      if (this.news.length > 240) this.news.shift();
    }
    this.eventCount++;
    this.events.push(date(this.tick) + " — " + s);
    for (const t of this.towns)
      if (mentions(t)) {
        t.city.log.unshift(this.events.at(-1)!);
        if (t.city.log.length > 16) t.city.log.pop();
      }
    if (this.events.length > 2000) this.events.splice(0, 100);
  }
  remember(a: Citizen, s: string) {
    const bad = /Caught|Lost|Died|fled|Displaced/.test(s);
    recall(a, s, this.tick, bad ? -1 : 1, bad ? 9 : 6);
    if (a.history.length >= 64) a.history.splice(1, 1);
    a.history.push(date(this.tick) + " — " + s);
  }
  find(
    p: number,
    r: number,
    check = (k: number) => this.land.tiles[k] >= 5 && this.land.tiles[k] !== 13,
  ) {
    const n = this.o.size;
    for (let j = 0; j < 90; j++) {
      let x = (p % n) + Math.floor(this.rand() * (2 * r + 1)) - Math.floor(r),
        y =
          ((p / n) | 0) + Math.floor(this.rand() * (2 * r + 1)) - Math.floor(r);
      if (x >= 0 && y >= 0 && x < n && y < n && check(x + y * n))
        return x + y * n;
    }
    return p;
  }
  edit(p: number, t: number, repairing = false) {
    if (this.land.tiles[p] === t) return;
    if (
      this.land.tiles[p] < 5 !== t < 5 ||
      t === 13 ||
      this.land.tiles[p] === 13
    )
      this.nav.fields.clear();
    if (
      this.land.tiles[p] >= 15 ||
      t >= 15 ||
      this.land.tiles[p] < 5 !== t < 5
    ) {
      this.nav.corridors.clear();
      this.land.routes[p] = 0;
    }
    const old = this.land.tiles[p];
    this.land.tiles[p] = t;
    if (old !== t && (old >= 15 || t >= 15))
      for (const town of this.towns)
        if (town.city.works) town.city.works.stale = true;
    if (
      !repairing &&
      ((old >= 15 && t < 5) ||
        (old === 16 && t !== 16) ||
        (t !== 16 &&
          old < 5 &&
          t >= 5 &&
          this.spans.some((b) => b.deck.includes(p))))
    )
      cut(this, p);
    this.dirty.add(p);
  }
  settle(p: number, camp = false) {
    const id = this.towns.length,
      t = town(p, this.o, id);
    this.towns.push(t);
    this.languages.push(dialect(this.o.seed, id));
    if (camp) {
      t.stock.fill(0);
      t.budget = t.tax = 0;
      t.city.known.fill(false);
      t.level = "Camp";
      t.rule = t.policy = "None";
      return id;
    }
    this.edit(p, 15);
    for (let j = 0; j < 5; j++) this.build(id, j === 0 ? 1 : 0, true);
    if (id)
      road(
        this,
        this.towns[id - 1].p,
        p,
        !this.citizens.length && this.tick === 0,
      );
    this.event(t.name + " was founded.");
    return id;
  }
  build(id: number, type: number, initial = false) {
    const t = this.towns[id],
      n = this.o.size;
    const zone = district(type);
    const offset =
      zone === "Residential"
        ? -3
        : zone === "Industrial"
          ? 5
          : zone === "Agricultural"
            ? 3 * n
            : zone === "Commercial"
              ? -2 * n
              : 0;
    const anchor =
      !initial &&
      t.era >= 6 &&
      dist(t.p, t.p + offset, n) <= 5 &&
      t.p + offset > 0 &&
      t.p + offset < n * n
        ? t.p + offset
        : t.p;
    const p = this.find(
      anchor,
      4 + Math.floor(Math.sqrt(t.sites.length)),
      (k) =>
        [5, 6, 7, 8, 10, 12].includes(this.land.tiles[k]) &&
        !this.homes[k] &&
        this.houses.every((h) => dist(h.p, k, n) > 1.6),
    );
    if (p === t.p || p === anchor) return false;
    if (!t.counts[type] && !initial)
      this.event(t.name + " completed its first " + places[type] + ".", p);
    if (t.city.works) t.city.works.stale = true;
    t.counts[type]++;
    t.sites.push(p);
    this.houses.push({ p, town: id, type, start: initial ? -100 : this.tick });
    this.edit(p, type === 1 ? 8 : 6);
    return true;
  }
  spawn(id: number, p: number, age = 0, parent?: Citizen) {
    const a = person(this.next++, p, id, age, this.rand);
    a.home = this.home(id);
    const v = this.towns[id].band;
    if (v) {
      a.mind.field = fieldbook();
      if (!v.mint) {
        a.money = a.education = 0;
        a.job = 7;
        a.belief = "Undecided";
        a.mind.group = "Foragers";
      }
      if (parent?.mind.field)
        a.mind.field.seen = parent.mind.field.seen.slice(0, 3).map((r) => ({
          ...r,
          from: parent.id,
          confidence: r.confidence * 0.8,
        }));
    }
    if (parent) {
      const b = this.index.get(parent.partner) ?? parent;
      a.parents = b === parent ? [parent.id] : [parent.id, b.id];
      a.home = parent.home;
      a.money = a.food = 0;
      a.traits = a.traits.map(
        (v, i) => (parent.traits[i] + b.traits[i] + v) / 3,
      );
      a.intellect = (a.intellect + b.intellect + parent.intellect) / 3;
      a.education = parent.education * 0.12;
      a.mind.genes = a.mind.genes.map((g, i) =>
        clamp(
          (parent.mind.genes[i] + b.mind.genes[i]) * 0.5 + (g - 0.5) * 0.16,
        ),
      );
      a.look = (a.id % 2 ? parent : b).look;
      a.strength = (parent.strength + b.strength + a.strength) / 3;
      a.mind.skills = parent.mind.skills.map((v) => v * 0.18);
      a.mind.group = parent.mind.group;
      for (const u of new Set([parent, b])) {
        u.children.push(a.id);
        u.lastBirth = this.tick;
        this.remember(u, "Welcomed " + a.name);
      }
      const origin = parent.mind.psyche?.source || b.mind.psyche?.source;
      if (origin)
        trace(
          this,
          a.name + " born to " + parent.name + " and " + b.name,
          a.p,
          origin,
          [b.mind.psyche?.source ?? 0],
        );
      this.births++;
      if (this.births === 1)
        this.event(
          a.name +
            " became the first child born in " +
            this.towns[id].name +
            ".",
        );
    }
    this.remember(
      a,
      parent
        ? "Born in " + this.towns[id].name
        : "Arrived in " + this.towns[id].name,
    );
    this.index.set(a.id, a);
    this.citizens.push(a);
    // Births are committed to the local census by market at the end
    // of this daily step. All agents make decisions on the same census.
    if (!parent) this.towns[id].pop++;
    this.towns[id].fallen = false;
    return a;
  }
  home(id: number) {
    // A full settlement may get hundreds of requests each day. Stop counting
    // at capacity and keep the deterministic house order without filter arrays.
    const counts = this.towns[id].counts;
    let beds = counts[0] * 5 + counts[8] * 35;
    if (!beds) return -1;
    for (const a of this.citizens)
      if (a.town === id && a.home >= 0 && --beds <= 0) return -1;
    let homes = 0;
    for (const h of this.houses)
      if (h.town === id && (h.type === 0 || h.type === 8)) homes++;
    if (!homes) return -1;
    let index = this.next % homes;
    for (const h of this.houses)
      if (h.town === id && (h.type === 0 || h.type === 8) && index-- === 0)
        return h.p;
    return -1;
  }
  scan(t: Town) {
    const L = this.land;
    t.forest = this.find(t.p, 10, (k) => L.tiles[k] === 7);
    t.mine = this.find(t.p, 12, (k) => L.tiles[k] >= 5 && !!L.ore[k]);
    t.farm =
      this.houses.find((h) => h.type === 1 && t.sites.includes(h.p))?.p ?? t.p;
    t.water = this.find(
      t.p,
      12,
      (k) =>
        L.tiles[k] >= 5 &&
        [1, -1, this.o.size, -this.o.size].some((d) => L.tiles[k + d] < 5),
    );
    t.trail = this.find(t.p, 11);
  }
  // Build once per movement pass. Local construction can append a new
  // destination during a pass. Standalone choices read the buildings directly.
  #markets: number[] = [];
  #schools: number[] = [];
  #scanned = -1;
  #destination(town: number, type: 2 | 3, fallback: number) {
    if (this.#scanned < 0) {
      for (const b of this.houses)
        if (b.town === town && b.type === type) return b.p;
      return fallback;
    }
    while (this.#scanned < this.houses.length) {
      const b = this.houses[this.#scanned++];
      if (b.type === 2) this.#markets[b.town] ??= b.p;
      if (b.type === 3) this.#schools[b.town] ??= b.p;
    }
    return (type === 2 ? this.#markets : this.#schools)[town] ?? fallback;
  }
  // Offers are synchronous, and each world owns its own temporary selector.
  #choosing?: Citizen;
  #best = -Infinity;
  #offer = (v: number, name: string, p: number, why: string) => {
    const a = this.#choosing!,
      scores = a.mind.scores;
    v += preference(a, this, name, p);
    scores[name] = Math.max(scores[name] ?? -Infinity, v);
    if (v > this.#best) {
      this.#best = v;
      a.task = name;
      a.target = p;
      a.reason = why;
    }
  };
  choose(a: Citizen, t: Town) {
    const [amb, kind, greed, curious, loyal, courage, lazy, anger] = a.traits;
    const market = this.#destination(a.town, 2, t.p);
    const child = a.age < 16,
      retired = a.age >= 65;
    const m = a.mind,
      old = a.task;
    m.scores = {};
    this.#best = -Infinity;
    this.#choosing = a;
    const offer = this.#offer;
    a.goal =
      a.home < 0
        ? "Secure housing"
        : child
          ? "Get an education"
          : amb > 0.7
            ? "Lead the settlement"
            : greed > 0.55
              ? "Accumulate wealth"
              : !a.partner
                ? "Find a partner"
                : "Support family";
    offer(
      a.hunger * 1.6,
      "Eat",
      a.food ? a.p : market,
      a.food ? "Hungry, carrying food" : "Need food from market",
    );
    if (
      t.band &&
      a.energy < 72 &&
      skyAt(this.o, a.p, this.tick * 8640, this.clock.real).light < -0.2
    )
      offer(85, "Sleep", a.home >= 0 ? a.home : t.p, "Local nightfall");
    offer(
      (100 - a.energy) * (1 + lazy * 0.4),
      "Sleep",
      a.home >= 0 ? a.home : t.p,
      "Recover energy",
    );
    offer(
      (a.partner
        ? 14
        : a.age >= 18 && a.age < 46 && this.tick % 170 < 35
          ? 85
          : 28) +
        kind * 18 +
        loyal * 10 -
        anger * 9 +
        (!a.partner ? 9 : 0),
      "Socialize",
      market,
      "Build relationships",
    );
    offer(
      23 + curious * 25 + courage * 8,
      "Explore",
      t.trail,
      "Curious about nearby land",
    );
    if (t.band) pioneer(this, a, t, offer);
    else {
      const classroom =
        child || a.job === 4 ? this.#destination(a.town, 3, t.p) : t.p;
      if (child) offer(67, "Study", classroom, "Learn from elders");
      else if (!retired) {
        let job = a.job;
        if (t.stock[2] < t.pop || a.money < t.prices[2]) job = 0;
        else if (t.stock[0] < 5 && t.forest !== t.p) job = 1;
        else if (t.stock[1] < 4) job = 2;
        if (job < 7)
          offer(
            45 +
              amb * 12 +
              greed * 9 -
              lazy * 12 +
              (a.money < 8 ? 30 : 0) +
              (job === 0 && t.stock[2] < t.pop ? 45 : 0),
            tasks[job],
            job === 0
              ? t.farm
              : job === 1
                ? t.forest
                : job === 2
                  ? t.mine
                  : job === 4
                    ? classroom
                    : job === 5
                      ? market
                      : t.p,
            "Work for income and local supplies",
          );
      }
    }
    if (a.scared > this.tick)
      offer(180 - courage * 45, "Flee", t.trail, "Remembered danger");
    if (
      (!t.band || t.city.known[0]) &&
      t.crisis &&
      a.hunger < 52 &&
      a.age >= 16 &&
      a.age < 65
    )
      offer(102, "Harvest", t.farm, "Food shortage");
    if (
      (!t.band || t.city.known[0]) &&
      a.hunger > 68 &&
      t.stock[2] < 1 &&
      a.age >= 16
    )
      offer(190, "Harvest", t.farm, "Emergency cultivation");
    if ((a.hunger > 80 && t.stock[2] >= 1) || a.energy < 9)
      offer(
        200,
        a.energy < 9 ? "Sleep" : "Eat",
        a.p,
        "Survival takes priority",
      );
    this.#choosing = undefined;
    if (old !== a.task) {
      m.decisions.unshift(this.tick + " · " + a.task + " · " + a.reason);
      if (m.decisions.length > 6) m.decisions.pop();
    }
  }
  interact(a: Citizen, t: Town, d: number) {
    if (a.task === "Forage") forage(this, a, t, d);
    else if (a.task === "Eat") {
      if (
        !a.food &&
        t.stock[2] >= 1 &&
        (a.money >= t.prices[2] ||
          (t.band && !t.band.mint) ||
          a.age < 16 ||
          a.hunger > 68 ||
          (t.policy === "Commons" && t.budget >= 1))
      ) {
        let price = Math.min(a.money, t.prices[2]);
        a.money -= price;
        const subsidy =
          !t.band && price < 1 ? Math.min(t.budget + price, 0.1) : 0;
        t.budget = t.budget + price - subsidy;
        post(t, this.tick, a.id, "Treasury", price, "Food");
        post(t, this.tick, "Treasury", "Relief", subsidy, "Subsidy");
        if (subsidy) t.city.relief = (t.city.relief ?? 0) + subsidy;
        if (t.city.works) t.city.works.sold += price;
        t.stock[2]--;
        a.food++;
      }
      if (a.food) {
        a.food--;
        a.hunger = Math.max(0, a.hunger - 58);
      } else if (this.land.soil[a.p] > 70 && this.weather !== "Drought") {
        a.hunger = Math.max(0, a.hunger - 32);
        this.land.soil[a.p] -= 5;
      }
    } else if (a.task === "Sleep") {
      dream(this, a);
      a.energy = Math.min(100, a.energy + 18 * d);
    } else if (a.task === "Socialize") {
      let group = this.near.get(this.cell(a.p));
      const peer = group?.find(
        (b) => b !== a && b.health > 0 && this.index.has(b.id) && !b.frozen,
      );
      if (peer) talk(this, a, peer);
      const friend =
        a.friends.length < 5 &&
        group?.find(
          (b) =>
            b !== a &&
            b.health > 0 &&
            this.index.has(b.id) &&
            (a.mind.opinion[b.id] ?? 0) > -15 &&
            b.friends.length < 5 &&
            !a.friends.includes(b.id) &&
            !b.frozen &&
            Math.abs(a.age - b.age) < 9 &&
            b.belief === a.belief,
        );
      if (friend && a.friends.length < 5) {
        a.friends.push(friend.id);
        friend.friends.push(a.id);
        this.remember(a, "Befriended " + friend.name);
      }
      const b =
        a.age >= 18 &&
        a.age < 49 &&
        !a.partner &&
        group?.find(
          (b) =>
            b !== a &&
            b.health > 0 &&
            this.index.has(b.id) &&
            (a.mind.opinion[b.id] ?? 0) > -15 &&
            !b.frozen &&
            b.age >= 18 &&
            b.age < 49 &&
            !b.partner &&
            b.town === a.town &&
            !a.parents.includes(b.id) &&
            !a.children.includes(b.id) &&
            !b.parents.some((i) => a.parents.includes(i)),
        );
      if (b && a.age >= 18 && a.age < 49 && !a.partner) {
        a.partner = b.id;
        b.partner = a.id;
        for (let [u, v] of [
          [a, b],
          [b, a],
        ]) {
          this.remember(u, "Partnered with " + v.name);
          if (!u.friends.includes(v.id)) u.friends.push(v.id);
        }
      }
      a.happy = clamp(a.happy + 4, 0, 100);
    } else if (a.task === "Explore") {
      a.rep += 0.05;
    } else if (a.task !== "Flee") {
      work(this, a, t, d);
      const practiced = [
        "Harvest",
        "Log",
        "Mine",
        "Build",
        "Study",
        "Trade",
        "Engineer",
      ].indexOf(a.task);
      if (practiced >= 0)
        a.mind.skills[practiced] = clamp(a.mind.skills[practiced] + d * 0.001);
    }
  }
  cell(p: number) {
    return ((p % this.o.size) >> 2) + 256 * Math.floor(p / this.o.size / 4);
  }
  reap(cause = "") {
    // Remove all casualties from the live index first. Simultaneous
    // casualties cannot inherit from one another.
    const dead: Citizen[] = [];
    for (const a of this.citizens) {
      if (a.health > 0) continue;
      if (a.immortal) {
        a.health = 1;
        continue;
      }
      if (this.index.delete(a.id)) dead.push(a);
    }
    if (!dead.length) return;
    for (const a of dead) {
      a.health = 0;
      const t = this.towns[a.town];
      if (a.post < 0) t.pop--;
      else {
        this.planets[a.post].crew--;
        t.agency.workers = t.agency.workers.filter((id) => id !== a.id);
      }
      delete this.journeys[a.id];
      this.deaths++;
      post(t, this.tick, "Bank " + a.id, a.id, a.account.bank, "Estate");
      a.money += a.account.bank;
      a.account.bank = 0;
      t.stock[2] += a.food;
      t.stock[9] += a.goods;
      if (a.account.ride) returnVehicle(a, t);
      a.food = a.goods = a.account.ride = 0;
      this.life += a.age;
      this.remember(
        a,
        "Died at " + Math.floor(a.age) + (cause ? " · " + cause : ""),
      );
      this.archive.push(a);

      const partner = this.index.get(a.partner);
      if (partner) partner.partner = 0;
      const heirs = a.children
        .map((i) => this.index.get(i))
        .filter(Boolean) as Citizen[];
      for (const b of heirs) {
        b.money += a.money / heirs.length;
        post(t, this.tick, a.id, b.id, a.money / heirs.length, "Inheritance");
        this.remember(b, "Inherited from " + a.name);
      }
      const first = heirs.find((b) => b.account.property < 0);
      if (first && a.account.property >= 0) {
        first.account.property = first.home = a.account.property;
        if (this.lives[first.id])
          this.lives[first.id].plot = a.account.property;
        this.remember(first, "Inherited a home from " + a.name);
      }
      const l = this.lives[a.id];
      if (l) {
        t.stock[0] += l.wood;
        t.stock[1] += l.stone;
        delete this.lives[a.id];
      }
      if (!heirs.length) {
        t.budget += a.money;
        post(t, this.tick, a.id, "Treasury", a.money, "Unclaimed estate");
      }
      a.money = 0;
      if (t.leader === a.id) {
        t.leader = 0;
        this.event(a.name + ", leader of " + t.name + ", died.");
      }
      if (this.control.id === a.id)
        this.control = { id: 0, dx: 0, dy: 0, drive: false };
    }
    compactArchive(this);
    this.citizens = this.citizens.filter((a) => this.index.has(a.id));
    for (const a of this.citizens)
      a.friends = a.friends.filter((id) => this.index.has(id));
    this.clearCells();
    for (const b of this.spans) if (!this.index.has(b.crew)) b.crew = 0;
    this.checkTowns();
  }
  checkTowns() {
    for (const t of this.towns) {
      if (!t.pop && !t.fallen) this.event(t.name + " has fallen.", t.p);
      t.fallen = !t.pop;
    }
  }
  relocate(a: Citizen, town: number, post = -1) {
    if (a.post < 0) {
      const previous = this.towns[a.town];
      previous.pop--;
      if (!previous.pop) this.checkTowns();
    }
    a.town = town;
    a.post = post;
    if (post < 0) {
      this.towns[town].pop++;
      this.towns[town].fallen = false;
    }
  }
  step(d = 1, realtime = false, activeMotion = false, externalMove = false) {
    if (this.zones.length)
      this.zones = this.zones.filter((z) => !z.end || z.end > this.tick);
    let prev = this.tick;
    this.tick += d;
    if (!realtime) burn(this, d);
    let needsReap = false;
    bridges(this, d);
    transit(this, d);
    const elapsedDays = Math.floor(this.tick / 10) - Math.floor(prev / 10);
    const daily = elapsedDays > 0;
    this.clearCells();
    for (let a of this.citizens) {
      a.account.moving = 0;
      if (a.post >= 0) continue;
      let k = this.cell(a.p),
        ls = this.near.get(k);
      if (!ls) this.near.set(k, (ls = this.#freeCells.pop() ?? []));
      ls.push(a);
    }
    this.#markets.length = this.#schools.length = 0;
    this.#scanned = 0;
    const base = d;
    for (let a of this.citizens) {
      const zone = !this.zones.length
        ? undefined
        : this.zones.find(
            (z) =>
              (z.name === "Stasis" || z.name === "Haste") &&
              dist(z.p, a.p, this.o.size) <= z.r,
          );
      if (zone?.name === "Stasis") continue;
      d = base * (zone ? 2 : 1);
      if (a.frozen) continue;
      if (a.post >= 0) {
        const planet = this.planets[a.post],
          cost = d * (0.007 + Math.abs(planet.temp) / 30000);
        a.task = "Colonist";
        a.reason = "Maintaining " + planet.name;
        if (planet.stores >= cost && a.age < 65 && a.id !== this.control.id) {
          a.age += (d * this.o.age) / 1200;
          planet.stores -= cost;
          continue;
        }
        planet.crew--;
        this.relocate(a, a.town);
        this.remember(a, "Returned from " + planet.name);
        for (const town of this.towns)
          town.agency.workers = town.agency.workers.filter((id) => id !== a.id);
      }
      const t = this.towns[a.town],
        age = a.age;
      a.age += (d * this.o.age) / 1200;
      if (age < 16 && a.age >= 16)
        this.remember(a, "Entered workforce as " + jobs[a.job]);
      if (age < 65 && a.age >= 65) this.remember(a, "Retired");
      if (!realtime)
        a.hunger = clamp(a.hunger + 0.59 * d * this.o.difficulty, 0, 100);
      if (!realtime)
        a.energy = clamp(a.energy - (0.46 - 0.1 * a.mind.genes[3]) * d, 0, 100);
      a.health =
        a.health <= 0
          ? 0
          : clamp(
              a.health +
                d *
                  (a.hunger > 94
                    ? -0.46
                    : a.energy < 3
                      ? -0.4
                      : 0.11 + (t.city.known[3] ? 0.09 : 0.03) * t.counts[4]),
              0,
              100,
            );
      if (t.band && this.control.id !== a.id) metabolism(this, a, t, d);
      if (this.control.id === a.id && !realtime) survival(this, a, d);
      if (daily && cell(this, a.p).smog > 60 && !a.immortal)
        a.health = Math.max(0, a.health - 0.45);
      if (a.immortal) a.health = Math.max(1, a.health);
      if (a.health <= 0 || (!a.immortal && a.age > a.limit)) {
        a.health = 0;
        needsReap = true;
        continue;
      }
      if (daily) {
        reflect(a, t, this);

        if (this.control.id !== a.id && a.home < 0) a.home = this.home(a.town);
        a.happy = clamp(
          0.9 * a.happy +
            0.1 *
              (a.health * 0.6 +
                30 -
                a.hunger * 0.33 +
                (a.home >= 0 ? 12 : -10) -
                t.pollution * 0.2),
          0,
          100,
        );
        const partner = this.index.get(a.partner);
        if (
          a.partner > a.id &&
          a.age >= 18 &&
          a.age < 46 &&
          partner &&
          partner.health > 0 &&
          partner.partner === a.id &&
          partner.age >= 18 &&
          partner.post === -1 &&
          partner.town === a.town &&
          !partner.frozen &&
          a.home >= 0 &&
          a.happy > 42 &&
          this.tick - a.lastBirth > 6500 &&
          t.stock[2] > t.pop * 0.7 &&
          this.citizens.length < 1200 &&
          this.total() < this.o.limit &&
          hash(a.id * 7919 + this.tick + this.o.size) < birthChance(elapsedDays)
        )
          this.spawn(a.town, a.home, 0, a);
      }
      if (this.control.id === a.id) {
        if (!realtime && !externalMove) move(this, a);
        continue;
      }
      if (
        this.spans.length &&
        (activeMotion
          ? this.spans.some((b) => b.crew === a.id)
          : buildSpan(this, a, d))
      )
        continue;
      if (this.journeys[a.id] && (activeMotion || travel(this, a, d))) continue;
      const far = this.focus >= 0 && dist(a.p, this.focus, this.o.size) > 32;
      if (d === 1 && far && (a.id + this.tick) % 4) continue;
      const delta = far && d === 1 ? 4 : d;
      if (a.p === a.target || daily || a.hunger > 85 || a.scared > this.tick)
        this.choose(a, t);
      a.walk = 0;
      if (a.p !== a.target) {
        if (
          this.o.gravity > 1 &&
          delta === 1 &&
          this.rand() > 1 / this.o.gravity
        )
          continue;
        let boost = 1;
        if (this.land.tiles[a.p] >= 15 && a.account.vehicle?.condition !== 0) {
          if (a.account.ride === 1) boost = 2;
          else if (
            (a.account.ride || (t.counts[14] && t.stock[11] >= 1)) &&
            t.stock[7] >= 0.01
          ) {
            boost = this.land.routes[a.p] & 1 ? 4 : 3;
          }
        }
        for (
          let j = 0;
          j < Math.ceil((boost * delta) / this.o.gravity) && a.p !== a.target;
          j++
        ) {
          const k = this.nav.step(a.p, a.target);
          if (k === a.p) {
            a.mind.avoid = a.target;
            a.mind.until = this.tick + 60;
            recall(
              a,
              "Route blocked to " + a.target,
              this.tick,
              -1,
              3,
              a.target,
            );
            a.walk = 1;
            a.target = a.p;
            break;
          }
          if (
            boost > 1 &&
            a.account.vehicle?.condition !== 0 &&
            this.land.tiles[k] >= 15 &&
            !footOnly(this, k) &&
            (boost === 2 || t.stock[7] >= 0.01)
          ) {
            if (boost >= 3) t.stock[7] -= 0.01;
            if (a.account.ride) wear(a, !!(this.land.routes[k] & 1));
            a.account.moving = a.account.ride || 4;
          } else {
            boost = 1;
            a.account.moving = 0;
          }
          a.p = k;
          a.walk = 1;
          if (this.traffic[k] < 65535) this.traffic[k]++;
        }
      }
      if (!a.walk || (delta > 1 && a.p === a.target))
        this.interact(a, t, delta);
    }
    this.#scanned = -1;
    if (needsReap) this.reap();
    if (daily) this.daily(elapsedDays);
  }
  total() {
    return this.citizens.length + this.towns.reduce((v, t) => v + t.extra, 0);
  }
  daily(days: number) {
    if (
      this.tick % 1200 < days * 10 &&
      this.citizens.length &&
      this.towns.some((t) => t.counts[2])
    )
      this.event("Spring gathering · neighbors meet at their markets.");
    if (this.tick % 1200 < days * 10 && this.tick >= 12000)
      this.event(
        "Anniversary · " +
          Math.floor(this.tick / 1200) +
          " years of recorded history in " +
          this.towns[0].name,
      );
    environment(this, days);
    const towns = this.towns.length;
    for (let i = 0; i < towns; i++) {
      const t = this.towns[i];
      const people = this.citizens.filter((a) => a.town === i && a.post < 0);
      this.scan(t);
      if (t.band && !organize(this, t, i, people)) continue;
      market(this, t, people, days);
      govern(this, t, people, days);
      orbit(this, t);
      tradition(this, i, people);
      if (this.tick % 100 < days * 10) sample(t, this.tick, people);
      if (t.band) expand(this, t, i, people, days);
    }
    this.reap();
    if (this.tick % 100 < days * 10) {
      if (this.towns.length > 1) for (const t of this.towns) relay(this, t);
      this.population.push(this.total());
      if (this.population.length > 600) this.population.shift();
    }
    if (this.towns.length >= 3 && this.tick % 600 < days * 10) assembly(this);
    evolvePlanets(this, days);
    for (let day = 0; day < days; day++) compute(this);
  }
}
