import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { load, save } from "../src/save";
import { Sim } from "../src/sim";
test("authentic V2 envelope migrates, replays and records actual utility scores", () => {
  const s = load(
    gunzipSync(readFileSync("tests/fixtures/genesis-1.json.gz")).toString(),
  );
  assert.equal(s.tick, 64);
  const t = load(save(s));
  for (let i = 0; i < 150; i++) {
    s.step();
    t.step();
  }
  assert.equal(JSON.parse(save(s)).checksum, JSON.parse(save(t)).checksum);
  const a = s.citizens[0];
  assert.equal(
    a.mind.scores[a.task],
    Math.max(...Object.values(a.mind.scores)),
  );
  assert.ok(s.citizens.some((a) => a.mind.words));
});
import { manufacture, dispatch, transit } from "../src/industry";
test("mass balance through refining, assembly and delayed delivery", () => {
  const s = new Sim(),
    [a, b] = s.towns;
  a.city.known[5] = true;
  a.counts[5] = a.counts[10] = 1;
  a.stock[4] = 2;
  a.stock[5] = 1;
  a.stock[8] = a.stock[9] = 1;
  manufacture(a);
  assert.deepEqual(
    [4, 5, 8, 9, 10, 11].map((i) => a.stock[i]),
    [0, 0, 0, 0, 0, 1],
  );
  const cash = a.budget + b.budget;
  dispatch(s, a, b, 11, 1);
  assert.equal(a.stock[11] + b.stock[11], 0);
  assert.equal(s.trips[0].qty, 1);
  for (let i = 0; i < 200; i++) {
    s.tick++;
    transit(s, 1);
  }
  assert.equal(b.stock[11], 1);
  assert.equal(a.budget + b.budget, cash);
});
import { defaults } from "../src/world";
test("large populations balance across cohorts and saves", () => {
  for (const population of [100000, 1000000]) {
    const s = new Sim({ ...defaults, population, limit: population, era: 7 });
    const time = performance.now();
    for (let i = 0; i < 40; i++) s.step(30);
    console.log(
      population,
      "1 mixed year ms",
      Math.round(performance.now() - time),
      "population",
      s.total(),
    );
    assert.ok(s.total() <= population);
    for (const t of s.towns) {
      const g = t.city.bands;
      assert.equal(t.extra, g.children + g.workers + g.elders);
    }
    assert.equal(load(save(s)).total(), s.total());
  }
});
test("autonomous industry can staff another planet and return ore", () => {
  const s = new Sim({ ...defaults, era: 8, stock: 6 });
  for (let j = 0; j < 240; j++) s.step(30);
  assert.ok(s.towns.some((t) => t.agency.stage === 6));
  assert.ok(s.events.some((e) => e.includes("received") && e.includes("iron")));
  assert.equal(
    s.planets.reduce((n, p) => n + p.crew, 0),
    s.citizens.filter((a) => a.post >= 0).length,
  );
});
import { perform } from "../src/citizen";
import { intervene } from "../src/powers";
test("possessing controls only one agent and releases to normal decisions", () => {
  const s = new Sim(),
    a = s.citizens[0],
    b = s.citizens[1];
  const p = (a.p = s.towns[0].p);
  s.edit(p + 1, 6);
  s.control = { id: a.id, dx: 1, dy: 0, drive: false };
  const age = b.age;
  s.step();
  assert.equal(a.p, p + 1);
  assert.ok(b.age > age);
  perform(s, a, "Eat");
  assert.equal(a.food, 0);
  s.control.id = 0;
  s.step();
  assert.notEqual(a.task, "Citizen mode");
  intervene(s, "Stasis", a.p, 0, 1, 3);
  const start = a.age;
  s.step();
  assert.equal(a.age, start);
  s.step();
  s.step();
  s.step();
  assert.ok(a.age > start);
});
test("climate updates and extreme laws remain finite", () => {
  const s = new Sim();
  intervene(s, "Winter", s.towns[0].p, 1);
  for (let i = 0; i < 50; i++) s.step(10);
  assert.ok(s.air.every((c) => Object.values(c).every(Number.isFinite)));
  assert.ok(s.air.some((c) => c.snow > 0));
});
test("freight reserves a carrier, persists escrow and refunds a broken route", () => {
  const s = new Sim(),
    [a, b] = s.towns;
  a.counts[14] = 1;
  a.stock[11] = 1;
  dispatch(s, a, b, 11, 1);
  assert.equal(s.trips.length, 0);
  const cash = b.budget;
  a.stock[11]++;
  dispatch(s, a, b, 11, 1);
  assert.equal(a.stock[11], 0);
  assert.equal(b.budget + s.trips[0].escrow, cash);
  const t = load(save(s));
  t.edit(t.trips[0].path[1], 2);
  transit(t, 1);
  assert.equal(t.trips.length, 0);
  assert.equal(t.towns[0].stock[11], 2);
  assert.equal(t.towns[1].budget, cash);
  assert.equal(t.towns[0].budget, a.budget);
});

