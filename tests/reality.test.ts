import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { Sim } from "../src/sim";
import { defaults } from "../src/world";
import { save, load } from "../src/save";
import { survey, visible, convey } from "../src/frontier";
import { applyCommand } from "../src/replay";
import { skyAt } from "../src/planet";
import { erosion, works, circuit } from "../src/services";
import { develop, manufacture } from "../src/industry";
import { runProgram } from "../src/digital";
import { work, market } from "../src/market";
import { intervene, overlay } from "../src/powers";
import { perform, move } from "../src/citizen";
const start = () =>
  new Sim({ ...defaults, seed: "Delta", limit: 160, beginning: 1 });
test("the beginning has no inherited institutions and can bootstrap from contact and labor", () => {
  const s = start();
  assert.equal(s.total(), 100);
  assert.equal(s.houses.length, 0);
  assert.ok(!s.land.tiles.some((v) => v >= 15));
  assert.ok(
    s.towns.every(
      (t) =>
        !t.leader &&
        !t.budget &&
        !t.city.known.some(Boolean) &&
        !t.stock.some(Boolean) &&
        t.rule === "None",
    ),
  );
  assert.ok(s.languages.every((l) => !l.name));
  assert.ok(
    s.citizens.every((a) => a.money === 0 && !a.account.bank && a.home < 0),
  );
  assert.ok(s.animals.length > 0);
  for (let i = 0; i < 1200; i++) s.step();
  assert.ok(s.houses.length);
  assert.ok(
    s.towns.some((t) => t.band?.village && t.city.known[0] && t.band?.mint),
  );
  assert.ok(
    s.causes.some(
      (e) => e.source && s.causes.some((parent) => parent.id === e.source),
    ),
  );
  const u = load(save(s));
  for (let k = 0; k < 10; k++) {
    u.step(30);
    s.step(30);
  }
  assert.equal(save(u, 0), save(s, 0));
});
test("limited vision, retained discoveries and delayed peer knowledge", () => {
  const s = start(),
    a = s.citizens[0],
    b = s.citizens.find((peer) => peer.town === a.town && peer !== a)!,
    p = 40 * s.o.size + 60;
  a.p = b.p = p;
  s.edit(p + 1, 11);
  assert.equal(visible(s, p, p + 2), false);
  s.edit(p + 1, 6);
  assert.ok(visible(s, p, p + 2));
  s.land.ore[p] = 3;
  survey(s, a);
  b.mind.mood.Trust = 100;
  convey(s, b, a);
  assert.equal(b.mind.field!.seen.length, 0);
  s.tick++;
  convey(s, b, a);
  assert.equal(b.mind.field!.seen[0].from, a.id);
  assert.ok(b.mind.field!.seen[0].confidence < 1);
  assert.equal(s.towns[0].band!.contacts.length, 0);
});
test("authentic pre-4.0 export continues with the original people", () => {
  const raw = gunzipSync(
    readFileSync("tests/fixtures/genesis-3.json.gz"),
  ).toString();
  const s = load(raw);
  assert.equal(s.total(), 24);
  assert.equal(s.tick, 30);
  const u = load(save(s));
  s.step(10);
  u.step(10);
  assert.deepEqual(u.citizens, s.citizens);
  assert.deepEqual(u.towns, s.towns);
});
test("local solar time, rotation, polar season, tides and opposite hemispheres", () => {
  const o = { ...defaults, tilt: 30 },
    summer = 30 * 86400,
    here = skyAt(o, 64, summer, true),
    far = skyAt(o, 127 * 128 + 64, summer, true);
  assert.equal(here.daylight, 24);
  assert.equal(far.daylight, 0);
  assert.ok(skyAt(o, 64 * 128 + 64, 43200, true).light > 0.99);
  assert.ok(skyAt(o, 64 * 128, 43200, true).light < -0.99);
  assert.ok(
    skyAt({ ...o, tilt: 0, rotation: 2 }, 64 * 128 + 64, 86400 * 9, false)
      .light < -0.99,
  );
  assert.notEqual(here.tide, skyAt(o, 64, summer + 21000, true).tide);
});
test("broken utility roads cut production, restoration and paid maintenance restore service", () => {
  const s = new Sim({ ...defaults, era: 8, population: 4 }),
    t = s.towns[0],
    a = s.citizens[0];
  const p = t.p;
  for (let i = 0; i <= 5; i++) s.edit(p + i, i === 5 ? 6 : 15);
  t.counts[7] = 1;
  s.houses.push({ p: p + 5, type: 7, town: 0, start: 0 });
  t.stock[8] = 5;
  develop(s, t, [a], 1);
  assert.ok(t.city.grid && circuit(s, t).has(p + 4));
  assert.equal(overlay(s, "Utilities")[p + 2], 255);
  s.edit(p + 2, 4);
  develop(s, t, [a], 1);
  assert.ok(!t.city.grid);
  s.edit(p + 2, 15);
  t.city.works!.condition = 18;
  a.job = 3;
  a.task = "Build";
  const before = t.budget + a.money + a.account.bank,
    stone = t.stock[1];
  develop(s, t, [a], 1);
  assert.ok(t.city.grid);
  assert.equal(t.stock[1], stone - 1);
  assert.equal(t.budget + a.money + a.account.bank, before);
});
test("logging exposure links real soil loss, yields and food prices", () => {
  const s = new Sim(),
    a = s.citizens[0],
    t = s.towns[0];
  a.p = t.farm;
  s.edit(a.p, 7);
  a.task = "Log";
  work(s, a, t, 1);
  const before = (s.land.soil[t.farm] = 140);
  erosion(s, t, 9);
  assert.ok(s.land.soil[t.farm] < before);
  a.task = "Harvest";
  work(s, a, t, 1);
  t.stock[2] = 1;
  market(
    s,
    t,
    s.citizens.filter((v) => v.town === 0),
    1,
  );
  const history = s.causes;
  let id = t.city.works!.shortage;
  for (let i = 0; i < 5; i++) {
    const e = history.find((q) => q.id === id);
    assert.ok(e);
    id = e.source;
  }
});
test("manufacturing consumes steel, goods and power through components", () => {
  const t = start().towns[0];
  t.city.works = works();
  t.city.known[5] = true;
  t.city.grid = true;
  t.counts[5] = t.counts[10] = 1;
  t.stock[4] = 2;
  t.stock[5] = t.stock[8] = t.stock[9] = 1;
  manufacture(t);
  assert.equal(t.city.works.components, 1);
  assert.equal(t.stock[11], 0);
  manufacture(t);
  assert.equal(t.city.works.components, 0);
  assert.equal(t.stock[11], 1);
  assert.ok([4, 5, 8, 9, 10].every((i) => t.stock[i] === 0));
});
test("citizen terminal is bounded, persists and needs power and an exchange", () => {
  const s = new Sim({ ...defaults, era: 8 }),
    t = s.towns[0],
    a = s.citizens[0];
  applyCommand(s, { type: "possess", id: a.id });
  const l = s.lives[a.id];
  l.phone = true;
  t.city.grid = true;
  t.stock[8] = 2;
  perform(s, a, "OS Run\nledger\nREAD food\nMUL 2\nSHOW");
  assert.equal(l.device?.output, (2 * t.stock[2]).toFixed(2));
  assert.match(runProgram(t, "fetch anything"), /Unknown/);
  assert.match(runProgram(t, "ADD 2\n".repeat(17)), /limit/);
  perform(s, a, "OS Publish\nledger\nhello");
  assert.equal(t.city.sites?.length ?? 0, 0);
  t.city.works = works();
  t.city.works.exchange = true;
  t.counts[18] = 1;
  perform(s, a, "OS Publish\nledger\nhello");
  assert.equal(t.city.sites?.[0]?.text, "hello");
  t.city.grid = false;
  perform(s, a, "OS Delete\nledger");
  assert.equal(load(save(s)).lives[a.id].device!.files[0].text, "hello");
});
test("crafting uses actual inventory and swimming cannot cross the deep ocean", () => {
  const s = start(),
    a = s.citizens[0];
  applyCommand(s, { type: "possess", id: a.id });
  const l = s.lives[a.id];
  l.wood = 2;
  l.stone = 1;
  perform(s, a, "Craft");
  assert.equal(l.tools, 8);
  assert.equal(l.wood + l.stone, 0);
  const p = a.p;
  s.edit(p + 1, 4);
  s.edit(p + 2, 0);
  s.control.dx = 1;
  move(s, a);
  assert.equal(a.p, p);
  perform(s, a, "Swim");
  move(s, a);
  move(s, a);
  assert.equal(a.p, p + 1);
  assert.equal(l.stamina, 96);
});
test("extinction persists with no artificial village or automatic replenishment", () => {
  const s = start();
  intervene(s, "Meteor", 64 * 129, 100, 3);
  for (let i = 0; i < 50; i++) s.step(30);
  assert.equal(s.total(), 0);
  assert.equal(s.births, 0);
  assert.equal(s.deaths, 100);
  assert.equal(load(save(s)).total(), 0);
});
test("a square strike includes corner occupants, animals and structures while a diamond spares them", () => {
  for (const shape of [1, 2]) {
    const s = new Sim({ ...defaults, population: 1 }),
      p = 65 * 128 + 63,
      q = p + 129;
    const a = s.citizens[0];
    a.p = q;
    s.animals = [{ p: q, k: 0, energy: 118 }];
    applyCommand(s, { type: "power", name: "Meteor", p, r: 1, shape });
    assert.equal(s.animals.length, shape - 1);
    assert.equal(s.total(), shape - 1);
    assert.equal(s.land.tiles[q] === 14, shape === 1);
  }
});
test("an exploding meteor is heard through rock without giving a witness sight", () => {
  const s = start(),
    a = s.citizens[0],
    p = 60 * 128 + 60;
  a.p = p;
  s.edit(p + 1, 11);
  intervene(s, "Meteor", p + 3, 0);
  assert.ok(a.history.some((v) => v.includes("Heard")));
  assert.ok(!a.mind.psyche?.evidence);
});
test("a malformed virtual disk or spin setting is rejected on import", () => {
  const s = start(),
    a = s.citizens[0];
  applyCommand(s, { type: "possess", id: a.id });
  s.lives[a.id].device = {
    files: [{ name: "bad name", text: "" }],
    output: "",
    active: "",
  };
  assert.throws(() => load(save(s)), /virtual disk/);
  delete s.lives[a.id].device;
  s.o.rotation = -1;
  assert.throws(() => load(save(s)), /simulation state/);
});
import { position } from "../src/space";
test("orbital separation changes cargo transit and the moon remains bound", () => {
  assert.ok(Math.abs(position(0, 0, 500).distance - 0.032) < 1e-6);
  assert.notEqual(position(0, 2, 0).travel, position(0, 2, 600).travel);
});
test("political borders require an inhabited settled center", () => {
  const s = start(),
    t = s.towns[0];
  assert.equal(overlay(s, "Borders").some(Boolean), false);
  t.band!.village = true;
  assert.equal(overlay(s, "Borders")[t.p], 1);
  t.fallen = true;
  assert.equal(overlay(s, "Borders")[t.p], 0);
});
import { broadcast } from "../src/digital";
import { commission, payContract, collectWater } from "../src/services";
test("the contract account can only spend the funds transferred to it", () => {
  const s = start(),
    a = s.citizens[0],
    t = s.towns[0];
  t.budget = 7;
  commission(t, 8);
  assert.equal(t.city.contracts, 7);
  assert.equal(t.budget, 0);
  assert.equal(payContract(t, a, 5), 5);
  assert.equal(payContract(t, a, 6), 2);
  assert.equal(a.money, 7);
  assert.equal(t.city.contracts, 0);
  t.stock[3] = 0;
  collectWater(t, 200000);
  assert.equal(t.stock[3], 128 + 8 * t.pop);
  t.stock[3] = 45000;
  collectWater(t, 3);
  assert.equal(t.stock[3], 45000);
});
test("a paid citizen program transfers funds and cannot charge twice", () => {
  const s = new Sim({ ...defaults, era: 8, population: 2 }),
    [a, b] = s.citizens,
    t = s.towns[0];
  applyCommand(s, { type: "possess", id: a.id });
  t.city.works = works();
  t.city.works.exchange = t.city.grid = true;
  t.counts[18] = 1;
  t.stock[8] = 5;
  const l = s.lives[a.id];
  l.phone = true;
  b.business = true;
  const before = a.money;
  broadcast(s, t, [a, b]);
  const cmd = "OS License\n" + b.id + "\n" + s.tick;
  perform(s, a, cmd);
  perform(s, a, cmd);
  assert.equal(a.money, before - 1);
  assert.equal(b.account.bank, 1);
  assert.equal(l.device!.files.length, 1);
  const text = l.device!.files[0].text;
  assert.match(runProgram(t, text), /Cost of seven meals\n7.00/);
  assert.equal(load(save(s)).lives[a.id].device!.files[0].text, text);
});
test("a world with no usable soil can remain without villages", () => {
  const s = start();
  s.land.soil.fill(0);
  s.o.regen = 0;
  s.o.weather = 0;
  for (let i = 0; i < 40; i++) s.step(30);
  assert.ok(
    s.towns.every((t) => !t.band?.village && !t.band?.mint && !t.leader),
  );
});
test("advanced interviews use live evidence, charge energy and remember the outcome", () => {
  const s = new Sim({ ...defaults, era: 8 }),
    a = s.citizens[0];
  applyCommand(s, { type: "possess", id: a.id });
  a.education = 0.95;
  a.age = 23;
  s.towns[0].counts[4] = 1;
  const l = s.lives[a.id],
    energy = a.energy;
  perform(s, a, "Apply5");
  assert.equal(l.applying, 5);
  perform(s, a, "Interview2");
  assert.equal(l.career, -1);
  perform(s, a, "Interview0");
  assert.equal(l.career, 5);
  assert.equal(a.energy, energy - 4);
  assert.ok(a.history.some((v) => v.includes("Hired as Doctor")));
});
test("before minting a citizen can forage and draw from actual stores", () => {
  const s = start(),
    a = s.citizens[0];
  applyCommand(s, { type: "possess", id: a.id });
  const t = s.towns[0];
  a.p = t.p;
  s.edit(a.p, 6);
  s.land.soil[a.p] = 250;
  a.food = 0;
  perform(s, a, "Forage");
  assert.equal(a.food, 1);
  const stock = t.stock[2];
  assert.ok(stock > 1);
  perform(s, a, "Buy");
  assert.equal(a.food, 2);
  assert.equal(t.stock[2], stock - 1);
  assert.equal(a.money, 0);
});

