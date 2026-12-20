import { allArchived, archiveCount } from "../src/archive";
import { Sim } from "../src/sim";
import { defaults } from "../src/world";
import { load, save } from "../src/save";
import assert from "node:assert/strict";
function check(s: Sim) {
  const ids = new Map([...s.citizens, ...allArchived(s)].map((a) => [a.id, a]));
  assert.equal(ids.size, s.citizens.length + archiveCount(s));
  assert.ok(
    s.total() >= 0 &&
      s.total() <= s.o.limit &&
      s.events.length <= 2000 &&
      s.population.length <= 600,
  );
  for (const t of s.towns)
    assert.ok(
      [t.science, t.budget, ...t.stock, ...t.prices].every(
        (v) => Number.isFinite(v) && v >= -1e-7 && v < 1e12,
      ),
    );
  for (const a of s.citizens) {
    assert.ok(
      [a.p, a.health, a.money, a.account.bank, a.energy, a.age, a.food].every(
        (v) => Number.isFinite(v) && v >= 0,
      ),
    );
    assert.ok(a.mind.local.length <= 6 && a.mind.core.length <= 8);
    for (const k of a.parents) assert.ok(ids.get(k)?.children.includes(a.id));
    if (a.partner) assert.equal(s.index.get(a.partner)?.partner, a.id);
  }
}
const s = new Sim({ ...defaults, population: 50, limit: 100 });
const start = performance.now();
for (let year = 1; year <= 1000; year++) {
  for (let j = 0; j < 40; j++) s.step(30);
  check(s);
  if ([100, 500, 1000].includes(year)) {
    const raw = save(s);
    check(load(raw));
    console.log({
      year,
      ms: Math.round(performance.now() - start),
      live: s.total(),
      dead: s.deaths,
      bytes: Buffer.byteLength(raw),
    });
  }
}
