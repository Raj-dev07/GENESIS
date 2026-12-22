import test from "node:test";
import assert from "node:assert/strict";
import { Sim } from "../src/sim";
import { defaults } from "../src/world";
import { load, save } from "../src/save";
import { perform, move } from "../src/citizen";
import { identity, room } from "../src/human";
import { network, serveDistrict, reconnect } from "../src/feeders";
import { serviceAt, utilities, works } from "../src/services";
import { overlay } from "../src/powers";
import { destroyBuildings } from "../src/coast";
import { moneySupply } from "../src/ledger";
import { directory, venue } from "../src/venues";
import { navigable } from "../src/interior";
import { surface, commandSurface, base } from "../src/surface";
import { orbit } from "../src/space";
import { gatherings } from "../src/frontier";
import { hostReports } from "../src/digital";
import { dealership } from "../src/dealer";
import { manufacture } from "../src/industry";

function setup() {
  const s = new Sim({ ...defaults, era: 8, population: 10 });
  const a = s.citizens[0],
    t = s.towns[0],
    p = 64 * 129;
  t.p = p;
  s.houses = [];
  t.sites = [];
  t.counts.fill(0);
  s.land.tiles.fill(6);
  for (let i = 0; i < 23; i++) s.edit(p + i, 15);
  const add = (type: number, x: number) => {
    const q = p + x + 128;
    s.houses.push({ p: q, town: 0, type, start: -100 });
    t.counts[type]++;
    t.sites.push(q);
    return q;
  };
  add(7, 0);
  add(11, 1);
  add(12, 2);
  add(18, 3);
  const clinic = add(4, 4);
  t.city.works = works();
  t.city.grid = t.city.water = true;
  t.stock.fill(30);
  a.p = a.target = clinic;
  a.money = 50;
  a.health = 21;
  const life = (s.lives[a.id] = identity());
  s.control.id = a.id;
  utilities(s, t, s.citizens, 1);
  return { s, a, t, p, life, clinic, add };
}
test("critical buildings get feeder priority, interruptions and highway upgrades reroute supply", () => {
  const { s, t, p, add, clinic } = setup();
  for (let i = 5; i <= 12; i++) add(5, i);
  const last = p + 12 + 128;
  assert.equal(serviceAt(s, t, clinic).power, true);
  assert.equal(serviceAt(s, t, last).power, false);
  assert.equal(overlay(s, "Feeder load")[last], 255);
  s.edit(p + 2, 4);
  assert.equal(serviceAt(s, t, clinic).power, false);
  s.edit(p + 2, 15);
  s.land.routes.fill(1);
  t.city.works!.stale = true;
  assert.equal(network(s, t).limit(p + 3), 24);
  assert.ok(network(s, t).connected.size > 10);
  destroyBuildings(s, (k) => k === p + 128);
  assert.equal(serviceAt(s, t, clinic).power, false);
  assert.equal(t.city.grid, false);
});
test("reserves transfer water without duplication and emergency teams bill the treasury only for living patients", () => {
  const { s, t, a, p } = setup();
  const u = t.city.works!;
  for (const b of s.citizens) {
    b.job = 7;
    b.p = p;
    b.health = 90;
  }
  a.health = 23;
  Object.assign(s.citizens[1], { job: 4, age: 24, education: 1, energy: 50 });
  const supply = moneySupply(s);
  t.city.waste = 7;
  serveDistrict(s, t, 1);
  assert.equal(t.stock[3] + u.reservoir!, 29);
  assert.equal(u.reservoir, 4);
  assert.equal(a.health, 35);
  assert.equal(u.rescues, 1);
  assert.ok(t.city.waste < 7);
  assert.ok(Math.abs(moneySupply(s) - supply) < 1e-6);
  a.health = 0;
  t.stock[3] = 0;
  t.city.water = false;
  serveDistrict(s, t, 1);
  assert.equal(a.health, 0);
  assert.equal(t.stock[3], 4);
  assert.equal(u.reservoir, 0);
  u.reservoir = -5;
  assert.throws(() => load(save(s)), /utility balance/);
});
test("a resident walks to the clinic desk, pays a real fee, saves, and cannot receive care across a severed line", () => {
  const { s, t, a, clinic, p, life } = setup();
  assert.ok(directory(s, a).some((b) => b.p === clinic));
  for (let i = 1; i <= 19; i++)
    if (i !== 8) assert.ok(navigable(venue(i)!.plan));
  assert.match(perform(s, a, "Visit " + clinic)!, /Entered Hospital/);
  assert.equal(life.inside, clinic);
  perform(s, a, "Floor 13");
  assert.equal(life.tile, 13);
  const cash = moneySupply(s);
  perform(s, a, "Service");
  assert.equal(a.health, 66);
  assert.equal(t.stock[3], 29);
  assert.equal(a.money, 47);
  assert.ok(Math.abs(cash - moneySupply(s)) < 1e-6);
  const copy = load(save(s));
  assert.equal(copy.lives[a.id].inside, clinic);
  s.edit(p + 2, 4);
  assert.match(perform(s, a, "Service")!, /Needs water/);
  assert.equal(a.money, 47);
  assert.equal(a.health, 66);
  destroyBuildings(s, (q) => q === clinic);
  assert.equal(life.inside, -1);
});
test("partitions consume timber, persist, and cannot seal the entrance or destroy furniture", () => {
  const { s, a, life, p } = setup();
  life.wood = 4;
  life.inside = life.plot = p + 12 + 128;
  const h = (s.homes[life.inside] = { ...room(), stage: 5, items: ["Chair"] });
  for (const i of [0, 12]) perform(s, a, "Partition " + i);
  assert.equal(life.wood, 4);
  for (const i of [11, 13, 7]) perform(s, a, "Partition " + i);
  assert.equal(life.wood, 2);
  assert.deepEqual(load(save(s)).homes[life.plot].walls, [11, 13]);
  perform(s, a, "Partition 11");
  assert.deepEqual(h.walls, [13]);
  assert.equal(life.wood, 2);
});

