import { test } from "node:test";
import assert from "node:assert/strict";
import { Sim } from "../src/sim";
import { intervene } from "../src/powers";
import { dispatch, transit } from "../src/industry";
import { advanceReal, catchUp, seconds } from "../src/clock";
import { save, load } from "../src/save";
test("river cuts a road, crew builds, crosses, allows cargo and rebuilds", () => {
  const s = new Sim(),
    [a, b] = s.towns;
  const original = s.nav.corridor(a.p, b.p),
    p = original[Math.floor(original.length / 2)];
  assert.ok(original.length > 3);
  for (const t of s.towns) {
    t.stock.fill(100);
    t.budget = 100;
  }
  intervene(s, "River", p, 0);
  assert.equal(s.nav.corridor(a.p, b.p).length, 0);
  assert.equal(s.nav.step(p + 1, p), p + 1);
  const visits = s.traffic[p];
  for (let i = 0; i < 95; i++) s.step();
  assert.equal(s.land.tiles[p], 16);
  assert.ok(s.traffic[p] > visits);
  assert.ok(s.nav.corridor(a.p, b.p).includes(p));
  a.counts[14] = 1;
  a.stock[11] = 5;
  a.stock[7] = 50;
  dispatch(s, a, b, 6, 1);
  assert.ok(
    s.trips.some((t) => t.item === 6 && t.path.includes(p) && t.mode === 5),
  );
  const old = b.stock[6];
  for (let i = 0; i < 300; i++) {
    s.tick++;
    transit(s, 1);
  }
  assert.ok(b.stock[6] >= old + 1);
  intervene(s, "River", p, 0);
  for (let i = 0; i < 130; i++) s.step();
  assert.equal(s.land.tiles[p], 16);
});
test("one real day across clock rollover, offline cap and saved fraction", () => {
  const s = new Sim();
  s.clock.real = true;
  advanceReal(s, 120005);
  assert.equal(seconds(s), 120);
  const b = load(save(s));
  advanceReal(b, 86400000 - 120005, true);
  assert.equal(seconds(b), 86400);
  assert.equal(b.tick, 10);
  assert.equal(catchUp(s, 999, 33), 0);
  assert.equal(catchUp(s, 0, 864000000), 604800000);
});
import { applyCommand } from "../src/replay";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { perform, move } from "../src/citizen";
import { createLife } from "../src/human";
const config = {
  name: "Lina Lake",
  town: 0,
  scenario: 2,
  trait: 1,
  skill: 3,
  cash: 50,
  job: 3,
  skin: 1,
  style: 1,
  shirt: 1,
  hair: 1,
  creative: 0,
};
test("v3 save migrates to v4 with its people and settlement data intact", () => {
  const raw = gunzipSync(
    readFileSync("tests/fixtures/genesis-2.json.gz"),
  ).toString();
  const d = JSON.parse(JSON.parse(raw).payload);
  const s = load(raw);
  assert.deepEqual(s.citizens, d.citizens);
  assert.deepEqual(s.towns, d.towns);
  assert.equal(s.clock.offset, 0);
  assert.equal(JSON.parse(save(s)).version, 4);
  s.step();
});
test("one citizen earns money, eats, socializes, walks, builds, sleeps and resumes", () => {
  const s = new Sim(),
    count = s.total();
  createLife(s, config);
  const a = s.index.get(s.player)!,
    l = s.lives[a.id],
    t = s.towns[0],
    p = a.p;
  assert.equal(a.name, config.name);
  assert.equal(s.total(), count + 1);
  const doIt = (cmd: string) => perform(s, a, cmd);
  doIt("Apply2");
  const cash = a.money,
    goods = t.stock[9];
  doIt("Work");
  assert.ok(a.money > cash);
  assert.equal(t.stock[9], goods + 1);
  const balance = a.money,
    food = t.stock[2];
  doIt("Buy");
  doIt("Eat");
  assert.equal(t.stock[2], food - 1);
  assert.ok(a.money < balance);
  assert.equal(a.hunger, 0);
  const neighbor = s.citizens[0];
  neighbor.p = a.p;
  doIt("Talk");
  assert.ok(a.history.at(-1)?.includes("Talked with"));
  assert.ok(Object.keys(a.mind.opinion).length);
  doIt("Timber");
  doIt("Timber");
  doIt("Stone");
  const n = s.o.size;
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, -1],
    [0, 1],
  ]) {
    const k = p + dx + dy * n;
    if (
      ![5, 6, 7, 8, 10, 12].includes(s.land.tiles[k]) ||
      s.houses.some((h) => h.p === k)
    )
      continue;
    applyCommand(s, { type: "move", dx, dy });
    move(s, a);
    break;
  }
  assert.notEqual(a.p, p);
  applyCommand(s, { type: "move", dx: 0, dy: 0 });
  doIt("Claim");
  for (let i = 0; i < 5; i++) doIt("Build");
  assert.equal(a.account.property, a.p);
  assert.ok(s.houses.some((h) => h.p === a.p && h.type === 0));
  doIt("Enter");
  doIt("+Bed");
  doIt("!Bed");
  assert.equal(a.energy, 100);
  assert.equal(l.inside, a.p);
  applyCommand(s, { type: "possess", id: 0 });
  const u = load(save(s));
  assert.deepEqual(u.index.get(a.id), a);
  assert.deepEqual(u.lives[a.id], l);
  assert.deepEqual(u.homes[a.p].items, ["Bed"]);
  applyCommand(u, { type: "possess", id: u.player });
  for (let i = 0; i < 5; i++) u.step(30);
  assert.equal(u.control.id, a.id);
  assert.equal(u.index.get(a.id)?.name, a.name);
  assert.ok(Number.isFinite(u.lives[a.id].thirst));
});
import { dream } from "../src/culture";
import { talk } from "../src/mind";
test("hypotheses need local evidence or contact and dreams persist", () => {
  const s = new Sim(),
    [a, b] = s.citizens;
  a.p = s.towns[0].p;
  b.p = s.towns[1].p;
  for (let i = 0; i < 2; i++) intervene(s, "Rain", a.p, 1);
  assert.ok(a.mind.psyche?.hypothesis);
  assert.ok(!Boolean(b.mind.psyche));
  b.p = a.p;
  talk(s, b, a, true);
  assert.equal(b.mind.psyche?.hypothesis, a.mind.psyche?.hypothesis);
  for (let i = 0; i < 100; i++) {
    s.tick++;
    dream(s, a);
  }
  assert.ok(a.mind.psyche?.dream);
  assert.deepEqual(load(save(s)).causes, s.causes);
});
import { compute, hierarchy, supported } from "../src/universe";
import { defaults } from "../src/world";
test("two generations of laboratory worlds require live infrastructure and persist independently", () => {
  function provision(s: Sim) {
    const t = s.towns[0],
      a = s.citizens[0];
    t.city.known[9] = true;
    t.city.grid = true;
    t.counts[9] = 1;
    t.stock[8] = 10;
    t.stock[9] = 10;
    a.education = 0.9;
    a.job = 4;
    compute(s);
  }
  const s = new Sim({ ...defaults, era: 8 });
  provision(s);
  const child = s.virtual!.world;
  assert.ok(supported(s));
  assert.equal(child.tick, 1);
  assert.equal(s.tick, 0);
  provision(child);
  const deep = child.virtual!.world;
  provision(deep);
  assert.equal(deep.virtual, null);
  s.towns[0].stock[8] = 0;
  compute(s);
  assert.equal(child.tick, 1);
  assert.equal(s.virtual!.online, false);
  const alt = load(save(s));
  alt.towns[0].stock[8] = 5;
  compute(alt);
  assert.equal(alt.virtual!.world.tick, 2);
  assert.equal(s.virtual!.world.tick, 1);
  assert.equal(hierarchy(alt, []).length, 3);
  intervene(alt.virtual!.world, "Rain", child.towns[0].p, 2);
  assert.notEqual(child.weather, alt.virtual!.world.weather);
  assert.equal(
    JSON.parse(save(alt)).checksum,
    JSON.parse(save(load(save(alt)))).checksum,
  );
});
test("a wide river across a bend is rebuilt along the submerged alignment", () => {
  const s = new Sim(),
    [a, b] = s.towns,
    route = s.nav.corridor(a.p, b.p);
  const bend = route.findIndex(
    (p, i) =>
      i > 5 && i < route.length - 5 && route[i + 1] - p !== p - route[i - 1],
  );
  assert.ok(bend > 0);
  intervene(s, "River", route[bend], 2);
  assert.equal(s.nav.corridor(a.p, b.p).length, 0);
  for (let j = 0; j < 90; j++) s.step();
  assert.ok(s.nav.corridor(a.p, b.p).length);
  assert.ok(s.causes.some((x) => x.source && x.text.includes("completed")));
});
test("high speed uses explicit strides and blocked citizen routes stay on land", () => {
  const s = new Sim();
  createLife(s, config);
  const a = s.index.get(s.player)!,
    p = a.p;
  s.edit(p + 1, 6);
  applyCommand(s, { type: "move", dx: 1, dy: 0 });
  applyCommand(s, { type: "accelerate", width: 30 });
  assert.equal(a.p, p);
  applyCommand(s, { type: "stride" });
  assert.equal(a.p, p + 1);
  s.edit(p + 2, 1);
  applyCommand(s, { type: "stride" });
  assert.equal(a.p, p + 1);
  applyCommand(s, { type: "move", dx: 0, dy: 0 });
  perform(s, a, "Walk " + p);
  applyCommand(s, { type: "stride" });
  assert.equal(a.p, p);
});
test("a ferry moves passengers without converting wide water into walkable land", () => {
  const s = new Sim({ ...defaults, era: 0 }),
    [a, b] = s.towns;
  const path = s.nav.corridor(a.p, b.p);
  for (const p of path.slice(8, 17)) s.edit(p, 4);
  for (let i = 0; i < 100; i++) s.step();
  const f = s.spans.find((v) => v.open && v.kind === "Ferry");
  assert.ok(f);
  const person = s.citizens[0];
  person.p = f.a;
  person.money = 10;
  assert.equal(perform(s, person, "Ferry"), "Crossed by ferry");
  assert.equal(person.p, f.b);
  assert.ok(f.deck.every((k) => s.land.tiles[k] < 5));
});
import { depart, travel } from "../src/bridges";
import { localAlignment } from "../src/clock";
test("migration physically traverses the restored deck and resumes from an intermediate save", () => {
  const s = new Sim(),
    [a, b] = s.towns;
  const route = s.nav.corridor(a.p, b.p),
    p = route[24];
  intervene(s, "River", p, 1);
  const person = s.citizens.find((k) => k.town === 0)!;
  person.p = a.p;
  assert.equal(depart(s, person, 1), false);
  for (let i = 0; i < 95; i++) s.step();
  person.p = a.p;
  assert.ok(depart(s, person, 1));
  travel(s, person, 8);
  assert.notEqual(person.p, a.p);
  assert.notEqual(person.p, b.p);
  const t = load(save(s)),
    passenger = t.index.get(person.id)!;
  const visits = t.traffic[p];
  for (let i = 0; i < 100; i++) travel(t, passenger, 1);
  assert.equal(passenger.town, 1);
  assert.equal(passenger.p, b.p);
  assert.ok(t.traffic[p] > visits);
});
test("device alignment moves forward across midnight only once", () => {
  const s = new Sim();
  s.clock.real = true;
  advanceReal(s, 86300000, true);
  const time = 12345;
  advanceReal(s, localAlignment(s, time), true);
  assert.equal(seconds(s), 86412);
  assert.equal(localAlignment(s, time), 0);
});
test("a widening brush retires the old worksite and replans on the new banks", () => {
  const s = new Sim(),
    [a, b] = s.towns;
  const p = s.nav.corridor(a.p, b.p)[34];
  intervene(s, "River", p, 0);
  s.step();
  assert.equal(s.spans[0].deck.length, 1);
  intervene(s, "River", p, 2);
  for (let i = 0; i < 120; i++) s.step();
  assert.ok(s.nav.corridor(a.p, b.p).length);
  assert.ok(s.spans.some((b) => b.deck.length >= 5 && b.open));
});
import { evolvePlanets } from "../src/galaxy";
import { cycle } from "../src/climate";
test("reality settings influence rainfall and heat, and persist through save", () => {
  const s = new Sim(),
    t = new Sim();
  s.weather = t.weather = "Rain";
  applyCommand(s, {
    type: "rules",
    o: { rainfall: 2, climate: 12, density: 1.2 },
  });
  cycle(s);
  cycle(t);
  assert.ok(s.air[3].rain === 2 * t.air[3].rain);
  assert.ok(s.air[3].temp > t.air[3].temp);
  assert.equal(load(save(s)).o.density, 1.2);
});
test("a living distant population advances before contact, then exchanges research", () => {
  const s = new Sim(),
    i = s.planets.findIndex((p) => p.native.people > 0);
  assert.ok(i >= 0);
  const body = s.planets[i],
    t = s.towns[0],
    a = s.citizens[0];
  evolvePlanets(s, 30);
  assert.equal(body.native.contact, 0);
  assert.ok(body.native.year > 0);
  t.agency.workers = [a.id];
  a.post = i;
  body.crew = 1;
  body.stores = 10;
  t.city.grid = true;
  t.counts[9] = 1;
  t.stock[8] = 1;
  evolvePlanets(s, 70);
  assert.equal(body.native.contact, 70);
  assert.ok(t.science > 0);
  assert.ok(t.stock[8] < 1);
  assert.deepEqual(load(save(s)).planets, s.planets);
});
test("jumps pay stamina, respect gravity and never bypass a water tile", () => {
  const s = new Sim();
  createLife(s, config);
  const a = s.index.get(s.player)!,
    p = a.p;
  s.edit(p + 1, 4);
  s.edit(p + 2, 6);
  s.land.height[p + 2] = s.land.height[p];
  perform(s, a, "Jump");
  assert.equal(a.p, p);
  s.edit(p + 1, 6);
  perform(s, a, "Jump");
  assert.equal(a.p, p + 2);
  assert.equal(s.lives[a.id].stamina, 92);
});
