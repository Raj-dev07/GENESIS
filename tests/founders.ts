import { Sim } from "../src/sim";
import { defaults } from "../src/world";
import assert from "node:assert/strict";
for (const seed of [
  "Atlas",
  "Delta",
  "Eden",
  "Hearth",
  "Piro",
  "Spring",
  "Eldoria-07",
]) {
  const s = new Sim({ ...defaults, seed, beginning: 1 });
  const groups = s.towns.map((t) => t.pop);
  assert.equal(
    groups.reduce((a, b) => a + b, 0),
    100,
  );
  assert.equal(s.houses.length, 0);
  assert.ok(s.towns.every((t) => t.band && !t.band.contacts.length));
  for (let i = 0; i < 40; i++) s.step(30);
  const villages = s.towns.filter((t) => t.band?.village).length;
  assert.equal(s.total(), 100 + s.births - s.deaths);
  console.log(seed, groups.join(","), villages, s.total());
}
