import { test } from "node:test";
import assert from "node:assert/strict";
import { generate, defaults } from "../src/world";
test("reproducible terrain, varied seeds and sizes", () => {
  const a = generate(defaults);
  assert.deepEqual(a, generate(defaults));
  assert.notDeepEqual(a.tiles, generate({ ...defaults, seed: "Z" }).tiles);
  for (const size of [128, 256, 512, 1024]) {
    const { tiles } = generate({ ...defaults, size });
    assert.equal(tiles.length, size ** 2);
    assert.ok(tiles.includes(4) && tiles.includes(7));
  }
});