import { connect } from "../src/industry";
test("connected terminals consume stone and steel before rail freight can run", () => {
  const s = new Sim(),
    [a, b] = s.towns;
  const road = s.nav.corridor(a.p, b.p);
  assert.ok(road.length > 2);
  assert.ok(
    road.every(
      (k) => s.land.tiles[k] >= 15 && !s.houses.some((h) => h.p === k),
    ),
  );
  for (const t of [a, b]) {
    t.counts[14] = t.counts[15] = 1;
    t.city.known[5] = true;
  }
  const stone = a.stock[1];
  a.stock[10] = 20;
  connect(s, a);
  assert.ok(road.every((p) => s.land.routes[p] === 1));
  assert.ok(a.stock[1] < stone);
  connect(s, a);
  assert.ok(road.every((p) => s.land.routes[p] === 3));
  assert.ok(a.stock[10] < 20);
  a.stock[8] = 10;
  a.stock[11] = 1;
  dispatch(s, a, b, 2, 1);
  assert.equal(s.trips[0].mode, 6);
  assert.ok(a.stock[8] < 10);
  const copy = load(save(s));
  assert.deepEqual(copy.land.routes, s.land.routes);
  s.edit(road[1], 2);
  assert.ok(!s.nav.corridor(a.p, b.p).includes(road[1]));
});

import { applyCommand, type Command } from "../src/replay";
test("an interval replays possession, camera level of detail, edits, weather and step widths", () => {
  const s = new Sim(),
    a = s.citizens[0],
    copy = load(save(s));
  const commands: Command[] = [
    1,
    1,
    1,
    { type: "focus", p: 1 },
    { type: "power", name: "Rain", p: a.p, r: 1 },
    { type: "possess", id: a.id },
    { type: "move", dx: 1, dy: 0 },
    1,
    { type: "act", cmd: "Eat" },
    { type: "possess", id: 0 },
    {
      type: "modify",
      id: a.id,
      creativity: 1,
      strength: 1,
      intellect: 1,
      frozen: false,
      traits: [...a.traits],
    },
    30,
    30,
    { type: "rules", o: { sea: 1 } },
    5,
    1,
    1,
    1,
    30,
    { type: "mark", id: a.id, name: a.name, p: a.p },
  ];
  commands.forEach((v) => applyCommand(s, v));
  structuredClone(commands).forEach((v) => applyCommand(copy, v));
  assert.equal(JSON.parse(save(s)).checksum, JSON.parse(save(copy)).checksum);
});

