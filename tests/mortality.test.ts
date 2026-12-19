import { test } from "node:test";
import assert from "node:assert/strict";
import { Sim, dist } from "../src/sim";
import { intervene, overlay } from "../src/powers";
import { applyCommand } from "../src/replay";
import { defaults, key } from "../src/world";
import { save, load } from "../src/save";
import { cohorts, demographics } from "../src/cohorts";

const world = (population = 115464) =>
  new Sim({ ...defaults, population, limit: population + 1000 });

function census(s: Sim, initial: number) {
  assert.equal(s.total(), initial + s.births - s.deaths);
  assert.equal(s.index.size, s.citizens.length);
  assert.ok(s.citizens.every((a) => s.index.get(a.id) === a && a.health > 0));
  assert.ok(s.disasterDeaths <= s.deaths);
  let groupedDeaths = 0;
  for (const [id, t] of s.towns.entries()) {
    const g = t.city.bands;
    groupedDeaths += g.died;
    assert.equal(t.extra, g.children + g.workers + g.elders);
    const sites = s.districts[id] ?? [];
    assert.ok(sites.every((v) => v.health > 0 && v.count > 0));
    assert.equal(
      t.extra,
      sites.reduce((sum, v) => sum + v.count, 0),
    );
    assert.equal(
      t.pop,
      t.extra + s.citizens.filter((a) => a.post < 0 && a.town === id).length,
    );
  }
  assert.equal(s.deaths, s.archive.length + groupedDeaths);
}

test("115,464 residents, overlapping radius-12 meteor brushes, no survivors or replenishment", () => {
  const s = world();
  applyCommand(s, { type: "tempo", rate: 0 });
  const n = s.o.size;
  for (let y = 8; y < n; y += 16)
    for (let x = 8; x < n; x += 16) {
      const p = y * n + x;
      const expected =
        s.citizens.filter((a) => dist(p, a.p, n) <= 12).length +
        Object.values(s.districts)
          .flat()
          .reduce((sum, g) => sum + (dist(p, g.p, n) <= 12 ? g.count : 0), 0);
      const before = s.total();
      applyCommand(s, { type: "power", name: "Meteor", p, r: 12 });
      assert.equal(before - s.total(), expected);
      census(s, 115464);
    }
  assert.equal(s.total(), 0);
  assert.equal(s.disasterDeaths, 115464);
  assert.equal(s.archive.length, 1200);
  assert.equal(s.houses.length, 0);
  assert.ok(s.towns.every((t) => !t.pop && t.fallen));
  assert.equal(new Set(s.fires).size, n * n);
  assert.equal(s.fires.length, n * n);
  assert.ok(!overlay(s, "Population").some(Boolean));
  intervene(s, "Meteor", 8256, 92);
  const copy = load(save(s));
  applyCommand(copy, { type: "tempo", rate: -1 });
  applyCommand(copy, { type: "real", ms: 120000 });
  for (let i = 0; i < 40; i++) copy.step(30);
  assert.equal(copy.total(), 0);
  assert.equal(copy.births, 0);
  census(copy, 115464);
  intervene(copy, "Restore", 8256, 2);
  intervene(copy, "Human", 8256, 0);
  assert.equal(copy.total(), 1);
  assert.equal(copy.births, 0);
  census(copy, 115465);
});

test("targeted impact removes the exact district and present citizens, including visitors", () => {
  const s = world(),
    home = s.houses.find((h) => h.town === 0 && h.type === 0)!;
  const p = home.p,
    group = s.districts[0].find((g) => g.p === p)!;
  const [away, visitor, frozen, immune, crew] = s.citizens;
  away.home = p;
  away.p = 1;
  visitor.p = frozen.p = immune.p = crew.p = p;
  frozen.frozen = true;
  immune.immortal = true;
  s.relocate(crew, crew.town, 0);
  s.planets[0].crew = 1;
  s.towns[crew.town].agency.workers.push(crew.id);
  s.control.id = visitor.id;
  const lost =
    group.count +
    s.citizens.filter((a) => a.p === p && !a.immortal && a.post < 0).length;
  intervene(s, "Meteor", p, 0);
  assert.equal(s.deaths, lost);
  assert.equal(s.disasterDeaths, lost);
  assert.ok(s.index.has(away.id) && away.home === -1);
  assert.ok(!s.index.has(visitor.id) && !s.index.has(frozen.id));
  assert.equal(s.control.id, 0);
  assert.ok(immune.health > 0);
  assert.equal(crew.health, 100);
  intervene(s, "Meteor", p, 0);
  assert.equal(s.deaths, lost);
  census(s, 115464);
});