test("public terminals enforce location and connectivity and read local history", () => {
  const s = new Sim({ ...defaults, era: 8 }),
    t = s.towns[0],
    a = s.citizens[0];
  applyCommand(s, { type: "possess", id: a.id });
  t.city.works = works();
  t.city.works.exchange = t.city.grid = true;
  t.counts[18] = t.counts[2] = 1;
  t.stock[8] = 1;
  const cmd = "OS Run\nrecords\nHISTORY";
  for (let i = 1; i <= 6; i++) s.event(t.name + " held election " + i, t.p);
  a.p = t.p + 3;
  perform(s, a, cmd);
  assert.equal(s.lives[a.id].device, undefined);
  a.p = t.p;
  perform(s, a, cmd);
  assert.equal(s.lives[a.id].device?.output, t.city.log.slice(0, 5).join("\n"));
  assert.match(t.city.log[0], /election/);
  t.city.works.exchange = false;
  perform(s, a, "OS Delete\nrecords");
  assert.equal(s.lives[a.id].device?.files.length, 1);
  assert.equal(t.stock[8], 0.9);
  assert.equal(runProgram(t, "HISTORY"), "Town archive offline");
});

test("a full housing stock and a reused spatial bucket keep citizen identities correct", () => {
  const s = new Sim({ ...defaults, population: 60, era: 4 }),
    t = s.towns[0],
    residents = s.citizens.filter((a) => a.town === 0);
  const housing = s.houses.filter(
    (h) => h.town === 0 && (h.type === 0 || h.type === 8),
  );
  assert.ok(housing.length);
  const beds = t.counts[0] * 5 + t.counts[8] * 35;
  assert.ok(residents.length >= beds);
  for (const [i, a] of residents.entries())
    a.home = i < beds ? housing[0].p : -1;
  assert.equal(s.home(0), -1);
  residents[0].home = -1;
  assert.equal(s.home(0), housing[s.next % housing.length].p);
  const a = residents[1];
  s.step();
  a.health = 0;
  s.reap();
  s.step();
  assert.equal([...s.near.values()].flat().length, s.citizens.length);
  assert.ok(![...s.near.values()].some((group) => group.includes(a)));
  const other = load(save(s, 0));
  for (let i = 0; i < 50; i++) {
    s.step();
    other.step();
  }
  assert.equal(save(s, 0) === save(other, 0), true);
});
