import { cohorts, demographics } from "../src/cohorts";
import assert from "node:assert/strict";
for (const size of [100000, 1000000]) {
  const group = cohorts(size);
  const start = performance.now();
  for (let year = 0; year < 10000; year++) {
    for (let season = 0; season < 4; season++) {
      const total = demographics(group, 30, season === 3 ? 0.77 : 1.13, size);
      assert.equal(group.workers + group.elders + group.children, total);
      assert.ok(
        total <= size &&
          Math.min(group.workers, group.children, group.elders) >= 0 &&
          Number.isFinite(group.food),
      );
    }
  }
  console.log({
    size,
    years: 10000,
    ms: Math.round(performance.now() - start),
    ...group,
  });
}
