import { Sim } from "../src/sim";
import { defaults } from "../src/world";
import { save } from "../src/save";
import { intervene } from "../src/powers";
for (const [label, population] of Object.entries({
  empty: 0,
  forest: 0,
  village: 500,
  detailed: 1200,
  metro: 10000,
  rain: 500,
  disasters: 500,
  previousMax: 20000,
  regional: 100000,
  maximum: 1000000,
})) {
  const s = new Sim({
    ...defaults,
    size: 256,
    seed: "GENESIS-BENCH",
    population,
    limit: Math.max(1200, population),
    era: label === "metro" ? 7 : 4,
  });
  if (label === "forest") s.land.tiles.fill(7);
  if (label === "rain") intervene(s, "Rain", s.towns[0].p, 2);
  if (label === "disasters")
    for (const [i, name] of ["Earthquake", "Flood", "Wildfire"].entries())
      intervene(s, name, s.towns[i].p, 3);
  let a = performance.now();
  for (let i = 0; i < 100; i++) s.step();
  let ms = performance.now() - a;
  console.log(label, ms.toFixed(1), s.total(), save(s).length);
}
