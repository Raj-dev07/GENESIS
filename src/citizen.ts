import { dist, type Sim, type Citizen } from "./sim";
import {plan} from "./bridges";
import { talk } from "./mind";
export function move(s: Sim, a: Citizen) {
  const { dx, dy } = s.control,
    n = s.o.size,
    t = s.towns[a.town];
  a.walk = 0;
  a.task = "Citizen mode";
  a.reason = "Player controlled";
  if (!dx && !dy) return;
  for (let i = 0; i < (s.control.drive ? 2 : 1); i++) {
    const p = a.p + dx + n * dy;
    if (
      p < 0 ||
      p >= s.land.tiles.length ||
      (!a.mind.flight && !(s.land.tiles[p] >= 5)) ||
      s.land.tiles[p] === 13 ||
      Math.abs((p % n) - (a.p % n)) > 1
    )
      break;
    if (s.control.drive) {
      if (
        !a.account.ride ||
        s.land.tiles[p] < 15 ||
        (a.account.ride > 1 && t.stock[7] < 0.01)
      )
        break;
      if (a.account.ride > 1) t.stock[7] -= 0.01;
      a.account.moving = a.account.ride;
    }
    a.target = a.p = p;
    a.walk = 1;
    a.energy = Math.max(0, a.energy - 0.25);
    s.traffic[p] = Math.min(65535, s.traffic[p] + 1);
  }
}
export function perform(s: Sim, a: Citizen, cmd: string) {
  const t = s.towns[a.town],
    ac = a.account;
  const nearby = (type: number) =>
    s.houses.find(
      (h) =>
        h.town === a.town && h.type === type && dist(h.p, a.p, s.o.size) < 3,
    );
  if(cmd==="Bridge"){
 for(const d of [-1,1,s.o.size,-s.o.size])if(s.land.tiles[a.p+d]<5&&plan(s,a.p+d,true))return "Crossing requested from "+t.name;
 return "Stand beside an unbridged river"
 }
 if(cmd==="Ferry"){
 for(const b of s.spans)if(b.open&&b.kind==="Ferry"&&(a.p===b.a||a.p===b.b)){
 if(a.money<1)return "Fare is $1";a.money--;t.budget++;a.p=a.target=a.p===b.a?b.b:b.a;return "Crossed by ferry"
 }
 return "Stand at a ferry landing"
 }
 if (cmd === "Eat") {
    if (!a.food) return "Buy a meal first";
    a.food--;
    a.hunger = Math.max(0, a.hunger - 58);
  } else if (cmd === "Rest") {
    a.energy = Math.min(
      100,
      a.energy + (dist(a.p, a.home, s.o.size) < 2 ? 30 : 8),
    );
  } else if (cmd === "Buy") {
    if (!nearby(2) && dist(t.p, a.p, s.o.size) > 3)
      return "Visit the town center or market";
    if (a.money < t.prices[2] || t.stock[2] < 1) return "No affordable food";
    a.money -= t.prices[2];
    t.budget += t.prices[2];
    t.stock[2]--;
    a.food++;
  } else if (cmd === "Talk") {
    const b = s.citizens.find(
      (b) => b !== a && b.post < 0 && !b.frozen && dist(b.p, a.p, s.o.size) < 3,
    );
    if (!b) return "Move closer to someone";
    if (s.tick - a.mind.lastContact < 15) return "Let the conversation settle";
    talk(s, a, b);
    return a.mind.words;
  } else if (cmd === "Drive") {
    if (!ac.ride) return "Acquire a vehicle at the transit hub";
    s.control.drive = !s.control.drive;
    return s.control.drive ? "Driving · roads only" : "Walking";
  } else if (cmd === "Own") {
    const h = nearby(0);
    if (
      !h ||
      a.money < 15 ||
      s.citizens.some((b) => b.account.property === h.p)
    )
      return "Find an unowned house with $15 in cash";
    ac.property = a.home = h.p;
    a.money -= 15;
    t.budget += 15;
  } else if (cmd === "Study" || cmd === "Work") {
    if (cmd === "Study" && !nearby(3) && !nearby(6))
      return "Visit a school or university";
    if (cmd === "Work" && a.age < 16) return "Still in school";
    if (cmd === "Work" && a.job === 7) {
      a.job = 0;
      return "Hired as a farmer";
    }
    if (a.energy < 5) return "Rest before working";
    a.task =
      cmd === "Study"
        ? "Study"
        : ["Harvest", "Log", "Mine", "Build", "Study", "Trade", "Engineer"][
            a.job
          ];
    if (a.task === "Harvest" && !nearby(1)) return "Visit a farm";
    a.energy -= 4;
    s.interact(a, t, 5);
  }
  return cmd + " · " + a.name;
}
