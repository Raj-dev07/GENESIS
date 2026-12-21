import { moneySupply } from "../src/ledger";
import { Sim } from "../src/sim";
import { defaults } from "../src/world";
import assert from "node:assert/strict";

const seed = process.argv[2] || "Delta",
  years = Number(process.argv[3] || 10000);
let s = new Sim({
  ...defaults,
  beginning: 1,
  difficulty: Number(process.argv[5] || 1),
  limit: Number(process.argv[4] || 160),
  seed,
});
const start = performance.now();
for (let year = 1; year <= years; year++) {
  for (let j = 0; j < 40; j++) s.step(30);
  assert.equal(s.tick, year * 1200);
  assert.equal(s.total(), 100 + s.births - s.deaths);
  const issued = s.towns.reduce((sum, t) => sum + (t.band?.mint ?? 0), 0);
  assert.ok(
    Math.abs(moneySupply(s) - issued) < 1e-5,
    "Currency imbalance in year " + year,
  );
  assert.ok(
    s.towns.every((t) =>
      [t.science, t.budget, ...t.stock, ...t.prices].every(
        (v) => Number.isFinite(v) && v >= -1e-7,
      ),
    ),
  );
  if ([1, 100, 500, 1000, 10000, years].includes(year))
    console.log(
      JSON.stringify({
        seed,
        year,
        ms: Math.round(performance.now() - start),
        pop: s.total(),
        births: s.births,
        deaths: s.deaths,
        towns: s.towns.map((t) => [
          t.level,
          t.name,
          t.pop,
          t.sites.length,
          t.era,
          t.band?.mint,
        ]),
        heap: Math.round(process.memoryUsage().heapUsed / 1048576),
      }),
    );
}
import { save, load } from "../src/save";
import { writeFileSync } from "node:fs";
import { archiveCount } from "../src/archive";
// Match the in-game prehistory worker and let players inspect before resuming.
s.clock.paused = true;
const raw = save(s, 0);
console.log(
  "Export",
  Buffer.byteLength(raw),
  "bytes",
  archiveCount(s),
  "biographies",
);
if (process.argv[6]) writeFileSync(process.argv[6], raw, { flag: "wx" });
const before = s.total(),
  history = archiveCount(s);
s = load(raw);
assert.equal(s.total(), before);
assert.equal(archiveCount(s), history);
import { applyCommand } from "../src/replay";
const a = s.citizens.find((a) => a.post < 0 && !a.frozen && a.age >= 18);
if (a) {
  applyCommand(s, { type: "possess", id: a.id });
  const p = a.p;
  for (const [dx, dy] of [
    [0, 1],
    [1, 0],
    [-1, 0],
    [0, -1],
  ]) {
    applyCommand(s, { type: "move", dx, dy });
    applyCommand(s, { type: "stride" });
    if (a.p !== p) break;
  }
  assert.notEqual(a.p, p);
  console.log(
    "Entered",
    a.name,
    "at",
    p,
    "walked to",
    a.p,
    "in",
    s.towns[a.town].name,
  );
}
