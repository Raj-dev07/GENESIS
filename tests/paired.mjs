// Compare with a local baseline checkout while alternating execution order.
// Run after the other tests have finished to reduce interference.
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { Sim } from "../src/sim.ts";
import { defaults } from "../src/world.ts";

if (!process.argv[2]) throw Error("Pass a checkout directory as baseline");
const { Sim: Base } = await import(
  pathToFileURL(resolve(process.argv[2], "src/sim.ts")).href
);
function sample(world) {
  const start = performance.now();
  for (let i = 0; i < 100; i++) world.step();
  return performance.now() - start;
}
for (const population of [500, 1200, 100000, 1000000]) {
  const options = {
    ...defaults,
    seed: "GENESIS-BENCH",
    size: 256,
    population,
    limit: Math.max(1200, population),
    era: 4,
  };
  const current = new Sim(options),
    baseline = new Base(options);
  const times = [[], []];
  for (let i = 0; i < 8; i++)
    for (const j of i % 2 ? [1, 0] : [0, 1])
      times[j].push(sample(j ? current : baseline));
  for (const w of [baseline, current]) {
    assert.equal(w.tick, 800);
    assert.equal(w.total(), population + w.births - w.deaths);
  }
  const [before, after] = times.map(
    (samples) => samples.slice(1).sort((a, b) => a - b)[3],
  );
  console.log({
    population,
    beforeMs: +before.toFixed(1),
    afterMs: +after.toFixed(1),
    changePercent: +((after / before - 1) * 100).toFixed(1),
  });
}
