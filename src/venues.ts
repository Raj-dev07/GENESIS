import { dist, places, type Citizen, type Sim } from "./sim";
import { room, log } from "./human";
import { floorPath, entrance } from "./interior";
import { serviceAt } from "./services";
import { footOnly } from "./bridges";
import { post } from "./ledger";
import { clamp } from "./world";

// Venue layout is derived from the actual site. Only residents' positions
// persist. Public furnishings cannot be moved into a player's inventory.
const desks: Record<number, [string, string, string]> = {
  1: ["Irrigate crops", "Seedlings", "Chest"],
  2: ["Buy a meal", "Produce", "Chest"],
  3: ["Attend a class", "Books", "Chair"],
  4: ["Get treatment · $3", "First aid", "Bed"],
  5: ["Fabricate goods", "Machine", "Chest"],
  6: ["Learn engineering · $1", "Books", "Computer"],
  7: ["Generate electricity", "Machine", "Computer"],
  9: ["Contribute research", "Computer", "Books"],
  10: ["Refine two iron", "Machine", "Chest"],
  11: ["Refill water", "Tap", "Machine"],
  12: ["Process wastewater", "Machine", "Tap"],
  13: ["Take a break", "Seedlings", "Chair"],
  14: ["Bus · $2", "Tickets", "Chair"],
  15: ["Train · $3", "Tickets", "Chair"],
  16: ["Boat · $3", "Tickets", "Chest"],
  17: ["Flight · $8", "Tickets", "Chair"],
  18: ["Study networking", "Computer", "Books"],
  19: ["Buy clothing", "Wardrobe", "Chair"],
};
export function venue(type: number) {
  const d = desks[type];
  if (!d) return;
  const seats = type === 3 || type === 6 || (type >= 14 && type <= 17);
  return {
    label: d[0],
    plan: {
      ...room(),
      stage: 5,
      paint: type % 3,
      items: [d[1], d[2], seats ? "Chair" : "Lamp"],
      slots: seats ? [2, 5, 9] : [1, 4, 10],
    },
  };
}
export function directory(s: Sim, a: Citizen) {
  const list = new Map<number, { type: number; p: number; distance: number }>();
  for (const h of s.houses) {
    if (!desks[h.type] || h.town !== a.town) continue;
    const distance = dist(h.p, a.p, s.o.size);
    if (distance < (list.get(h.type)?.distance ?? Infinity))
      list.set(h.type, { type: h.type, p: h.p, distance });
  }
  return [...list.values()].sort((x, y) => x.distance - y.distance);
}
export function visit(s: Sim, a: Citizen, cmd: string) {
  const l = s.lives[a.id],
    t = s.towns[a.town];
  const enter = cmd.startsWith("Visit ");
  if (!enter && l.inside < 0) return;
  if (enter && (l.inside >= 0 || s.control.drive || a.post >= 0))
    return "Leave first and approach on foot";
  const p = enter ? Number(cmd.slice(6)) : l.inside;
  const h = s.houses.find((h) => h.p === p && h.town === a.town),
    v = h && venue(h.type);
  if (!v || !h)
    return enter || cmd === "Service"
      ? "This facility is unavailable"
      : undefined;
  if (enter) {
    if (dist(a.p, p, s.o.size) > 1.5 || s.land.tiles[p] < 5)
      return "Walk to the entrance first";
    l.tile = entrance;
    delete l.placing;
    delete s.control.destination;
    l.inside = a.target = a.p = p;
    return "Entered " + places[h.type];
  }
  if (cmd === "Leave") {
    l.inside = -1;
    return "Outside";
  }
  if (a.p !== p) {
    l.inside = -1;
    return "Visit interrupted";
  }
  const walk = cmd.startsWith("Floor ");
  if (!walk && cmd !== "Service") {
    if (["Talk", "Eat", "Rest", "Work"].includes(cmd) || cmd.startsWith("OS "))
      return;
    return "Leave the building first";
  }
  const dest = floorPath(
    v.plan,
    l.tile ?? entrance,
    walk ? Number(cmd.slice(6)) : v.plan.slots[0],
    !walk,
  );
  if (dest < 0) return "Choose an open tile";
  l.tile = dest;
  if (walk) return "Inside " + places[h.type];
  const z = t.stock,
    site = h.type,
    grid = serviceAt(s, t, p);
  if ([5, 6, 9, 10, 12, 15, 17, 18].includes(site) && !grid.power)
    return "No electricity at this site";
  const pay = (amount: number) => {
    if (a.money < amount) return false;
    a.money -= amount;
    t.budget += amount;
    post(t, s.tick, a.id, "Treasury", amount, places[site]);
    log(s, a, v.label);
    return true;
  };
  if (site >= 14 && site <= 17) {
    const to = s.towns.findIndex(
      (b) =>
        b !== t &&
        !b.fallen &&
        b.pop > 0 &&
        b.counts[site] &&
        (!t.band || t.band.contacts.includes(s.towns.indexOf(b))) &&
        (site === 17 ||
          s.nav.corridor(
            site === 16 ? t.water : t.p,
            site === 16 ? b.water : b.p,
            site === 16,
          ).length > 1),
    );
    if (to < 0) return "No connected destination";
    const other = s.towns[to],
      route =
        site === 17
          ? []
          : s.nav.corridor(
              site === 16 ? t.water : t.p,
              site === 16 ? other.water : other.p,
              site === 16,
            );
    if (
      site === 15 &&
      (!t.city.known[5] || route.some((q) => !(s.land.routes[q] & 2)))
    )
      return "Requires continuous rails";
    if (site === 17 && !t.city.known[8]) return "Flight technology unavailable";
    if (site <= 15 && route.some((q) => footOnly(s, q)))
      return "Route limited to pedestrians";
    const fuel = site === 15 ? 8 : 7,
      cost =
        site === 17
          ? 2 + dist(t.p, other.p, s.o.size) * 0.05
          : route.length * 0.01;
    if (z[11] < 1 || z[fuel] < cost) return "Insufficient fleet or fuel";
    if (!pay(site === 17 ? 8 : site === 14 ? 2 : 3)) return "Insufficient fare";
    z[fuel] -= cost;
    z[11]--;
    other.stock[11]++;
    for (const q of route) s.traffic[q] = Math.min(65535, s.traffic[q] + 1);
    l.inside = -1;
    l.career = -1;
    s.relocate(a, to);
    a.target = a.p = other.p;
    s.remember(a, v.label.split(" ·")[0] + " to " + other.name);
    return "Arrived in " + other.name;
  }
  if ([1, 3, 5, 6, 7, 9, 10, 12, 18].includes(site) && a.energy < 4)
    return "Rest first";
  switch (site) {
    case 1:
      if (z[3] < 1 || s.land.soil[p] >= 255)
        return "Need water and a dry field";
      z[3]--;
      s.land.soil[p] = Math.min(255, s.land.soil[p] + 6);
      s.dirty.add(p);
      break;
    case 2:
      if (z[2] < 1 || !pay(t.band && !t.band.mint ? 0 : t.prices[2]))
        return "No affordable food";
      z[2]--;
      a.food++;
      return "Bought a meal";
    case 3:
    case 6:
    case 18:
      if (site === 18 && (!t.city.known[7] || !t.city.works?.exchange))
        return "Need a working exchange";
      if (site === 6 && !pay(1)) return "Tuition costs $1";
      a.education = clamp(a.education + (site === 3 ? 0.02 : 0.04));
      if (site !== 3) {
        a.mind.skills[6] = clamp(a.mind.skills[6] + 0.025);
        z[8] -= 0.1;
      }
      t.city.studies += 0.2;
      break;
    case 4:
      if (a.health >= 100) return "Already healthy";
      if (!grid.water || !grid.power || !pay(3))
        return "Needs water, power and $3";
      z[3]--;
      z[8] -= 0.1;
      a.health = Math.min(100, a.health + 45);
      return "Treatment received";
    case 5:
      if (z[4] < 1 || z[8] < 1) return "Need iron and electricity";
      z[4]--;
      z[8]--;
      z[9] += 3;
      t.pollution += 0.025;
      break;
    case 7:
      if (!t.city.known[4] || z[5] < 1 || !s.o.energy || z[8] >= t.pop)
        return "Need coal, technology and demand";
      z[5]--;
      z[8] += 5 * s.o.energy;
      t.pollution += 0.012;
      break;
    case 9:
      if (a.education < 0.35) return "Requires 35% education";
      z[8] -= 0.1;
      t.city.studies += a.education;
      t.science += a.intellect * s.o.discovery;
      break;
    case 10:
      if (z[4] < 2 || z[5] < 1 || !t.city.known[5])
        return "Needs two iron, coal and industrial machinery";
      z[4] -= 2;
      z[5]--;
      z[8] -= 0.1;
      z[10] += 2;
      t.pollution += 0.035;
      break;
    case 11:
      if (!grid.water) return "Disconnected or empty";
      z[3]--;
      l.thirst = 0;
      return "Water refilled";
    case 12:
      if (!grid.sewer || t.city.waste < 1)
        return "No connected wastewater to process";
      z[8] -= 0.1;
      t.city.waste--;
      break;
    case 13:
      a.happy = Math.min(100, a.happy + 10);
      l.stress = Math.max(0, l.stress - 12);
      return "Rested in the park";
    case 19:
      if (z[9] < 1 || !pay(t.prices[9])) return "No affordable clothing";
      z[9]--;
      a.look = (a.look + 1) % 12;
      if (l.profile) l.profile.shirt = a.look % 6;
      return "Changed clothes";
  }
  a.energy -= 4;
  a.skill = clamp(a.skill + 0.003);
  s.remember(a, v.label + " at " + places[site]);
  return v.label + " · completed";
}
