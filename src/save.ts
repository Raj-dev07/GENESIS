import { compactArchive, exportPages, importPages } from "./archive";
import { initializeDistricts } from "./population";
import { dialect } from "./culture";
import { agency, planets } from "./space";
import { climate } from "./climate";
import { account, civic } from "./industry";
import { mind } from "./mind";
import { Sim } from "./sim";
import { biosphere } from "./galaxy";
import { key, defaults, modifiers } from "./world";
import { Navigation } from "./path";
function encode(a: Uint8Array | Uint16Array) {
  const b = new Uint8Array(a.buffer);
  let s = "";
  for (let i = 0; i < b.length; i += 8192)
    s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
}
export function save(s: Sim, stamp = Date.now()): string {
  const { index, nav, near, dirty, rand, control, virtual, ...data } = s;
  const child = virtual ? { ...virtual, world: save(virtual.world, 0) } : null;
  const biographies = exportPages(s);
  const payload = JSON.stringify(
    { ...data, biographies, virtual: child },
    (_, v) => (ArrayBuffer.isView(v) ? encode(v as Uint8Array) : v),
  );
  return JSON.stringify({
    version: biographies ? 5 : 4,
    stamp,
    checksum: key(payload),
    payload,
  });
}
export function load(raw: string, depth = 0): Sim {
  const m = JSON.parse(raw);
  if (
    !m ||
    typeof m.payload !== "string" ||
    ![1, 2, 3, 4, 5].includes(m.version) ||
    m.checksum !== key(m.payload)
  )
    throw Error("Invalid or damaged save");
  const d = JSON.parse(m.payload);
  if (
    !d?.o ||
    !Number.isFinite(m.stamp) ||
    !Number.isFinite(d.tick) ||
    !Number.isFinite(d.rng)
  )
    throw Error("Invalid clock");
  if (m.version === 1) d.bookmarks ??= [];
  for (const k of Object.keys(modifiers)) {
    d.o[k] ??= 1;
    if (!Number.isFinite(d.o[k]) || d.o[k] < 0 || d.o[k] > 3)
      throw Error("Invalid reality setting");
  }
  const n = d.o.size;
  if (
    ![128, 256, 512, 1024].includes(n) ||
    !Array.isArray(d.citizens) ||
    !d.towns?.length
  )
    throw Error("Invalid world");
  const tile = (k: number) => Number.isInteger(k) && k >= 0 && k < n * n;
  const validList = (v: unknown) =>
    Array.isArray(v) && v.every(Number.isFinite);
  if (
    !Object.entries(defaults).every(
      ([k, v]) =>
        typeof d.o[k] === typeof v &&
        (typeof v !== "number" || Number.isFinite(d.o[k])),
    ) ||
    (d.o.beginning !== undefined && ![0, 1].includes(d.o.beginning)) ||
    (d.o.tilt !== undefined &&
      !(Number.isFinite(d.o.tilt) && d.o.tilt >= 0 && d.o.tilt <= 75)) ||
    (d.o.rotation !== undefined &&
      !(
        Number.isFinite(d.o.rotation) &&
        d.o.rotation >= 0.25 &&
        d.o.rotation <= 4
      )) ||
    d.o.gravity < 0.5 ||
    d.o.gravity > 3 ||
    d.o.day < 1 ||
    d.o.regen < 0 ||
    d.o.limit < 0 ||
    d.o.age < 0 ||
    d.o.difficulty < 0 ||
    d.o.weather < 0 ||
    d.o.regen > 5 ||
    d.o.limit > 1000000 ||
    !Array.isArray(d.archive) ||
    !Array.isArray(d.bookmarks) ||
    !validList(d.population) ||
    !Array.isArray(d.events) ||
    !Array.isArray(d.towns) ||
    !validList(d.fires) ||
    !d.fires.every(tile) ||
    d.citizens.length > 1200
  )
    throw Error("Invalid simulation state");
  for (const t of d.towns) {
    if (
      t.band &&
      (!validList(t.band.contacts) ||
        !validList(t.band.speakers) ||
        ![t.band.cooperation, t.band.mint, t.band.labor, t.band.seeds].every(
          Number.isFinite,
        ))
    )
      throw Error("Invalid community");
    if (
      t.city?.sites &&
      (!Array.isArray(t.city.sites) ||
        t.city.sites.length > 12 ||
        t.city.sites.some(
          (v: any) =>
            (v.script !== undefined &&
              (typeof v.script !== "string" ||
                v.script.length > 640 ||
                !Number.isSafeInteger(v.author))) ||
            typeof v.text !== "string" ||
            v.text.length > 2048 ||
            typeof v.title !== "string" ||
            typeof v.by !== "string" ||
            !Number.isFinite(v.tick),
        ))
    )
      throw Error("Invalid network pages");
    if (
      (t.city?.contracts !== undefined &&
        (!Number.isFinite(t.city.contracts) || t.city.contracts < 0)) ||
      !tile(t.p) ||
      !validList(t.stock) ||
      !validList(t.counts) ||
      !validList(t.sites) ||
      !validList(t.prices) ||
      !Number.isInteger(t.leader) ||
      !Number.isInteger(t.era) ||
      t.era < 0 ||
      t.era > 8
    )
      throw Error("Invalid settlement");
  }
  const ids = new Set<number>();
  if (
    !Number.isSafeInteger(d.next) ||
    d.next < 1 ||
    d.next >= Number.MAX_SAFE_INTEGER
  )
    throw Error("Invalid next citizen ID");
  function validate(a: import("./sim").Citizen) {
    const field = a.mind?.field;
    if (
      field &&
      (!Array.isArray(field.seen) ||
        field.seen.length > 8 ||
        !Number.isFinite(field.water) ||
        field.seen.some((q) => !tile(q.p) || !Number.isFinite(q.confidence)))
    )
      throw Error("Invalid field notes");
    if (
      !Number.isSafeInteger(a.id) ||
      a.id < 1 ||
      a.id >= d.next ||
      ids.has(a.id)
    )
      throw Error("Invalid or duplicate citizen ID");
    ids.add(a.id);
    if (
      !tile(a.p) ||
      !Number.isInteger(a.id) ||
      !Number.isInteger(a.partner) ||
      !Number.isInteger(a.town) ||
      !d.towns[a.town] ||
      !validList(a.traits) ||
      !validList(a.friends) ||
      !validList(a.parents) ||
      !validList(a.children) ||
      !Array.isArray(a.history) ||
      !Number.isFinite(a.age) ||
      !Number.isFinite(a.health) ||
      !Number.isInteger(a.look) ||
      a.look < 0 ||
      a.look > 11
    )
      throw Error("Invalid citizen");
  }
  for (const a of d.citizens) validate(a);
  for (const a of d.archive) validate(a);
  const s = new Sim(defaults, true);
  if (m.version === 5) {
    importPages(s, d.biographies, validate);
    delete d.biographies;
  }
  for (const a of d.animals)
    if (!tile(a.p) || !Number.isInteger(a.k) || a.k < 0 || a.k > 3)
      throw Error("Invalid animal");
  for (const b of d.houses)
    if (
      !tile(b.p) ||
      !Number.isInteger(b.town) ||
      !d.towns[b.town] ||
      !Number.isInteger(b.type) ||
      b.type < 0 ||
      b.type >= 20
    )
      throw Error("Invalid building");
  function decode(x: string, size = 1) {
    const a = Uint8Array.from(atob(x), (c) => c.charCodeAt(0));
    if (a.length !== size * n * n) throw Error("Incomplete terrain");
    return a;
  }
  for (const k of ["tiles", "ore", "soil", "height"])
    d.land[k] = decode(d.land[k]);
  d.land.routes = d.land.routes ? decode(d.land.routes) : new Uint8Array(n * n);
  d.traffic = new Uint16Array(decode(d.traffic, 2).buffer);
  for (const k of Object.keys(d))
    if (
      !Object.hasOwn(s, k) ||
      ["control", "rand", "index", "nav", "dirty", "near"].includes(k)
    )
      throw Error("Unexpected save field");
  Object.assign(s, d);
  if (
    !Number.isFinite(s.clock?.offset) ||
    s.clock.offset < 0 ||
    s.clock.offset >= 8640000 ||
    !Array.isArray(s.spans) ||
    !s.homes ||
    !s.lives ||
    !s.drops
  )
    throw Error("Invalid living world");
  for (const life of Object.values(s.lives)) {
    const os = life.device;
    if (
      os &&
      (!Array.isArray(os.files) ||
        os.files.length > 8 ||
        os.files.some(
          (f) =>
            typeof f.name !== "string" ||
            !/^[a-z0-9_-]{1,16}$/i.test(f.name) ||
            typeof f.text !== "string" ||
            f.text.length > 640,
        ))
    )
      throw Error("Invalid virtual disk");
  }
  if (
    s.causes.length > 160 ||
    s.spans.length > 128 ||
    s.cuts.length > 512 ||
    !s.cuts.every(tile)
  )
    throw Error("Invalid infrastructure or event history");
  for (const l of Object.values(s.lives)) {
    if (
      ![l.stamina, l.thirst, l.hygiene, l.wood, l.stone].every(
        (x) => Number.isFinite(x) && x >= 0,
      ) ||
      !Array.isArray(l.ledger) ||
      !Array.isArray(l.mail) ||
      !Number.isInteger(l.career) ||
      l.career < -1 ||
      l.career >= 17
    )
      throw Error("Invalid human character");
  }
  for (const [key, h] of Object.entries(s.homes)) {
    if (
      !tile(+key) ||
      !Number.isInteger(h.stage) ||
      h.stage < 0 ||
      h.stage > 5 ||
      !Number.isInteger(h.rooms) ||
      h.rooms < 1 ||
      h.rooms > 4 ||
      !Array.isArray(h.items) ||
      h.items.length > 12
    )
      throw Error("Invalid room");
  }
  for (const j of Object.values(s.journeys))
    if (
      !s.towns[j.to] ||
      !Array.isArray(j.path) ||
      j.path.length > 2048 ||
      j.path.length < 2 ||
      !j.path.every(tile) ||
      !Number.isInteger(j.at) ||
      j.at < 0 ||
      j.at >= j.path.length - 1
    )
      throw Error("Invalid travel plan");
  for (const b of s.spans)
    if (
      !tile(b.a) ||
      !tile(b.b) ||
      !Array.isArray(b.deck) ||
      !b.deck.every(tile) ||
      !b.deck.length ||
      b.deck.length > 64 ||
      !s.towns[b.town] ||
      !Number.isFinite(b.progress) ||
      b.deck.length !== b.bed.length
    )
      throw Error("Invalid crossing");
  if (!d.languages) s.languages = s.towns.map((_, i) => dialect(s.o.seed, i));
  if (
    s.depth !== depth ||
    depth > 2 ||
    (depth && (s.o.limit > 80 || n !== 128))
  )
    throw Error("Invalid universe bounds");
  if (d.virtual) {
    if (
      depth >= 2 ||
      !s.towns[d.virtual.host] ||
      typeof d.virtual.world !== "string" ||
      d.virtual.world.length > 24000000
    )
      throw Error("Invalid laboratory");
    s.virtual = { ...d.virtual, world: load(d.virtual.world, depth + 1) };
  }
  s.eventCount = d.eventCount ?? s.events.length;
  for (const trip of s.trips) {
    trip.escrow ??= 0;
    if (
      !s.towns[trip.to] ||
      !s.towns[trip.from] ||
      !Array.isArray(trip.path) ||
      !trip.path.every(tile) ||
      !Number.isInteger(trip.step) ||
      !tile(trip.path[trip.step]) ||
      !Number.isInteger(trip.item) ||
      trip.item < 0 ||
      trip.item >= 12 ||
      !Number.isFinite(trip.qty) ||
      trip.qty <= 0 ||
      !Number.isFinite(trip.escrow) ||
      trip.escrow < 0
    )
      throw Error("Invalid cargo");
  }
  if (!d.air) s.air = climate(n);
  if (!d.planets) s.planets = planets(s.o.seed);
  for (const p of s.planets) p.native ??= biosphere(p.seed, p.air, p.temp);
  for (const a of [...s.citizens, ...s.archive]) {
    a.post ??= -1;
    a.mind ??= mind(a.id);
    a.account ??= account();
    a.account.moving ??= 0;
  }
  for (const t of s.towns) {
    t.agency ??= { ...agency(), stage: t.space ? 3 : 0 };
    t.city ??= civic(t.era);
    while (t.stock.length < 12) t.stock.push(0);
    while (t.prices.length < 12) t.prices.push(1);
    while (t.counts.length < 20) t.counts.push(0);
  }
  s.nav = new Navigation(n, s.land.tiles);
  s.fires = [...new Set(s.fires)];
  const count = (x: number) => Number.isSafeInteger(x) && x >= 0;
  if (
    ![s.births, s.deaths, s.disasterDeaths].every(count) ||
    s.disasterDeaths > s.deaths ||
    !s.districts ||
    typeof s.districts !== "object" ||
    Array.isArray(s.districts) ||
    Object.keys(s.districts).some((id) => String(+id) !== id || !s.towns[+id])
  )
    throw Error("Invalid population");
  for (const [id, t] of s.towns.entries()) {
    if (!d.districts) {
      // Earlier saves counted only individually simulated births and deaths.
      // Reconcile uninitialized bands and import their history exactly once.
      if (!count(t.extra)) throw Error("Invalid grouped population");
      initializeDistricts(s, id);
      s.births += t.city.bands.born;
      s.deaths += t.city.bands.died;
    }
    const g = t.city.bands,
      sites = s.districts[id] ?? [];
    if (
      !g ||
      ![g.children, g.workers, g.elders, g.born, g.died].every(count) ||
      !Array.isArray(g.carry) ||
      g.carry.length !== 4 ||
      !g.carry.every((v) => Number.isFinite(v) && v >= 0 && v < 1) ||
      !Array.isArray(sites) ||
      sites.some(
        (v) =>
          !tile(v.p) ||
          !count(v.count) ||
          !v.count ||
          !Number.isFinite(v.health) ||
          !(v.health > 0 && v.health <= 100),
      ) ||
      sites.reduce((sum, v) => sum + v.count, 0) !==
        g.children + g.workers + g.elders
    )
      throw Error("Invalid district census");
    t.pop = t.extra = g.children + g.workers + g.elders;
  }
  for (const a of s.citizens) {
    if (s.index.has(a.id)) throw Error("Duplicate citizen");
    s.index.set(a.id, a);
    if (a.post < 0) s.towns[a.town].pop++;
  }
  if (depth && s.total() > 80) throw Error("Invalid universe bounds");
  for (const a of s.citizens)
    a.friends = a.friends.filter((id) => s.index.has(id));
  s.reap();
  compactArchive(s);
  return s;
}
export async function storage(
  slot: string,
  data?: string,
): Promise<string | undefined> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open("genesis", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("slots");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return new Promise((resolve, reject) => {
    const tx = db.transaction("slots", data ? "readwrite" : "readonly"),
      store = tx.objectStore("slots"),
      get = store.get(slot);
    get.onsuccess = () => {
      if (data) {
        if (get.result) store.put(get.result, slot + "-backup");
        store.put(data, slot);
      }
    };
    tx.oncomplete = () => {
      db.close();
      resolve(get.result);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}
