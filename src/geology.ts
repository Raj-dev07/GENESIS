import { trace } from "./culture";
import { intervene } from "./powers";
import type { Sim } from "./sim";
import { hash, key } from "./world";

// Sample strain at high relief points on the coarse climate mesh once a year.
// A rupture releases stress through the same damage and route invalidation
// system used by the player's brush, without a supernatural observation.
export function tectonics(s: Sim) {
  if (!s.o.storms || !s.o.beginning) return;
  const n = s.o.size,
    m = Math.sqrt(s.air.length),
    span = n / m,
    seed = key(s.o.seed);
  for (const [i, c] of s.air.entries()) {
    const x = i % m,
      y = Math.floor(i / m);
    if (!x || x >= m - 1 || !y || y >= m - 1) continue;
    const p = (x + 0.5) * span + n * (y + 0.5) * span;
    const h = s.land.height,
      relief = Math.max(
        Math.abs(h[p - span] - h[p + span]),
        Math.abs(h[p - n * span] - h[p + n * span]),
      );
    if (relief < 36 || h[p] < 110 || hash(seed + i * 31) < 0.85) continue;
    c.strain =
      (c.strain ?? hash(seed + i) * 0.45) + (s.o.storms * relief) / 85000;
    if (c.strain < 1) continue;
    c.strain = 0;
    const volcano = h[p] > 172 && hash(i + seed + s.tick) > 0.6;
    const source = trace(s, "Accumulated fault strain released", p);
    intervene(
      s,
      volcano ? "Volcano" : "Earthquake",
      p,
      volcano ? 2 : 1,
      1,
      350,
      0,
      source,
    );
    h[p] = Math.min(255, Math.max(0, h[p] + (volcano ? 6 : -3)));
    s.dirty.add(p);
  }
}
