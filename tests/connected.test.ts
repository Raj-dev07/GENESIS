import test from "node:test";
import assert from "node:assert/strict";
import { Sim } from "../src/sim";
import { defaults } from "../src/world";
import { save, load } from "../src/save";
import { register, compactArchive } from "../src/archive";
import { identity, humanAction, room } from "../src/human";
import { serviceAt, works } from "../src/services";
import { navigable, floorPath, layout } from "../src/interior";
import { expand } from "../src/expansion";
import { post, moneySupply, payments } from "../src/ledger";
import { tectonics } from "../src/geology";
import { cycle } from "../src/climate";
import { cut } from "../src/bridges";
import { environment } from "../src/society";

test("a scouting party physically departs and founds an independent group with conserved stocks", () => {
  const s = new Sim({ ...defaults, seed: "Eden", beginning: 1 });
  const t = s.towns[0],
    people = s.citizens.filter((a) => a.town === 0);
  const v = t.band!;
  v.village = true;
  v.mint = 20;
  t.stock.fill(40);
  t.approval = 18;
  s.land.tiles.fill(6);
  s.land.soil.fill(140);
  const q = t.p + (t.p % 128 < 64 ? 23 : -23);
  s.towns[1].p = t.p - 30 * 128;
  s.tick = 600;
  for (const a of people) {
    a.p = t.p;
    a.home = -1;
    a.age = 30;
  }
  const scout = people[0];
  scout.mind.field!.seen = [
    { p: q, kind: 6, at: s.tick, confidence: 1, from: 0 },
  ];
  scout.partner = people[1].id;
  people[1].partner = scout.id;
  expand(s, t, 0, people, 1);
  assert.ok(v.expedition?.ids.includes(people[1].id));
  const before = load(save(s));
  assert.equal(before.towns[0].band?.expedition?.target, q);
  expand(s, t, 0, people, 1);
  assert.equal(s.towns.length, 2);
  for (const a of people.filter((a) => v.expedition!.ids.includes(a.id))) {
    s.choose(a, t);
    assert.equal(a.target, q);
    for (let i = 0; i < 30 && a.p !== q; i++) a.p = s.nav.step(a.p, q);
    assert.equal(a.p, q);
  }
  expand(s, t, 0, people, 1);
  assert.equal(s.towns.length, 3);
  const dest = s.towns[2];
  assert.equal(dest.p, q);
  assert.equal(dest.budget, 0);
  assert.equal(dest.pop, 8);
  assert.equal(t.pop, 42);
  assert.equal(s.total(), 100);
  assert.equal(scout.town, people[1].town);
  assert.equal(scout.town, 2);
  dest.stock.forEach((x, i) => assert.equal(x + t.stock[i], 40));
  assert.equal(load(save(s)).towns[2].pop, 8);
});
test("household networks cut immediately and appliances draw only delivered power", () => {
  const s = new Sim(),
    a = s.citizens[0],
    t = s.towns[a.town],
    p = 64 * 129;
  t.p = p;
  s.land.tiles.fill(6);
  s.houses = [];
  for (let i = 0; i < 6; i++) s.edit(p + i, 15);
  for (const type of [7, 11, 12])
    s.houses.push({ p: p + 128 + (type % 3), town: 0, type, start: 0 });
  t.city.works = works();
  t.city.grid = t.city.water = true;
  t.stock[8] = 2;
  t.stock[3] = 2;
  const l = (s.lives[a.id] = identity());
  l.inside = p + 5 + 128;
  s.homes[l.inside] = {
    ...room(),
    stage: 5,
    power: true,
    water: true,
    items: ["TV", "Bathroom"],
  };
  assert.deepEqual(serviceAt(s, t, l.inside), {
    power: true,
    water: true,
    sewer: true,
  });
  humanAction(s, a, "!TV");
  assert.equal(t.stock[8], 1.9);
  s.edit(p + 3, 4);
  humanAction(s, a, "!TV");
  humanAction(s, a, "!Bathroom");
  assert.equal(t.stock[8], 1.9);
  assert.equal(t.stock[3], 2);
  s.edit(p + 3, 16);
  humanAction(s, a, "!Bathroom");
  assert.equal(t.stock[3], 1);
});
test("indoor movement respects walls, furniture, edit permissions and persisted doors", () => {
  const s = new Sim(),
    a = s.citizens[0],
    l = (s.lives[a.id] = identity());
  l.inside = l.plot = a.p;
  const h = (s.homes[l.plot] = {
    ...room(),
    stage: 5,
    rooms: 2,
    items: ["Bed", "Chair"],
  });
  const act = (cmd: string) => humanAction(s, a, cmd);
  assert.ok(navigable(h));
  act("Arrange 0");
  act("Floor 11");
  assert.equal(layout(h).slots[0], 0);
  act("Floor 29");
  assert.equal(layout(h).slots[0], 29);
  act("Door 0");
  assert.equal(layout(h).doors[0], 2);
  assert.equal(floorPath(h, 12, 29), -1);
  act("Floor 25");
  assert.equal(l.tile, 25);
  a.energy = 1;
  act("!Bed");
  assert.equal(a.energy, 100);
  assert.ok([24, 28].includes(l.tile!));
  assert.deepEqual(layout(load(save(s)).homes[l.plot]), layout(h));
  l.plot = -1;
  assert.match(act("Arrange 0")!, /Owners/);
  h.slots = [12, 24];
  assert.throws(() => load(save(s)), /Invalid room/);
});
test("bounded payment journal and cancelled bridge escrow conserve cash", () => {
  const s = new Sim(),
    t = s.towns[0];
  t.budget = 10;
  s.spans.push({
    a: t.p,
    b: t.p + 2,
    deck: [t.p + 1],
    town: 0,
    resource: 0,
    cost: 6,
    paid: true,
    open: false,
    progress: 0.5,
  } as any);
  cut(s, t.p + 1);
  assert.equal(t.budget, 13);
  assert.equal(t.city.books!.volume, 3);
  for (let i = 0; i < 100; i++) post(t, i, 1, 2, 0.2, "Transfer");
  const b = load(save(s)).towns[0].city.books!;
  assert.equal(b.journal.length, 32);
  assert.equal(b.count, 101);
  assert.deepEqual(
    payments(b).map((p) => p.at),
    Array.from({ length: 32 }, (_, i) => 99 - i),
  );
  const previous = t.city.books!;
  previous.journal = payments(previous).reverse();
  delete previous.cursor;
  post(t, 100, 1, 2, 1, "After migration");
  assert.deepEqual(
    payments(previous).map((p) => p.at),
    Array.from({ length: 32 }, (_, i) => 100 - i),
  );
  previous.cursor = 32;
  assert.throws(() => load(save(s)), /Invalid ledger/);
  assert.ok(Math.abs(b.volume - 23) < 1e-6);
  assert.throws(() => post(t, 1, 1, 2, NaN, "Invalid"));
});
test("archived directory pages stay stable while new citizens arrive", () => {
  const s = new Sim({ ...defaults, population: 0 });
  for (let i = 0; i < 2100; i++) {
    const a = s.spawn(0, s.towns[0].p, 35);
    a.name = "Record " + i;
    a.health = 0;
    s.reap();
  }
  compactArchive(s);
  const copy = load(save(s));
  const index = register(copy);
  copy.spawn(0, copy.towns[0].p, 35);
  const first = index.search("", 0),
    next = index.search("", first.next);
  assert.equal(first.hits.length, 60);
  assert.equal(next.hits[0][0], 61);
  assert.equal(index.total, 2100);
  assert.equal(index.search("record 0", 0).hits[0][2], true);
});
test("ocean heat advection and geological faults use and persist regional state", () => {
  const s = new Sim({ ...defaults, beginning: 1 });
  s.land.tiles.fill(1);
  cycle(s);
  assert.ok(s.air.some((c) => c.current));
  s.land.tiles.fill(6);
  for (let i = 0; i < s.air.length; i++) {
    const p = ((i % 16) + 0.5) * 8 + (Math.floor(i / 16) + 0.5) * 8 * 128;
    s.land.height[p] = i % 3 === 1 ? 205 : 115;
    s.air[i].strain = 1;
  }
  tectonics(s);
  assert.ok(s.causes.some((v) => v.text.includes("strain")));
  assert.deepEqual(load(save(s)).air, s.air);
});

