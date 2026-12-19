import { test } from "node:test";
import assert from "node:assert/strict";
import { Sim } from "../src/sim";
test("citizens travel, form families, build and eat", () => {
  const s = new Sim();
  for (let i = 0; i < 500; i++) s.step();
  assert.ok(s.traffic.some((x) => x > 10));
  assert.ok(s.citizens.some((a) => a.partner));
  assert.ok(s.houses.length > 10);
  assert.ok(s.births > 0);
  assert.ok(s.citizens.some((a) => !a.food));
});
test("drought raises food prices and affects production", () => {
  const a = new Sim(),
    b = new Sim();
  b.weather = "Drought";
  b.until = 1000;
  for (let i = 0; i < 400; i++) {
    a.step();
    b.step();
  }
  assert.ok(b.towns[0].prices[2] > a.towns[0].prices[2]);
  assert.ok(a.towns[0].science > 0 && a.towns[0].gdp > 0);
});
test("leadership, fire, wildlife and historical record", () => {
  const s = new Sim();
  s.fires = [s.land.tiles.indexOf(7)];
  const wildlife = structuredClone(s.animals);
  for (let i = 0; i < 130; i++) s.step();
  assert.notDeepEqual(wildlife, s.animals);
  assert.ok(s.towns.every((t) => t.leader && t.counts[0] > 4));
  assert.ok(
    s.events.some((e) => e.includes("took office")) && s.population.length,
  );
});
import { load, save } from "../src/save";
import { intervene } from "../src/powers";
test("restore and resume reproduce the same future", () => {
  const s = new Sim();
  for (let i = 0; i < 89; i++) s.step();
  const data = save(s),
    b = load(data);
  assert.throws(() => load(data.replace("Haven", "Broken")));
  for (let i = 0; i < 140; i++) {
    s.step();
    b.step();
  }
  assert.equal(JSON.parse(save(s)).checksum, JSON.parse(save(b)).checksum);
});
test("brush edits and freezing affect actual state", () => {
  const s = new Sim(),
    a = s.citizens[0];
  intervene(s, "Freeze", a.p, 0);
  intervene(s, "Forest", a.p, 0);
  const age = a.age;
  s.step();
  assert.equal(s.land.tiles[a.p], 7);
  assert.equal(a.age, age);
});
test("a century of accelerated time supports later generations", () => {
  const s = new Sim();
  for (let j = 0; j < 4000; j++) s.step(30);
  assert.equal(s.tick, 120000);
  assert.ok(s.citizens.some((a) => a.parents.length && a.age < 16));
  assert.ok(s.deaths > 0 && s.total() <= s.o.limit);
  assert.equal(s.index.size, s.citizens.length);
  assert.ok(s.nav.fields.size <= 48 && s.population.length <= 600);
  for (const t of s.towns)
    assert.ok(t.stock.every((v) => Number.isFinite(v) && v >= 0));
});
test("grouped population is separate from citizens", () => {
  const s = new Sim({ ...new Sim().o, population: 10000, limit: 10000 });
  assert.equal(s.citizens.length, 1200);
  assert.equal(s.total(), 10000);
  s.step(30);
  assert.ok(s.total() <= 10000);
});
import { key } from "../src/world";
test("legacy saves recover missing bookmarks and preserve distant-agent cadence", () => {
  const s = new Sim();
  s.focus = 0;
  const m = JSON.parse(save(s)),
    d = JSON.parse(m.payload);
  delete d.bookmarks;
  m.payload = JSON.stringify(d);
  m.version = 1;
  m.checksum = key(m.payload);
  const restored = load(JSON.stringify(m));
  assert.deepEqual(restored.bookmarks, []);
  for (let i = 0; i < 90; i++) {
    s.step();
    restored.step();
  }
  assert.equal(
    JSON.parse(save(s)).checksum,
    JSON.parse(save(restored)).checksum,
  );
});
test("all power commands keep a serializable simulation", async () => {
  const { powers, rules } = await import("../src/powers");
  const s = new Sim(),
    p = s.towns[0].p;
  for (const group of Object.values(powers))
    for (const name of group) intervene(s, name, p, 1);
  rules(s, { sea: 10, age: 0 });
  for (let i = 0; i < 70; i++) s.step();
  assert.equal(load(save(s)).tick, 70);
});
test("disasters remove housing and mortality survives the next health update", () => {
  const s = new Sim();
  const home = s.houses.find((h) => h.type === 0)!;
  const a = s.citizens[0];
  a.p = home.p;
  intervene(s, "Meteor", a.p, 0);
  assert.ok(!s.houses.includes(home));
  s.step();
  assert.ok(!s.index.has(a.id));
});