test("a landed crew trades research, delivers real ore, and cannot mine a depleted claim twice", () => {
  const { s, t, a } = setup(),
    id = 1,
    world = s.planets[id];
  const before = save(s, 0);
  const view = surface(s, id);
  assert.equal(save(s, 0), before);
  assert.match(commandSurface(s, id, "mine"), /resident crew/);
  Object.assign(world.native, { people: 500, contact: 10, relations: 12 });
  world.stores = 25;
  t.counts[9] = 1;
  t.agency.stage = 6;
  t.agency.workers.push(a.id);
  s.relocate(a, 0, id);
  world.crew++;
  commandSurface(s, id, "walk " + view.port);
  commandSurface(s, id, "treaty");
  assert.ok(world.expedition?.treaty);
  const science = world.native.science;
  commandSurface(s, id, "survey");
  assert.ok(world.native.science > science);
  commandSurface(s, id, "walk " + (base + 2));
  const supply = world.ore + t.stock[4],
    ships = t.stock[11];
  commandSurface(s, id, "mine");
  assert.equal(world.ore + t.stock[4] + t.agency.cargo, supply);
  assert.equal(t.stock[11], ships - 1);
  const clone = load(save(s));
  assert.deepEqual(clone.planets[id].expedition, world.expedition);
  s.tick = t.agency.returnAt;
  t.counts[9] = 0;
  orbit(s, t);
  assert.equal(world.ore + t.stock[4], supply);
  t.counts[9] = 1;
  assert.match(commandSurface(s, id, "mine"), /untapped/);
  world.expedition!.p = 9999;
  assert.throws(() => load(save(s)), /surface expedition/);
});

test("engineers route around water one funded street tile at a time", () => {
  const { s, t, p, a, clinic } = setup();
  s.edit(p + 2, 4);
  const worker = s.citizens[1];
  Object.assign(worker, {
    job: 6,
    age: 25,
    energy: 100,
    task: "Build",
    town: 0,
  });
  const funds = moneySupply(s);
  assert.match(perform(s, a, "Clinic")!, /Needs water/);
  const stone = t.stock[1];
  const repairs = [];
  for (let i = 0; i < 8; i++) {
    const q = reconnect(s, t, [worker]);
    if (q === undefined) break;
    repairs.push(q);
  }
  assert.ok(repairs.length > 1);
  assert.equal(s.land.tiles[p + 2], 4);
  assert.equal(t.stock[1], stone - repairs.length);
  assert.ok(Math.abs(moneySupply(s) - funds) < 1e-6);
  assert.equal(serviceAt(s, t, clinic).power, true);
  perform(s, a, "Clinic");
  assert.equal(a.health, 66);
});

test("foragers form groups through local sight and access, retaining membership on load", () => {
  const { s, p } = setup();
  s.land.tiles.fill(6);
  const sites = [p, p + 6, p + 11, p + 13];
  assert.deepEqual(gatherings(s, sites).membership, [0, 0, 0, 0]);
  s.edit(p + 9, 4);
  assert.deepEqual(gatherings(s, sites).membership, [0, 0, 1, 1]);
  s.edit(p + 9, 11);
  assert.deepEqual(gatherings(s, sites).membership, [0, 0, 1, 1]);
  const wild = new Sim({ ...defaults, seed: "Delta", beginning: 1 });
  assert.ok(wild.towns.length > 2);
  assert.equal(
    wild.towns.reduce((sum, t) => sum + t.pop, 0),
    100,
  );
  const membership = wild.citizens.map((a) => a.town);
  wild.land.tiles.fill(6);
  assert.deepEqual(
    load(save(wild)).citizens.map((a) => a.town),
    membership,
  );
});