import { orbit, position } from "../src/space";
import { relay } from "../src/digital";
import { assembly } from "../src/society";
import { transit } from "../src/industry";
test("only staffed observatories discover Lumen and asteroid shipments conserve iron", () => {
  const s = new Sim({ ...defaults, era: 8 }),
    t = s.towns[0],
    a = t.agency;
  s.tick = 900;
  t.counts[6] = t.counts[9] = 1;
  t.city.grid = true;
  t.science = 1000;
  t.stock.fill(0);
  a.stage = 6;
  orbit(s, t);
  assert.equal(s.planets.length, 4);
  const scholar = s.citizens[0];
  scholar.job = 4;
  scholar.education = 0.9;
  t.stock.fill(25);
  orbit(s, t);
  assert.equal(s.planets.length, 8);
  assert.equal(a.target, 4);
  assert.equal(s.planets[4].crew, 0);
  assert.equal(t.stock[2], 25);
  assert.ok(a.cargo > 0);
  const total = s.planets[4].ore + a.cargo + t.stock[4];
  assert.ok(position(2, 4, s.tick).travel > position(2, 1, s.tick).travel);
  const copy = load(save(s));
  copy.tick = a.returnAt;
  copy.towns[0].stock[11] = 0;
  orbit(copy, copy.towns[0]);
  assert.equal(copy.planets[4].ore + copy.towns[0].stock[4], total);
});
test("news waits for contact, travel delay and a working intercity connection", () => {
  const s = new Sim({ ...defaults, beginning: 1 }),
    [a, b] = s.towns;
  const p = 64 * 129;
  a.p = p;
  b.p = p + 6;
  s.land.tiles.fill(6);
  for (const t of [a, b]) {
    t.city.works = works();
    t.city.grid = t.city.works.exchange = t.city.known[7] = true;
    t.counts[18] = 1;
    t.stock[8] = 1;
  }
  b.city.sites = [{ by: "Ada", text: "Report", title: "Survey", tick: 1 }];
  for (let j = 0; j <= 6; j++) s.edit(p + j, 15);
  s.tick = 10;
  relay(s, a);
  assert.ok(!a.city.sites);
  a.band!.contacts.push(1);
  b.band!.contacts.push(0);
  s.tick = 5;
  relay(s, a);
  assert.ok(!a.city.sites);
  s.tick = 20;
  s.edit(p + 3, 4);
  relay(s, a);
  assert.ok(!a.city.sites);
  s.edit(p + 3, 16);
  relay(s, a);
  relay(s, a);
  assert.equal(a.stock[8], 0.9);
  assert.equal(b.stock[8], 0.9);
  assert.equal(load(save(s)).towns[0].city.sites?.[0].source, 1);
});
test("an assembly sends real food and returns cargo when a crossing fails", () => {
  const s = new Sim({ ...defaults, population: 220 });
  s.land.tiles.fill(6);
  const [a, b, c] = s.towns;
  const p = 64 * 129;
  for (const [i, t] of s.towns.entries()) {
    t.leader = s.citizens[i].id;
    t.p = p + i * 5;
    t.stock[2] = i === 0 ? 400 : 0;
    for (const other of s.towns)
      if (other !== t) t.city.partners[other.name] = "Alliance";
  }
  for (let j = 0; j <= 10; j++) s.edit(p + j, 15);
  b.crisis = true;
  assembly(s);
  assert.ok(a.city.assembly);
  assert.equal(a.stock[2], 396);
  s.edit(p + 2, 4);
  transit(s, 10);
  assert.equal(a.stock[2], 400);
  assert.equal(b.stock[2], 0);
  s.edit(p + 2, 16);
  assembly(s);
  transit(s, 20);
  assert.equal(b.stock[2], 4);
  assert.equal(a.stock[2], 396);
});
test("a thermally divergent offspring can found an isolated lineage and be archived", () => {
  const s = new Sim();
  s.tick = 100;
  s.animals = [];
  s.land.tiles.fill(6);
  for (const c of s.air) c.temp = 30;
  const p = 64 * 129;
  s.animals.push({
    k: 2,
    p,
    energy: 150,
    generation: 8,
    ancestor: 0,
    adapt: 15,
    niche: 2,
  });
  const before = save(s);
  for (let i = 0; i < 40 && !s.lineages.length; i++) {
    s.tick++;
    s.animals[0].energy = 150;
    environment(s, 1);
  }
  assert.equal(s.lineages.length, 1);
  assert.deepEqual(load(save(s)).lineages, s.lineages);
  assert.equal(load(before).lineages.length, 0);
});

