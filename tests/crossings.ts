import { Sim } from "../src/sim";
import { intervene } from "../src/powers";
for (const r of [0, 1, 2, 3]) {
  const S = new Sim(),
    [a, b] = S.towns,
    path = S.nav.corridor(a.p, b.p);
  const bad: number[] = [];
  for (let i = 5; i < path.length - 5; i++) {
    const s = new Sim();
    intervene(s, "River", path[i], r);
    for (let tick = 0; tick < 60; tick++) s.step();
    if (!s.nav.corridor(a.p, b.p).length) bad.push(i);
  }
  console.log(r, path.length, bad);
  if (bad.length) throw new Error("Disconnected routes after construction");
}
