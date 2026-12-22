import { feeders } from "./feeders";
import { post } from "./ledger";
import { circuit } from "./services";
import { flames, expose, spawnGrouped } from "./population";
import { trace, witness } from "./culture";
import { changeSea, destroyBuildings, evacuate } from "./coast";
import { plan } from "./bridges";
import { cell } from "./climate";
import { dist, type Sim } from "./sim";
import { brushDistance, clamp, traits, type Options } from "./world";
export const powers = {
  Creation: [
    "Human",
    "Bridge",
    "Species",
    "Raise",
    "Lower",
    "Animal",
    "Forest",
    "Mountain",
    "Island",
    "River",
    "Resources",
    "Settlement",
    "Grassland",
    "Desert",
    "Ocean",
  ],
  Nature: [
    "Rain",
    "Snow",
    "Lightning",
    "Earthquake",
    "Flood",
    "Drought",
    "Tornado",
    "Tsunami",
    "Volcano",
    "Meteor",
    "Wildfire",
  ],
  Blessings: [
    "Heal",
    "Immortality",
    "Intelligence",
    "Wealth",
    "Fertility",
    "Research",
    "Restore",
    "Happiness",
  ],
  Reality: [
    "Winter",
    "Oasis",
    "Clear",
    "Haste",
    "Stasis",
    "Flight",
    "Crown",
    "Forget",
    "Freeze",
    "Thaw",
    ...traits,
  ],
};
export const major = [
  "Earthquake",
  "Flood",
  "Tornado",
  "Tsunami",
  "Volcano",
  "Meteor",
  "Wildfire",
  "Ocean",
  "Lower",
];
export function nearest(s: Sim, p: number) {
  return s.towns.reduce((a, b) =>
    dist(a.p, p, s.o.size) < dist(b.p, p, s.o.size) ? a : b,
  );
}
export function intervene(
  s: Sim,
  name: string,
  p: number,
  r: number,
  value = 1,
  duration = 350,
  shape = 0,
  naturalCause = 0,
) {
  const n = s.o.size,
    t = nearest(s, p),
    i = s.towns.indexOf(t);
  if (p < 0 || p >= n * n) return;
  const effect = naturalCause
    ? {
        id: trace(s, name + " near " + t.name, p, naturalCause),
        cuts: undefined as number[] | undefined,
      }
    : witness(s, name, p, r, t.name, shape);
  const distanceTo = (q: number) =>
    brushDistance(
      (q % n) - (p % n),
      Math.floor(q / n) - Math.floor(p / n),
      shape,
    );
  const dead = s.disasterDeaths,
    structures = s.houses.length;
  if (name === "Bridge") {
    plan(s, p, true);
    return;
  }
  if (name === "Clear") {
    s.zones = s.zones.filter((z) => dist(z.p, p, n) > r);
    return;
  }
  if (["Stasis", "Haste", "Oasis", "Winter"].includes(name)) {
    if (s.zones.length >= 64) s.zones.shift();
    s.zones.push({
      p,
      r,
      name,
      end: ["Winter", "Oasis"].includes(name) ? 0 : s.tick + duration,
    });
    return;
  }
  if (
    s.depth &&
    ((name === "Species" && s.animals.length > 990) ||
      (name === "Animal" && s.animals.length >= 999) ||
      (name === "Settlement" && s.towns.length >= 12))
  )
    return;
  if (name === "Species") {
    const species = "Grove " + s.tick + "-" + p;
    for (let j = 0; j < 5; j++)
      s.animals.push({
        p: s.find(p, r),
        k: 0,
        energy: 65,
        species,
        adapt: cell(s, p).temp,
      });
    s.event(species + " emerged near " + t.name);
    return;
  }
  if (name === "Crown") {
    let closest = r;
    let a;
    for (const v of s.citizens) {
      const range = distanceTo(v.p);
      if (v.post < 0 && v.town === i && range <= closest) {
        closest = range;
        a = v;
      }
    }
    if (a) {
      t.leader = a.id;
      t.rule = "Monarchy";
      s.event(a.name + " crowned in " + t.name);
    }
    return;
  }
  if (name === "Human") {
    if (s.total() >= s.o.limit) return;
    if (s.citizens.length < 1200) {
      const a = s.spawn(i, p, 20);
      post(t, s.tick, "Creation", a.id, a.money, "Starting cash");
    } else spawnGrouped(s, i, p);
  } else if (name === "Animal")
    s.animals.push({
      p,
      k: s.land.tiles[p] < 5 ? 3 : (s.rand() * 3) | 0,
      energy: 55,
    });
  else if (name === "Settlement") {
    const id = s.settle(p);
    post(
      s.towns[id],
      s.tick,
      "Creation",
      "Treasury",
      s.towns[id].budget,
      "Settlement",
    );
    for (
      let j = 0;
      j < 12 && s.total() < s.o.limit && s.citizens.length < 1200;
      j++
    ) {
      const a = s.spawn(id, p, 22);
      post(s.towns[id], s.tick, "Creation", a.id, a.money, "Starting cash");
    }
  } else if (name === "Research") t.science += 1500 * value;
  else if (["Rain", "Snow", "Drought"].includes(name)) {
    s.weather = name;
    s.until = s.tick + duration;
  } else {
    const tile: Record<string, number> = {
      Forest: 7,
      Mountain: 11,
      Island: 6,
      River: 4,
      Grassland: 6,
      Desert: 10,
      Ocean: 1,
      Flood: 3,
      Tsunami: 2,
      Volcano: 13,
      Meteor: 14,
      Earthquake: 14,
      Restore: 6,
    };
    const danger = powers.Nature.includes(name);
    if (name === "Lightning") {
      s.weather = "Thunderstorm";
      s.until = s.tick + 80;
    }
    const fire = ["Wildfire", "Lightning", "Meteor", "Volcano"].includes(name)
      ? flames(s)
      : undefined;
    const cx = p % n,
      cy = Math.floor(p / n),
      radius = Math.floor(r);
    for (let y = Math.max(-cy, -radius); y <= Math.min(n - 1 - cy, radius); y++)
      for (
        let x = Math.max(-cx, -radius);
        x <= Math.min(n - 1 - cx, radius);
        x++
      ) {
        if (shape ? brushDistance(x, y, shape) > r : x * x + y * y > r * r)
          continue;
        const k = p + x + y * n;
        if (name === "Raise" || name === "Lower") {
          s.dirty.add(k);
          const h = (s.land.height[k] = clamp(
            s.land.height[k] + (name === "Raise" ? 1 : -1) * value * 20,
            0,
            255,
          ));
          s.edit(k, h < 75 + s.o.sea ? 2 : h > 160 ? 11 : 6);
        }
        if (name === "River" && effect && s.land.tiles[k] >= 15)
          (effect.cuts ??= []).push(k);
        if (tile[name] !== undefined) s.edit(k, tile[name]);
        if (name === "Resources") {
          delete s.reserves[k];
          s.land.ore[k] = 1 + Math.floor(s.rand() * 5);
          s.dirty.add(k);
        }
        if (name === "Fertility" || name === "Restore" || name === "Island")
          s.land.soil[k] = 255;
        if (fire && !fire.has(k)) {
          fire.add(k);
          s.fires.push(k);
        }
        if (name === "Tornado" && s.land.tiles[k] === 7) s.edit(k, 6);
      }
    if (name === "Restore") {
      t.pollution = 0;
      s.fires = s.fires.filter((k) => distanceTo(k) > r);
    }
    if (name === "Lower") destroyBuildings(s, (k) => s.land.tiles[k] < 5);
    else if (major.includes(name) || name === "River") {
      destroyBuildings(s, (k) => distanceTo(k) <= r);
    }
    if (danger) {
      const strength = clamp(value, 0, 10);
      expose(s, name, (k) => {
        const distance = distanceTo(k);
        if (distance > r) return 0;
        const edge = distance / Math.max(1, r);
        return strength * (name === "Meteor" ? 100 : 38 * (1 - 0.25 * edge));
      });
    }
    for (const sites of Object.values(s.districts))
      for (const g of sites)
        if (distanceTo(g.p) <= r) {
          if (name === "Heal") g.health = 100;
          if (s.land.tiles[g.p] < 5) g.p = evacuate(s, g.p);
        }
    for (let a of s.citizens)
      if (a.post < 0 && distanceTo(a.p) <= r) {
        if (name === "Tornado") a.p = s.find(p, r + 4);
        if (name === "Flight") a.mind.flight = true;
        if (name === "Forget") {
          a.mind.psyche = undefined;
          a.mind.core = [];
          a.mind.local = [];
          a.mind.avoid = -1;
          a.scared = 0;
        }
        if (name === "Heal") a.health = 100;
        if (name === "Immortality") a.immortal = true;
        if (name === "Intelligence") a.intellect = 1;
        if (name === "Wealth") {
          a.money += 500 * value;
          post(
            s.towns[a.town],
            s.tick,
            "Creation",
            a.id,
            500 * value,
            "Wealth grant",
          );
        }
        if (name === "Happiness") a.happy = 100;
        if (name === "Freeze" || name === "Thaw") a.frozen = name === "Freeze";
        if (traits.includes(name))
          a.traits[traits.indexOf(name)] = clamp(value);
        if (s.land.tiles[a.p] < 5) {
          a.p = evacuate(s, a.p);
          a.target = a.p;
        }
      }
  }
  if (s.disasterDeaths > dead || s.houses.length < structures) {
    const id = effect?.id ?? trace(s, name + " near " + t.name, p);
    trace(
      s,
      s.disasterDeaths -
        dead +
        " immediate deaths · " +
        Math.max(0, structures - s.houses.length) +
        " buildings lost",
      p,
      id,
    );
  }
  if (
    destructive(name) ||
    ["Drought", "Rain", "Snow", "Research"].includes(name)
  )
    s.event(name + " near " + t.name + ".", p);
}
function destructive(name: string) {
  return major.includes(name) || name === "Lightning";
}
export function rules(s: Sim, o: Partial<Options>) {
  if (o.sea !== undefined && s.o.sea !== o.sea) {
    changeSea(s, o.sea);
  }
  Object.assign(s.o, o);
  if (s.depth) s.o.limit = Math.min(80, s.o.limit);
}
export const layers = [
  "Natural",
  "Population",
  "Temperature",
  "Humidity",
  "Groundwater",
  "Snowpack",
  "Wealth",
  "Happiness",
  "Pollution",
  "Borders",
  "Resources",
  "Utilities",
  "Feeder load",
  "Traffic",
  "Fertility",
];
export function overlay(s: Sim, mode: string) {
  const {
      land: L,
      o: { size: n },
    } = s,
    h = new Uint8Array(n * n);
  if (mode === "Feeder load") {
    for (const t of s.towns) {
      const net = feeders(s, t);
      for (const [p, amount] of net.load)
        h[p] = Math.max(h[p], Math.round((235 * amount) / net.limit(p)));
      for (const p of net.refused) h[p] = 255;
    }
    return h;
  }
  if (mode === "Utilities") {
    for (const t of s.towns)
      for (const p of circuit(s, t))
        h[p] = t.city.grid ? 255 : t.city.water ? 160 : 65;
    return h;
  }
  if (mode === "Fertility") return L.soil;
  if (["Population", "Wealth", "Happiness"].includes(mode)) {
    if (mode === "Population")
      for (const sites of Object.values(s.districts))
        for (const g of sites) h[g.p] = Math.min(255, h[g.p] + 100 * g.count);
    for (let a of s.citizens)
      if (a.post < 0)
        h[a.p] = Math.min(
          255,
          h[a.p] +
            (mode === "Population"
              ? 100
              : mode === "Wealth"
                ? a.money * 4
                : a.happy * 2.55),
        );
  } else
    for (let k = 0; k < h.length; k++) {
      if (mode === "Resources") h[k] = L.ore[k] * 50;
      if (mode === "Temperature")
        h[k] = clamp(65 + cell(s, k).temp * 3, 0, 255);
      if (mode === "Humidity") h[k] = cell(s, k).humidity * 2.55;
      if (mode === "Snowpack") h[k] = cell(s, k).snow * 2.55;
      if (mode === "Groundwater") h[k] = cell(s, k).water * 2.55;
      if (mode === "Traffic") h[k] = Math.min(255, s.traffic[k] * 5);
      if ((mode === "Borders" || mode === "Pollution") && L.tiles[k] >= 5) {
        if (mode === "Borders") {
          let highest = 0;
          for (let i = 0; i < s.towns.length; i++) {
            const local = s.towns[i];
            if (
              !local.pop ||
              local.fallen ||
              (local.band && !local.band.village)
            )
              continue;
            const radius =
              4 +
              Math.sqrt(local.pop) * 1.1 +
              local.era +
              Math.sqrt(local.sites.length);
            const score = radius - dist(local.p, k, n);
            if (score > highest) {
              highest = score;
              h[k] = i + 1;
            }
          }
          continue;
        }
        const t = nearest(s, k);
        h[k] = clamp(t.pollution * 3 - dist(t.p, k, n), 0, 255);
      }
    }
  return h;
}
