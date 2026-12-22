import { dealership } from "./dealer";
import {
  layout,
  entrance,
  navigable,
  floorPath,
  place,
  roomArea,
} from "./interior";
import { serviceAt } from "./services";
import { post } from "./ledger";
import { footOnly } from "./bridges";
import { cell } from "./climate";
import { reserve } from "./market";
import { dist, type Sim, type Citizen } from "./sim";
import { clamp } from "./world";
export const backgrounds = [
  "Homeless",
  "Poor",
  "Middle class",
  "Wealthy",
  "Student",
  "Farmer",
  "Business owner",
  "Random citizen",
  "Custom scenario",
];
export const furniture = [
  "Bed",
  "Chair",
  "Kitchen",
  "Fridge",
  "Computer",
  "TV",
  "Bathroom",
  "Wardrobe",
  "Chest",
];
export const stages = ["Foundation", "Walls", "Door", "Windows", "Roof"];
export type Profile = {
  name: string;
  town: number;
  scenario: number;
  job: number;
  cash: number;
  trait: number;
  skill: number;
  hair: number;
  style: number;
  skin: number;
  shirt: number;
  creative: number;
};
export function room() {
  return {
    stage: 0,
    rooms: 1,
    ...({} as { slots?: number[]; doors?: number[]; walls?: number[] }),
    paint: 0,
    power: false,
    water: false,
    garden: false,
    food: 0,
    wood: 0,
    items: [] as string[],
  };
}
export function identity() {
  return {
    wood: 0,
    stone: 0,
    thirst: 12,
    hygiene: 90,
    stamina: 100,
    comfort: 65,
    temp: 37,
    social: 70,
    stress: 8,
    creative: false,
    run: false,
    jumps: 0,
    ...({} as {
      device?: ReturnType<typeof import("./digital").device>;
      swim?: boolean;
      tools?: number;
      applying?: number;
    }),
    facing: 1,
    inside: -1,
    ...({} as { tile?: number; placing?: number }),
    plot: -1,
    phone: false,
    note: "",
    mail: [] as string[],
    ledger: [] as string[],
    shifts: 0,
    career: -1,
    profile: null as Profile | null,
  };
}
export function createLife(s: Sim, c: Profile) {
  const t = s.towns[c.town];
  if (!t || t.fallen || s.land.tiles[t.p] < 5)
    return "Choose a habitable settlement";
  if (s.total() >= s.o.limit || s.citizens.length >= 1200)
    return "Population limit reached. Possess a citizen or adjust the limit.";
  const a = s.spawn(c.town, t.p, c.scenario === 4 ? 18 : 23);
  const l = (s.lives[a.id] = identity());
  l.profile = { ...c };
  l.creative = !!c.creative;
  if (c.name.trim()) a.name = c.name.trim().slice(0, 32);
  a.traits[c.trait] = 0.98;
  a.mind.skills[c.skill] = 0.7;
  a.skill = 0.55;
  a.job = [7, 1, 3, 5, 4, 0, 5, a.job, c.job][c.scenario];
  a.money = [0, 7, 45, 180, 12, 20, 95, a.money, clamp(c.cash, 0, 1000)][
    c.scenario
  ];
  a.business = c.scenario === 6;
  if (t.band && !t.band.mint) {
    a.money = 0;
    a.business = false;
    a.job = 7;
  }
  if (!c.scenario) {
    a.home = -1;
    a.food = 0;
  }
  post(t, s.tick, "Arrival", a.id, a.money, "Starting cash");
  a.look = c.shirt % 12;
  if (s.lives[s.control.id]) s.lives[s.control.id].inside = -1;
  s.control = { id: a.id, dx: 0, dy: 0, drive: false };
  s.player = a.id;
  s.remember(
    a,
    "Started a new life in " + t.name + " · " + backgrounds[c.scenario],
  );
}
export function survival(s: Sim, a: Citizen, d: number) {
  const l = s.lives[a.id];
  if (!l) return;
  if (l.inside !== -1 && !s.houses.some((h) => h.p === l.inside)) l.inside = -1;
  if (l.creative) {
    a.hunger = l.thirst = 0;
    a.energy = a.health = l.stamina = 100;
    return;
  }
  const air = cell(s, a.p);
  l.temp = 37 + (l.inside >= 0 ? 0 : clamp(air.temp - 20, -45, 45) * 0.05);
  l.thirst = clamp(
    l.thirst + d * s.o.difficulty * (0.7 + Math.max(0, l.temp - 37)),
    0,
    100,
  );
  l.hygiene = Math.max(0, l.hygiene - d * 0.34);
  l.stamina = Math.min(100, l.stamina + d * 2);
  l.social = clamp(
    l.social + d * (s.tick - a.mind.lastContact < 5 ? 0.5 : -0.22),
    0,
    100,
  );
  l.comfort = clamp(
    (l.inside >= 0 ? 65 : 32) + 0.35 * l.hygiene - 12 * Math.abs(37 - l.temp),
    0,
    100,
  );
  l.stress = clamp(100 - (a.energy + l.social + l.comfort) / 3, 0, 100);
  a.happy = clamp(a.happy + d * (40 - l.stress) * 0.012, 0, 100);
  // Fast-forward delegates basic routines to the resident, always debiting real stores.
  if (d >= 5) {
    const t = s.towns[a.town];
    if (l.thirst > 55 && t.stock[3] >= 1) {
      t.stock[3]--;
      l.thirst -= 55;
    }
    if (a.hunger > 55 && !a.food && a.money >= t.prices[2] && t.stock[2] >= 1) {
      a.food++;
      a.money -= t.prices[2];
      t.stock[2]--;
      t.budget += t.prices[2];
      post(t, s.tick, a.id, "Treasury", t.prices[2], "Meal");
      log(s, a, "Food during fast forward");
    }
    if (a.hunger > 55 && a.food) {
      a.food--;
      a.hunger -= 55;
    }
    if (a.energy < 25) a.energy += 25;
  }
  if (l.thirst >= 97) a.health = Math.max(0, a.health - 0.6 * d);
}
export function log(s: Sim, a: Citizen, line: string) {
  const l = s.lives[a.id];
  l.ledger.unshift(
    "Day " +
      (1 + Math.floor(s.tick / 10)) +
      " · " +
      line +
      " · $" +
      a.money.toFixed(2),
  );
  if (l.ledger.length > 30) l.ledger.pop();
}
export function humanAction(
  s: Sim,
  a: Citizen,
  cmd: string,
): string | undefined {
  const l = (s.lives[a.id] ??= identity()),
    t = s.towns[a.town],
    n = s.o.size,
    p = a.p;
  const near = (k: number) => dist(k, p, n) <= 3;
  const market =
    near(t.p) ||
    s.houses.some((h) => h.type === 2 && h.town === a.town && near(h.p));
  const pay = (cost: number) => {
    if (a.money < cost) return false;
    a.money -= cost;
    t.budget += cost;
    post(t, s.tick, a.id, "Treasury", cost, "Purchase");
    log(s, a, cmd);
    return true;
  };
  const goods = (i: number, q: number) => {
    if (t.stock[i] < q || !pay(q * t.prices[i])) return false;
    t.stock[i] -= q;
    return true;
  };
  const h = s.homes[l.plot];
  const owned = h && near(l.plot);
  if (
    cmd.startsWith("Partition ") ||
    cmd.startsWith("Floor ") ||
    cmd.startsWith("Arrange ") ||
    cmd.startsWith("Door ")
  ) {
    const r = s.homes[l.inside],
      value = Number(cmd.split(" ")[1]);
    if (!r || !Number.isInteger(value)) return "Enter your home first";
    const { slots, doors } = layout(r);
    if (cmd.startsWith("Floor ") && l.placing === undefined) {
      const dest = floorPath(r, l.tile ?? entrance, value);
      if (dest < 0) return "Choose an open floor tile";
      l.tile = dest;
      return "Room " + (1 + Math.floor(dest / roomArea));
    }
    if (l.plot !== l.inside) return "Owners can change the layout";
    if (cmd.startsWith("Partition ")) {
      if (value < 0 || value >= roomArea * r.rooms || value === l.tile)
        return "Choose an empty floor tile";
      const walls = new Set(r.walls);
      const build = !walls.delete(value);
      if (build) walls.add(value);
      const plan = { ...r, walls: [...walls] };
      if (!navigable(plan))
        return "Keep entrances, rooms and furniture accessible";
      if (build && l.wood < 1) return "Each partition needs one timber";
      if (build) l.wood--;
      r.walls = plan.walls;
      delete l.placing;
      return build ? "Partition installed" : "Partition removed";
    }
    if (cmd.startsWith("Arrange ")) {
      if (value < 0 || value >= slots.length) return "Select furniture";
      if (l.placing === value) {
        delete l.placing;
        return "Move cancelled";
      }
      l.placing = value;
      return "Tap an open tile for " + r.items[value];
    }
    if (cmd.startsWith("Door ")) {
      if (value < 0 || value >= doors.length) return "Invalid doorway";
      const copy = [...doors];
      for (let i = 1; i < 5; i++) {
        copy[value] = (doors[value] + i) % 5;
        if (navigable({ ...r, doors: copy })) {
          r.doors = copy;
          return "Door moved";
        }
      }
      return "Clear the doorway first";
    }
    if (
      l.placing === undefined ||
      value === l.tile ||
      value < 0 ||
      value >= roomArea * r.rooms
    )
      return "Choose a different tile";
    const next = [...slots];
    next[l.placing] = value;
    if (!navigable({ ...r, slots: next }))
      return "Keep floors, doors and furniture accessible";
    r.slots = next;
    delete l.placing;
    return "Furniture moved";
  }
  switch (cmd) {
    case "Bank": {
      if (!market || !a.account.bank) return "Visit town with bank savings";
      const cash = Math.min(20, a.account.bank);
      a.account.bank -= cash;
      post(t, s.tick, "Bank " + a.id, a.id, cash, "Withdrawal");
      a.money += cash;
      log(s, a, "Withdrawal");
      break;
    }
    case "Ride": {
      const dest = s.towns.find(
        (v) => v !== t && v.counts[14] && s.nav.corridor(t.p, v.p).length,
      );
      if (!near(t.p) || !t.counts[14] || t.stock[11] < 1 || !dest || t.era < 5)
        return "Need connected transit hubs and a bus at the town center";
      const path = s.nav.corridor(t.p, dest.p);
      const fuel = path.length * 0.01;
      if (path.some((p) => footOnly(s, p)))
        return "The bus cannot cross a footbridge";
      if (t.stock[7] < fuel || !pay(2)) return "Bus requires fuel and $2";
      t.stock[7] -= fuel;
      t.stock[11]--;
      dest.stock[11]++;
      for (const q of path) s.traffic[q] = Math.min(65535, s.traffic[q] + 1);
      a.p = a.target = dest.p;
      s.relocate(a, s.towns.indexOf(dest));
      s.control.drive = false;
      l.career = -1;
      l.inside = -1;
      delete s.control.destination;
      s.remember(a, "Took the bus to " + dest.name);
      return "Arrived in " + dest.name;
    }
    case "Run":
      l.run = !l.run;
      return l.run ? "Running" : "Walking";
    case "Drink":
    case "Wash":
      if (
        !market &&
        !(s.homes[l.inside]?.water && serviceAt(s, t, l.inside).water) &&
        ![1, -1, n, -n].some(
          (d) =>
            Math.abs(((p + d) % n) - (p % n)) <= 1 && s.land.tiles[p + d] === 4,
        )
      )
        return "Find a river, town center or piped home";
      if (t.stock[3] < 1) return "Water shortage";
      t.stock[3]--;
      if (cmd === "Drink") l.thirst = 0;
      else l.hygiene = 100;
      break;
    case "Craft":
      if (l.wood < 2 || l.stone < 1) return "Gather two wood and one stone";
      if (l.tools) return "Your hatchet is still usable";
      l.wood -= 2;
      l.stone--;
      l.tools = 8;
      log(s, a, "Crafted a stone hatchet");
      return "Hatchet ready · 8 uses";
    case "Gather": {
      if (a.energy < 4) return "Rest first";
      const spots = [0, 1, -1, n, -n]
        .map((d) => d + p)
        .filter((k) => dist(k, p, n) <= 1);
      const tree = spots.find((k) => s.land.tiles[k] === 7),
        rock = spots.find((k) => reserve(s, k) >= 1);
      if (tree !== undefined) {
        s.edit(tree, 6);
        l.wood += l.tools ? 6 : 4;
        if (l.tools) l.tools--;
      } else if (rock !== undefined) {
        const q = Math.min(3, Math.floor(reserve(s, rock)));
        s.reserves[rock] = reserve(s, rock) - q;
        l.stone += q;
        if (s.reserves[rock] === 0) {
          delete s.reserves[rock];
          s.land.ore[rock] = 0;
          s.dirty.add(rock);
        }
      } else return "Stand by a forest or mineral deposit";
      s.scan(t);
      a.energy -= 4;
      break;
    }
    case "Timber":
    case "Stone":
      if (!market || !goods(cmd === "Timber" ? 0 : 1, 4))
        return "Buy four units at the town center with enough cash and stock";
      if (cmd === "Timber") l.wood += 4;
      else l.stone += 4;
      break;
    case "Drop":
      if (!a.food) return "No meals";
      a.food--;
      s.drops[p] = (s.drops[p] ?? 0) + 1;
      break;
    case "Pick":
      if (!s.drops[p]) return "Nothing here";
      a.food++;
      if (!--s.drops[p]) delete s.drops[p];
      break;
    case "Claim": {
      if (h || a.account.property >= 0) return "You already hold land";
      if (
        ![5, 6, 7, 8, 10, 12].includes(s.land.tiles[p]) ||
        s.homes[p] ||
        s.houses.some((b) => b.p === p) ||
        dist(t.p, p, n) > 14
      )
        return "Find open land within 14 tiles of town, off the road";
      if (t.rule !== "Tribal council" && !pay(5)) return "Land costs $5";
      s.homes[p] = room();
      l.plot = p;
      s.remember(a, "Claimed a plot");
      break;
    }
    case "Build": {
      if (
        !owned ||
        h.stage >= 5 ||
        s.land.tiles[l.plot] < 5 ||
        s.houses.some((b) => b.p === l.plot)
      )
        return "Stand by an unfinished plot on dry land";
      const stone = h.stage === 0 ? 3 : 0,
        wood = [0, 3, 1, 1, 3][h.stage];
      if (l.stone < stone || l.wood < wood || a.energy < 3)
        return "Need " + stone + " stone, " + wood + " wood and 3 energy";
      l.wood -= wood;
      l.stone -= stone;
      a.energy -= 3;
      h.stage++;
      if (h.stage === 5) {
        s.edit(l.plot, 6);
        s.houses.push({ town: a.town, p: l.plot, type: 0, start: s.tick - 12 });
        t.sites.push(l.plot);
        t.counts[0]++;
        a.account.property = a.home = l.plot;
        s.remember(a, "Completed my house");
        s.event(a.name + " completed a home in " + t.name, l.plot);
      }
      return stages[h.stage - 1] + " completed";
    }
    case "Enter": {
      const b = s.houses
        .filter((x) => x.type === 0 || x.type === 8)
        .sort((x, y) => dist(p, x.p, n) - dist(p, y.p, n))
        .find(
          (x) =>
            dist(p, x.p, n) <= 1.5 &&
            (x.p === a.home || x.p === a.account.property),
        );
      if (!b) return "Stand next to your residence";
      s.homes[b.p] ??= { ...room(), stage: 5, items: ["Chair", "Bed"] };
      if (b.p === a.account.property) l.plot = b.p;
      a.p = a.target = l.inside = b.p;
      l.tile = entrance;
      delete l.placing;
      delete s.control.destination;
      s.control.drive = false;
      break;
    }
    case "Leave":
      l.inside = -1;
      break;
    case "Expand":
    case "Paint":
    case "Garden":
    case "Power":
    case "Plumbing":
      if (!owned || h.stage < 5) return "Visit your finished home";
      if (cmd === "Power" && (!serviceAt(s, t, l.plot).power || h.power))
        return "Requires a live grid and unwired home";
      if (cmd === "Plumbing" && (!serviceAt(s, t, l.plot).water || h.water))
        return "Requires waterworks and unconnected home";
      if (cmd === "Garden" && h.garden) return "Already planted";
      if (cmd === "Expand" && (h.rooms >= 4 || l.wood < 4))
        return "Four wood per room, up to four rooms";
      if (!pay(3)) return "Need $3";
      if (cmd === "Expand") {
        l.wood -= 4;
        const doors = layout(h).doors;
        const door = [1, 3, 0, 4, 2].find((c) =>
          navigable({ ...h, rooms: h.rooms + 1, doors: [...doors, c] }),
        );
        if (door === undefined) {
          l.wood += 4;
          t.budget -= 3;
          a.money += 3;
          post(t, s.tick, "Treasury", a.id, 3, "Refund");
          return "Clear space for a door";
        }
        h.rooms++;
        h.doors = [...doors, door];
      }
      if (cmd === "Paint") h.paint = (h.paint + 1) % 3;
      if (cmd === "Garden") {
        h.garden = true;
        s.land.soil[l.plot] = 255;
        s.dirty.add(l.plot);
      }
      if (cmd === "Power") h.power = true;
      if (cmd === "Plumbing") h.water = true;
      break;
    case "Phone":
      if (
        l.phone ||
        !market ||
        !t.city.grid ||
        !t.city.known[7] ||
        !goods(9, 1)
      )
        return "Requires internet, electricity and a manufactured good at market";
      l.phone = true;
      break;
    case "Vehicle":
    case "Sell vehicle":
    case "Buy used":
    case "Service vehicle": {
      if (s.control.drive || l.inside >= 0) return "Step outside on foot first";
      if (
        !market &&
        !s.houses.some((b) => b.type === 14 && b.town === a.town && near(b.p))
      )
        return "Visit a market or transit hub";
      const before = a.money;
      const result = dealership(s, t, a, cmd);
      if (before !== a.money) log(s, a, result);
      return result;
    }
    case "Clinic": {
      if (a.health >= 100) return "Already healthy";
      const clinic = s.houses.find(
        (b) => b.type === 4 && b.town === a.town && near(b.p),
      );
      if (!clinic) return "Visit a hospital with $3";
      const grid = serviceAt(s, t, clinic.p);
      if (!grid.water || !grid.power || !pay(3))
        return "Needs water, power and $3";
      t.stock[3]--;
      t.stock[8] -= 0.1;
      a.health = Math.min(100, a.health + 45);
      break;
    }
    default: {
      const item = cmd.slice(1);
      if (!furniture.includes(item)) return undefined;
      const r = s.homes[l.inside];
      if (!r) return "Enter your home first";
      if (cmd.startsWith("+")) {
        if (
          r.items.includes(item) ||
          l.inside !== l.plot ||
          r.items.length >= 3 * r.rooms
        )
          return "Need an empty slot in an owned room";
        if (["Computer", "TV", "Fridge"].includes(item) && !t.city.known[4])
          return "Requires electrical technology";
        if (a.money < 4) return "Need $4";
        const plan = { ...r, items: [...r.items, item] };
        if (!place(plan, r.items.length, l.tile ?? entrance))
          return "Clear space for furniture";
        pay(4);
        r.slots = plan.slots;
        r.items.push(item);
        break;
      }
      if (!r.items.includes(item)) return "Install this item first";
      const dest = floorPath(
        r,
        l.tile ?? entrance,
        layout(r).slots[r.items.indexOf(item)],
        true,
      );
      if (dest < 0) return "No route to " + item;
      l.tile = dest;
      if (
        ["Computer", "TV", "Fridge"].includes(item) &&
        (!r.power || !serviceAt(s, t, l.inside).power)
      )
        return "Connect to a powered grid";
      const plumbing =
        item === "Bathroom" ? serviceAt(s, t, l.inside) : undefined;
      if (item === "Bathroom" && (!r.water || !plumbing?.water))
        return "Connect plumbing first";
      if (["Computer", "TV"].includes(item)) t.stock[8] -= 0.1;
      switch (item) {
        case "Bed":
          a.energy = l.stamina = 100;
          break;
        case "Chair":
          l.stamina = 100;
          a.energy = Math.min(100, a.energy + 15);
          break;
        case "Bathroom":
          t.stock[3]--;
          if (!plumbing?.sewer)
            t.city.waste = Math.min(100, t.city.waste + 0.5);
          l.hygiene = 100;
          break;
        case "Wardrobe":
          a.look = (a.look + 1) % 12;
          if (l.profile) l.profile.shirt = a.look % 6;
          break;
        case "Computer":
          a.education = clamp(a.education + 0.02);
          t.science += 0.2;
          break;
        case "TV":
          a.happy = Math.min(100, a.happy + 20);
          break;
        case "Kitchen":
          if (!a.food) return "Buy food first";
          a.food--;
          a.hunger = Math.max(0, a.hunger - 85);
          break;
        case "Fridge":
          if (cmd[0] === ">" && a.food) {
            a.food--;
            r.food++;
          } else if (cmd[0] === "<" && r.food) {
            r.food--;
            a.food++;
          } else return "No food to move";
          t.stock[8] -= 0.1;
          break;
        case "Chest":
          if (cmd[0] === ">" && l.wood) {
            l.wood--;
            r.wood++;
          } else if (cmd[0] === "<" && r.wood) {
            r.wood--;
            l.wood++;
          } else return "No wood to move";
          break;
      }
    }
  }
  return cmd + " · " + a.name;
}