test("damage scales with intensity and distance, persists and heals in both populations", () => {
  const s = world(5000),
    p = s.towns[0].p;
  const [a, b] = s.citizens;
  a.p = p;
  b.p = p + 2;
  intervene(s, "Earthquake", p, 2, 2);
  assert.equal(a.health, 24);
  assert.equal(b.health, 43);
  const copy = load(save(s));
  const site = copy.districts[0].find((v) => v.p === p)!;
  assert.equal(site.health, 24);
  assert.equal(copy.index.get(a.id)?.health, 24);
  intervene(copy, "Heal", p, 0);
  assert.equal(site.health, 100);
  assert.equal(copy.index.get(a.id)?.health, 100);
  intervene(copy, "Earthquake", p, 0, 3);
  assert.ok(!copy.index.has(a.id));
  assert.ok(copy.index.has(b.id));
  assert.ok(!copy.districts[0].includes(site));
  census(copy, 5000);
});

test("Wildfire kills through continuing exposure at every speed including Real time and custom", () => {
  for (const rate of [-1, 1, 2, 5, 10, 50, 100, 1000, 37]) {
    const s = world(2200);
    applyCommand(s, { type: "tempo", rate });
    const p = s.towns[0].p;
    const a = s.citizens[0];
    a.p = p;
    a.frozen = true;
    const group = s.districts[0].find((g) => g.p === p)!;
    intervene(s, "Wildfire", p, 0);
    assert.equal(a.health, 62);
    assert.equal(group.health, 62);
    assert.equal(s.deaths, 0);
    if (rate === -1) {
      applyCommand(s, { type: "real", ms: 2499 });
      assert.equal(a.health, 2);
      applyCommand(s, { type: "real", ms: 1 });
      assert.equal(s.tick, 0);
    } else {
      const width = rate >= 1000 ? 30 : rate >= 100 ? 5 : 1;
      for (let i = 0; i < 5; i += width)
        applyCommand(s, { type: "accelerate", width });
    }
    assert.ok(!s.index.has(a.id), String(rate));
    assert.ok(s.disasterDeaths >= 1 + group.count, String(rate));
    assert.ok(!s.districts[0].includes(group));
    assert.equal(s.deaths, s.disasterDeaths);
    census(s, 2200);
  }
});

test("fire does not wrap across rows or multiply damage for duplicate flames, rainfall suppresses exposure", () => {
  const s = world(3);
  const [a, b, c] = s.citizens;
  for (const person of s.citizens) person.frozen = true;
  a.p = 127;
  b.p = 128;
  c.p = 126;
  s.fires = [127, 127, 127];
  s.step();
  assert.deepEqual([a.health, b.health, c.health], [85, 100, 96]);
  intervene(s, "Rain", 127, 1);
  s.step(10);
  assert.deepEqual([a.health, b.health, c.health], [85, 100, 96]);
  assert.equal(s.fires.length, 0);
});

test("mixed natural births and deaths balance across saves and explicit spawning at capacity", () => {
  const s = world();
  intervene(s, "Human", 0, 0);
  assert.equal(s.births, 0);
  intervene(s, "Meteor", 0, 0);
  assert.equal(s.disasterDeaths, 1);
  for (let i = 0; i < 60; i++) {
    s.step(30);
    census(s, 115465);
  }
  assert.ok(s.births > 0 && s.deaths > 1);
  census(load(save(s)), 115465);
  const alone = cohorts(1);
  alone.food = 100;
  demographics(alone, 5000, 1, 100);
  assert.equal(alone.born, 0);
});

test("older saves rebuild districts and town counts, include historical grouped flows once and retire zero-health citizens", () => {
  const s = world(12345);
  s.step(30);
  const previous = JSON.parse(save(s));
  const old = JSON.parse(previous.payload);
  delete old.districts;
  delete old.disasterDeaths;
  old.towns[0].pop = 999999;
  old.citizens[0].health = 0;
  old.citizens[0].frozen = true;
  old.fires = [17, 17, 17];
  old.births -= s.towns.reduce((k, t) => k + t.city.bands.born, 0);
  old.deaths -= s.towns.reduce((k, t) => k + t.city.bands.died, 0);
  previous.payload = JSON.stringify(old);
  previous.checksum = key(previous.payload);
  const copy = load(JSON.stringify(previous));
  assert.deepEqual(copy.fires, [17]);
  assert.equal(copy.births, s.births);
  assert.equal(copy.deaths, s.deaths + 1);
  census(copy, 12345);
  const again = load(save(copy));
  census(again, 12345);
  assert.equal(again.deaths, copy.deaths);
});