import { recall, talk, reflect, preference } from "../src/mind";
test("news propagates by contact, fear alters risk and experience consolidates", () => {
  const s = new Sim(),
    [a, b, c] = s.citizens;
  s.tick = 200;
  for (const person of [a, b, c]) {
    person.mind.local = [];
    person.traits[1] = 1;
    person.traits[7] = 0;
    person.p = a.p;
  }
  const original = preference(b, s, "Explore", a.p);
  recall(a, "Lost home", 199, -1, 9);
  talk(s, b, a);
  assert.equal(b.mind.avoid, a.p);
  assert.ok(preference(b, s, "Explore", a.p) < original);
  talk(s, c, b);
  assert.equal(c.mind.local.length, 0);
  s.tick += 16;
  talk(s, c, b);
  assert.equal(c.mind.local[0].text, "Lost home");
  s.tick += 70;
  reflect(c, s.towns[c.town], s);
  assert.equal(c.mind.core[0].weight, 7);
  assert.equal(c.mind.local.length, 0);
  assert.ok(c.mind.mood.Fear > 0);
  for (let j = 0; j < 30; j++) recall(c, "experience " + j, s.tick);
  assert.equal(c.mind.local.length, 6);
});
test("warming displaces coastal households and cancels title to flooded property", () => {
  const s = new Sim(),
    a = s.citizens[0],
    h = s.houses.find((b) => b.type === 0)!;
  s.land.height[h.p] = 75;
  a.p = a.home = a.account.property = h.p;
  s.warming = 2.1;
  s.tick = 1199;
  s.step();
  assert.equal(s.o.sea, 1);
  assert.equal(s.land.tiles[h.p], 2);
  assert.notEqual(a.p, h.p);
  assert.equal(a.account.property, -1);
  assert.ok(!s.houses.includes(h));
});
test("navigation expands a local field only once for repeated requests", () => {
  const s = new Sim(),
    p = s.towns[0].p;
  for (let i = 1; i <= 8; i++) s.edit(p + i, 6);
  assert.equal(s.nav.step(p, p + 8), p + 1);
  const first = s.nav.expanded;
  for (let j = 0; j < 500; j++) assert.equal(s.nav.step(p, p + 8), p + 1);
  assert.equal(first, s.nav.expanded);
  assert.ok(first < 200);
  s.edit(p + 1, 13);
  assert.notEqual(s.nav.step(p, p + 8), p + 1);
});
import { reserve, work } from "../src/market";
test("mining conserves the remaining deposit across saves, gifts transfer existing meals", () => {
  const s = new Sim(),
    [a, b] = s.citizens,
    t = s.towns[a.town];
  const p = a.p;
  s.land.ore[p] = 2;
  const start = reserve(s, p),
    inventory = t.stock[1] + t.stock[4];
  a.task = "Mine";
  work(s, a, t, 1);
  const copy = load(save(s));
  assert.equal(reserve(s, p), reserve(copy, p));
  work(copy, copy.citizens[0], copy.towns[a.town], 500);
  assert.equal(reserve(copy, p), 0);
  const after = copy.towns[a.town].stock;
  assert.ok(Math.abs(after[1] + after[4] - inventory - start) < 1e-8);
  s.tick = 100;
  a.hunger = 10;
  a.traits[1] = 1;
  a.traits[2] = 0;
  a.food = 1;
  b.food = 0;
  b.hunger = 90;
  b.p = p;
  talk(s, a, b);
  assert.deepEqual([a.food, b.food], [0, 1]);
  assert.ok(b.mind.local.some((v) => v.text.includes(a.name)));
});
test("a co-located scholar transfers knowledge through the study task", () => {
  const s = new Sim(),
    [student, , teacher] = s.citizens,
    t = s.towns[0];
  student.p = teacher.p = t.p;
  student.education = 0;
  student.age = 10;
  teacher.education = 1;
  teacher.job = 4;
  teacher.task = student.task = "Study";
  s.near.set(s.cell(t.p), [student, teacher]);
  s.interact(student, t, 1);
  assert.ok(teacher.rep > 0);
  assert.ok(student.education > 0.002);
  assert.ok(student.mind.skills[4] > 0.001);
  assert.equal(student.mind.skills[0], 0);
});
