import { Sim } from "../src/sim";
import { advanceReal, seconds } from "../src/clock";
import assert from "node:assert/strict";
const samples = [30, 60, 120].map((fps) => ({
  fps,
  s: new Sim(),
  last: 0,
  calls: 0,
}));
const start = performance.now();
for (const v of samples) v.s.clock.real = true;
const timer = setInterval(() => {
  const elapsed = performance.now() - start;
  for (const v of samples)
    if (elapsed - v.last >= 1000 / v.fps || elapsed >= 120000) {
      advanceReal(v.s, elapsed - v.last);
      v.last = elapsed;
      v.calls++;
    }
  if (elapsed >= 120000) {
    clearInterval(timer);
    for (const v of samples) {
      console.log(v.fps, v.calls, elapsed, seconds(v.s));
      assert.ok(Math.abs(seconds(v.s) - elapsed / 1000) < 1);
    }
  }
}, 1);
