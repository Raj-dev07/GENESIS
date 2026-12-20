import { identity, room, humanAction } from "../src/human";
import { archiveCount, archived } from "../src/archive";
import { test } from "node:test";
import assert from "node:assert/strict";
import { birthChance, date, Sim } from "../src/sim";
import { defaults, key } from "../src/world";
import { cohorts, demographics } from "../src/cohorts";
import { market } from "../src/market";
import { save, load } from "../src/save";
import { advanceReal, seconds } from "../src/clock";
import { bridges } from "../src/bridges";
import { row } from "../src/panels";
import { preference } from "../src/preferences";
import { develop } from "../src/industry";

test("birth odds compound per elapsed day and the world calendar agrees at month boundaries", () => {
  for (const days of [1, 2, 3, 10])
    assert.ok(
      Math.abs(1 - birthChance(days) - (1 - birthChance(1)) ** days) < 1e-12,
    );
  assert.equal(date(1199), "Year 1 · Winter · Month 12 · Day 10");
  assert.equal(date(1200), "Year 2 · Spring · Month 1 · Day 1");
});
test("zero-day demographics is a no-op and a tiny cohort preserves shared reserves", () => {
  const g = cohorts(100);
  const copy = structuredClone(g);
  assert.equal(demographics(g, 0, 1, 100), 100);
  assert.deepEqual(g, copy);
  const s = new Sim({ ...defaults, population: 1205, limit: 1205 }),
    t = s.towns[0];
  t.stock[2] = 1000;
  market(
    s,
    t,
    s.citizens.filter((a) => !a.town),
    1,
  );
  assert.ok(t.stock[2] > 950);
});
test("two adjacent maintenance deadlines close independent spans in place and invalidate navigation", () => {
  const s = new Sim();
  s.towns[0].budget = 0;
  for (const p of [510, 620]) {
    s.edit(p, 16);
    s.spans.push({
      a: p - 1,
      b: p + 1,
      d: 1,
      deck: [p],
      bed: [4],
      kind: "Steel",
      town: 0,
      route: 0,
      demand: 1,
      cost: 5,
      resource: 0,
      crew: 0,
      progress: 1,
      durability: 20,
      open: true,
      paid: true,
    });
  }
  s.tick = 600;
  bridges(s, 1);
  assert.equal(s.spans.length, 2);
  assert.ok(
    s.spans.every((v) => !v.open && !v.paid && s.land.tiles[v.deck[0]] === 4),
  );
  assert.equal(
    s.events.filter((e) => e.includes("closed a crossing")).length,
    2,
  );
  assert.equal(s.cuts.length, 0);
});
test("loaded identities, clocks, control state and nested census are checked before use", () => {
  const s = new Sim(),
    envelope = JSON.parse(save(s));
  function revise(edit: (data: any) => void) {
    const data = JSON.parse(envelope.payload);
    edit(data);
    const payload = JSON.stringify(data);
    return JSON.stringify({ ...envelope, payload, checksum: key(payload) });
  }
  for (const raw of [
    "null",
    '{"version":4,"payload":null}',
    revise((d) => (d.next = 1)),
    revise((d) => (d.o.age = -1)),
    revise((d) => (d.control = null)),
    revise((d) => d.archive.push(d.citizens[0])),
  ])
    assert.throws(() => load(raw), /Invalid|Unexpected/);
  const child = new Sim({ ...defaults, population: 1, limit: 80 });
  child.depth = 1;
  child.towns[0].city.bands.workers = 80;
  child.districts[0] = [{ p: child.towns[0].p, count: 80, health: 100 }];
  s.virtual = { host: 0, online: true, world: child };
  assert.throws(() => load(save(s)), /universe bounds/);
});
test("clock bounds very large elapsed intervals and preserves sub-tick offsets", () => {
  const s = new Sim({ ...defaults, population: 0 });
  s.clock.offset = 237;
  advanceReal(s, Number.MAX_VALUE);
  assert.equal(seconds(s), 604800);
  assert.equal(s.clock.offset, 237);
});
test("deaths free friendship slots, single-parent births link once, similarly named towns log separately", () => {
  const s = new Sim();
  const [a, b] = s.citizens;
  a.friends.push(b.id);
  b.health = 0;
  s.reap();
  assert.ok(!a.friends.includes(b.id));
  const child = s.spawn(a.town, a.p, 0, a);
  assert.deepEqual(child.parents, [a.id]);
  assert.deepEqual(a.children, [child.id]);
  const [x, y] = s.towns;
  y.name = x.name + " 6";
  const n = x.city.log.length;
  s.event(y.name + " held an election");
  assert.equal(x.city.log.length, n);
  assert.equal(s.news.at(-1)?.p, y.p);
  x.city.known.fill(false);
  develop(s, x, [], 120);
  assert.ok(!Object.hasOwn(x.city.known, "-1"));
});
test("inspector labels and values are text, preferences tolerate unavailable storage", () => {
  assert.equal(
    row("<field>", "A&B"),
    '<div class="row"><span>&lt;field&gt;</span><strong>A&amp;B</strong></div>',
  );
  assert.deepEqual(preference("favorites", []), []);
});

test("older biographies page out without losing identities, family links or save compatibility", () => {
  const s = new Sim({ ...defaults, population: 0 });
  for (let i = 0; i < 2050; i++) {
    const person = s.spawn(0, s.towns[0].p, 28);
    if (i === 0) person.children = [2];
    person.health = 0;
  }
  s.reap();
  assert.ok(s.archive.length <= 2048);
  assert.equal(archiveCount(s), 2050);
  const copy = load(save(s));
  assert.equal(archiveCount(copy), 2050);
  assert.deepEqual(archived(copy, 1)?.children, [2]);
  assert.deepEqual(archived(copy, 1), archived(s, 1));
  assert.equal(save(copy, 0), save(s, 0));
});

test("water at the opposite edge is out of reach and empty transfers consume no electricity", () => {
  const s = new Sim(),
    a = s.citizens[0],
    t = s.towns[a.town],
    life = (s.lives[a.id] = identity());
  s.land.tiles.fill(6);
  a.p = 127;
  s.land.tiles[128] = 4;
  assert.match(humanAction(s, a, "Drink")!, /Find a river/);
  assert.match(humanAction(s, a, "Wash")!, /Find a river/);
  life.inside = a.p;
  s.homes[a.p] = { ...room(), power: true, items: ["Fridge"] };
  t.city.grid = true;
  t.stock[8] = 1;
  assert.equal(humanAction(s, a, "<Fridge"), "No food to move");
  assert.equal(t.stock[8], 1);
  humanAction(s, a, ">Fridge");
  assert.equal(t.stock[8], 0.9);
  assert.equal(s.homes[a.p].food, 1);
});
test("reverse field eviction preserves a recently visited destination", () => {
  const s = new Sim(),
    p = 64 * 129;
  s.land.tiles.fill(6);
  const destinations = Array.from(
    { length: 49 },
    (_, i) => p + 1 + (i % 7) + 128 * Math.floor(i / 7),
  );
  for (const to of destinations.slice(0, 48)) s.nav.step(p, to);
  s.nav.step(p, destinations[0]);
  s.nav.step(p, destinations[48]);
  assert.equal(s.nav.fields.size, 48);
  assert.ok(s.nav.fields.has(destinations[0]));
  assert.ok(!s.nav.fields.has(destinations[1]));
});