test("malformed climate cells cannot become live simulation state", () => {
  const s = new Sim();
  s.air[0].current = Infinity;
  assert.throws(() => load(save(s)), /Invalid climate grid/);
  s.air[0].current = 0;
  s.air.pop();
  assert.throws(() => load(save(s)), /Invalid climate grid/);
});

import { intervene } from "../src/powers";
test("the money supply survives 50 years including escrow, deposits, inheritance and extinction", () => {
  const s = new Sim({ ...defaults, era: 7, population: 150, limit: 300 });
  const initial = moneySupply(s);
  for (let i = 0; i < 2000; i++) {
    s.step(30);
    assert.ok(Math.abs(moneySupply(s) - initial) < 1e-6);
  }
  const adult = s.citizens.find((a) => a.post < 0)!;
  const before = adult.money;
  intervene(s, "Wealth", adult.p, 1);
  assert.ok(adult.money > before);
  const granted = moneySupply(s);
  for (const a of s.citizens) a.health = 0;
  s.reap();
  assert.equal(s.total(), 0);
  assert.ok(Math.abs(moneySupply(load(save(s))) - granted) < 1e-6);
});

import { dependencies, trace } from "../src/culture";
import { develop } from "../src/industry";
test("a discovery traces both prerequisites and only visits a shared ancestor once", () => {
  const s = new Sim({ ...defaults, era: 8, population: 5 });
  const t = s.towns[0],
    m = t.city;
  m.known.fill(false);
  m.studies = 1000;
  const people = s.citizens;
  people[0].education = 1;
  for (let i = 0; i < 4; i++) develop(s, t, people, 1);
  const [food, math, engineering, medicine] = m.publications!;
  const result = dependencies(load(save(s)).causes, medicine);
  assert.deepEqual(
    result.chain.map((e) => e.id),
    [medicine, math, food],
  );
  assert.ok(!result.chain.some((e) => e.id === engineering));
  assert.deepEqual(result.missing, []);
  for (let i = 0; i < 160; i++) trace(s, "Later event", t.p);
  assert.deepEqual(dependencies(s.causes, medicine).missing, [medicine]);
});
