import { wear } from "./dealer";
import { visit } from "./venues";
import { post } from "./ledger";
import { forage } from "./frontier";
import { terminal } from "./digital";
import { career } from "./careers";
import { humanAction, identity, log } from "./human";
import { dist, type Sim, type Citizen } from "./sim";
import { footOnly, plan } from "./bridges";
import { talk } from "./mind";
export function move(s: Sim, a: Citizen) {
  const { dx, dy } = s.control,
    n = s.o.size,
    t = s.towns[a.town];
  a.walk = 0;
  a.task = "Citizen mode";
  a.reason = "Player controlled";
  const l = s.lives[a.id];
  const goal = s.control.destination;
  if ((!dx && !dy && goal === undefined) || l?.inside >= 0) return;
  const run = l?.run && l.stamina >= 2;
  for (let i = 0; i < (s.control.drive || run ? 2 : 1); i++) {
    const p = goal === undefined ? a.p + dx + n * dy : s.nav.step(a.p, goal);
    if (p === a.p || goal === p) delete s.control.destination;
    if (p === a.p) break;
    if (
      p < 0 ||
      p >= s.land.tiles.length ||
      (!a.mind.flight &&
        s.land.tiles[p] < 5 &&
        !(
          l?.swim &&
          l.stamina >= 4 &&
          s.land.tiles[p] >= 2 &&
          !s.control.drive
        )) ||
      s.land.tiles[p] === 13 ||
      Math.abs((p % n) - (a.p % n)) > 1
    )
      break;
    if (s.control.drive) {
      if (
        !a.account.ride ||
        a.account.vehicle?.condition === 0 ||
        s.land.tiles[p] < 15 ||
        footOnly(s, p) ||
        (a.account.ride > 1 && t.stock[7] < 0.01)
      )
        break;
      if (a.account.ride > 1) t.stock[7] -= 0.01;
      wear(a, !!(s.land.routes[p] & 1));
      a.account.moving = a.account.ride;
      if (a.account.vehicle?.condition === 0) {
        s.control.drive = false;
        s.remember(a, "Vehicle needs repair");
      }
    }
    if (l && s.land.tiles[p] < 5 && !a.mind.flight) {
      l.stamina -= 4;
      a.energy = Math.max(0, a.energy - 1);
      a.task = "Swimming";
    }
    if (l) l.facing = p - a.p;
    a.target = a.p = p;
    a.walk = 1;
    a.energy = Math.max(
      0,
      a.energy - (s.control.drive ? 0.015 : 0.1) * s.o.gravity,
    );
    if (run) l.stamina = Math.max(0, l.stamina - s.o.gravity);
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
  const l = (s.lives[a.id] ??= identity());
  if (cmd.startsWith("Visit ") || cmd === "Service" || l.inside >= 0) {
    const message = visit(s, a, cmd);
    if (message !== undefined) return message;
  }
  if (cmd.startsWith("OS ")) return terminal(s, a, cmd.slice(3));
  if (cmd === "Swim") {
    if (s.control.drive || l.inside >= 0) return "Go outside on foot";
    l.swim = !l.swim;
    return l.swim ? "Swimming enabled · shoals, lakes and rivers" : "Walking";
  }
  if (cmd === "Jump") {
    const n = s.o.size,
      d = s.control.dx + s.control.dy * n || l.facing || 1;
    if (l.inside >= 0 || s.control.drive || l.stamina < 8 * s.o.gravity)
      return "Jump on foot outside with enough stamina";
    const k = a.p + d,
      next = k + d;
    if (
      ![1, n].includes(Math.abs(d)) ||
      ![k, next].every(
        (q) =>
          q >= 0 &&
          q < n * n &&
          dist(a.p, q, n) <= 2 &&
          s.land.tiles[q] >= 5 &&
          s.land.tiles[q] !== 13,
      ) ||
      Math.abs(s.land.height[next] - s.land.height[a.p]) > 45 / s.o.gravity
    )
      return "No safe landing";
    l.stamina -= 8 * s.o.gravity;
    l.jumps = (l.jumps ?? 0) + 1;
    a.p = a.target = next;
    a.walk = 1;
    delete s.control.destination;
    s.traffic[next] = Math.min(65535, s.traffic[next] + 1);
    return "Jump";
  }
  if (cmd.startsWith("Walk ")) {
    const target = Number(cmd.slice(5));
    if (l.inside >= 0) return "Leave your residence first";
    if (s.control.drive) return "Use directional controls when driving";
    if (
      !Number.isInteger(target) ||
      target < 0 ||
      target >= s.land.tiles.length ||
      a.p === s.nav.step(a.p, target)
    )
      return "No nearby walking route";
    s.control.destination = target;
    return (
      "Walking to " + (target % s.o.size) + ", " + Math.floor(target / s.o.size)
    );
  }
  if (cmd.startsWith("Message ")) {
    const id = Number(cmd.slice(8)),
      b = s.index.get(id);
    if (
      !l.phone ||
      !t.city.grid ||
      !t.city.known[7] ||
      !b ||
      b.frozen ||
      b.post >= 0 ||
      a.mind.opinion[id] === undefined
    )
      return "Contact unavailable";
    const line = b.mind.words || b.mind.plan;
    l.mail.unshift(b.name + " · " + line);
    if (l.mail.length > 15) l.mail.pop();
    l.social = Math.min(100, l.social + 10);
    s.remember(a, "Message from " + b.name + " · " + line);
    return line;
  }
  if (cmd === "Forage") {
    if (!t.band || a.energy < 4 || l.inside >= 0 || s.control.drive)
      return "Forage outside on foot with four energy";
    const before = t.stock[2];
    forage(s, a, t, 5);
    const gained = t.stock[2] - before;
    if (!gained) return "Look for fertile soil away from ash and water";
    a.energy -= 4;
    if (gained >= 1) {
      t.stock[2]--;
      a.food++;
      return "Kept one meal and shared the rest";
    }
    return "Added " + gained.toFixed(2) + " food to the common store";
  }
  if (
    cmd.startsWith("Interview") ||
    cmd.startsWith("Apply") ||
    (cmd === "Work" && l.career >= 0)
  )
    return career(s, a, cmd);
  const result = humanAction(s, a, cmd);
  if (result !== undefined) return result;
  if (cmd === "Bridge") {
    for (const d of [-1, 1, s.o.size, -s.o.size])
      if (
        dist(a.p, a.p + d, s.o.size) === 1 &&
        s.land.tiles[a.p + d] < 5 &&
        plan(s, a.p + d, true)
      )
        return "Crossing requested from " + t.name;
    return "Stand beside an unbridged river";
  }
  if (cmd === "Ferry") {
    for (const b of s.spans)
      if (b.open && b.kind === "Ferry" && (a.p === b.a || a.p === b.b)) {
        if (a.money < 1) return "Fare is $1";
        a.money--;
        t.budget++;
        post(t, s.tick, a.id, "Treasury", 1, "Transit");
        a.p = a.target = a.p === b.a ? b.b : b.a;
        return "Crossed by ferry";
      }
    return "Stand at a ferry landing";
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
    if (
      !(l.phone && t.city.grid && t.city.known[7]) &&
      !nearby(2) &&
      dist(t.p, a.p, s.o.size) > 3
    )
      return "Visit the town center or market";
    const cost = t.band && !t.band.mint ? 0 : t.prices[2];
    if (a.money < cost || t.stock[2] < 1) return "No affordable food";
    a.money -= cost;
    t.budget += cost;
    post(t, s.tick, a.id, "Treasury", cost, "Purchase");
    if (t.city.works) t.city.works.sold += cost;
    t.stock[2]--;
    a.food++;
    log(s, a, "Groceries");
  } else if (cmd === "Talk") {
    const b = s.citizens.find(
      (b) => b !== a && b.post < 0 && !b.frozen && dist(b.p, a.p, s.o.size) < 3,
    );
    if (!b) return "Move closer to someone";
    if (a.mind.words && s.tick - a.mind.lastContact < 15 && !s.clock.real)
      return "Let the conversation settle";
    talk(s, a, b, true);
    if (
      (a.mind.opinion[b.id] ?? 0) > 10 &&
      !a.friends.includes(b.id) &&
      a.friends.length < 5 &&
      b.friends.length < 5
    ) {
      a.friends.push(b.id);
      if (!b.friends.includes(a.id)) b.friends.push(a.id);
      s.remember(a, "Befriended " + b.name);
      s.remember(b, "Befriended " + a.name);
    }
    l.social = 100;
    s.remember(a, "Talked with " + b.name);
    if (l.phone) {
      l.mail.unshift(b.name + " · " + (b.mind.words || b.mind.plan));
      l.mail.length = Math.min(l.mail.length, 15);
    }
    return a.mind.words;
  } else if (cmd === "Drive") {
    if (!s.control.drive && ac.vehicle?.condition === 0)
      return "Service your vehicle at the market or transit hub";
    if (!ac.ride) return "Acquire a vehicle at the transit hub";
    s.control.drive = !s.control.drive;
    return s.control.drive ? "Driving · roads only" : "Walking";
  } else if (cmd === "Own") {
    const h = nearby(0);
    if (
      !h ||
      l.plot >= 0 ||
      a.account.property >= 0 ||
      a.money < 15 ||
      s.citizens.some((b) => b.account.property === h.p)
    )
      return "Find an unowned house with $15 in cash";
    ac.property = a.home = l.plot = h.p;
    s.remember(a, "Purchased a house");
    a.money -= 15;
    t.budget += 15;
    post(t, s.tick, a.id, "Treasury", 15, "Real estate");
    log(s, a, "Bought home");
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