test("bounded terminal deploys a paid reporting rack and respects outages and file isolation", () => {
  const { s, a, t, life } = setup();
  life.phone = true;
  const call = (line: string) => perform(s, a, "OS Shell\n" + line);
  const funds = moneySupply(s);
  perform(s, a, "OS Save\nmeals\nREAD food\nSHOW");
  assert.match(call("LIST")!, /meals/);
  assert.match(call("RENAME meals news")!, /Renamed/);
  assert.match(call("CAT news")!, /READ food/);
  assert.match(call("RUN news")!, /30.00/);
  assert.match(call("HOST news")!, /Hosting/);
  assert.equal(t.stock[9], 28);
  assert.equal(t.stock[10], 29);
  assert.equal(a.money, 46);
  assert.ok(Math.abs(moneySupply(s) - funds) < 1e-6);
  perform(s, a, "OS Delete\nnews");
  assert.match(call("RUN news")!, /missing/);
  assert.match(call("RUN ../test")!, /missing/);
  assert.match(call("fetch")!, /Unknown/);
  s.tick = 100;
  t.city.grid = false;
  hostReports(s, t);
  assert.equal(t.city.rack?.runs, 0);
  assert.match(call("STATUS")!, /electricity/);
  t.city.grid = true;
  t.stock[2] += 4;
  const power = t.stock[8];
  hostReports(s, t);
  hostReports(s, t);
  assert.equal(t.stock[8], power - 0.5);
  assert.match(call("FIND news")!, /34.00/);
  assert.equal(load(save(s)).towns[0].city.rack?.runs, 1);
  call("STOP");
  assert.equal(t.city.rack, undefined);
});

test("a real road trip wears a car, service spends parts, the same used vehicle changes hands once", () => {
  const { s, a, t, p, add } = setup();
  const b = s.citizens[1];
  b.money = 20;
  add(14, 8);
  add(5, 10);
  t.prices[11] = 12;
  a.p = p;
  const funds = moneySupply(s);
  perform(s, a, "Vehicle");
  const car = a.account.vehicle!;
  assert.equal(car.model, 3);
  assert.equal(car.quality, 3);
  assert.equal(t.stock[11], 29);
  assert.equal(a.money, 38);
  perform(s, a, "Drive");
  s.control.dx = 1;
  move(s, a);
  assert.equal(a.p, p + 2);
  assert.ok(car.condition < 100 && car.condition > 99);
  assert.ok(Math.abs(t.stock[7] - 29.98) < 1e-6);
  car.condition = 0.01;
  move(s, a);
  assert.equal(s.control.drive, false);
  assert.match(perform(s, a, "Drive")!, /Service/);
  t.stock[9] = 0;
  assert.match(perform(s, a, "Service vehicle")!, /part/);
  t.stock[9] = 1;
  perform(s, a, "Service vehicle");
  assert.equal(car.condition, 60);
  assert.equal(t.stock[9], 0);
  perform(s, a, "Sell vehicle");
  assert.equal(a.account.ride, 0);
  assert.equal(t.city.used?.length, 1);
  assert.equal(load(save(s)).towns[0].city.used?.[0].condition, 60);
  assert.match(dealership(s, t, b, "Buy used"), /paid/);
  assert.equal(t.city.used?.length, 0);
  assert.equal(b.account.vehicle?.condition, 60);
  assert.equal(t.stock[11], 29);
  assert.ok(Math.abs(moneySupply(s) - funds) < 1e-6);
  assert.match(perform(s, a, "Buy used")!, /No used/);
  b.health = 0;
  s.reap();
  assert.equal(t.city.used?.length, 1);
  assert.equal(t.city.used?.[0].condition, 60);
  t.city.used![0].cost = -1;
  assert.throws(() => load(save(s)), /vehicle/);
});

test("a funded launch and a car cannot spend the same steel, goods or electricity", () => {
  const { s, t, add } = setup();
  for (const [i, kind] of [5, 9, 17].entries()) add(kind, i + 6);
  t.science = 400;
  t.stock.fill(0);
  t.stock[10] = 2;
  t.stock[9] = 2;
  t.stock[8] = 3;
  assert.equal(manufacture(t), 0);
  assert.equal(t.stock[11], 0);
  orbit(s, t);
  assert.equal(t.agency.stage, 1);
  assert.equal(t.stock[10], 1);
  assert.equal(t.stock[9] + t.stock[8], 0);
  t.stock[10]++;
  t.stock[9]++;
  t.stock[8]++;
  manufacture(t);
  assert.equal(t.stock[11], 1);
  assert.equal(t.stock[10] + t.stock[9] + t.stock[8], 0);
});
