import {cell} from './climate'
import { dist, traits, type Sim } from "./sim";
import { clamp, type Options } from "./world";
export const powers = {
  Creation: [
    "Human","Species","Raise","Lower",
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
  Reality: ["Winter","Oasis","Clear","Haste","Stasis","Flight","Crown","Forget","Freeze", "Thaw", ...traits],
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
];
export function nearest(s: Sim, p: number) {
  return s.towns.reduce((a, b) =>
    dist(a.p, p, s.o.size) < dist(b.p, p, s.o.size) ? a : b,
  );
}
function destroyBuildings(s: Sim, damaged: (p: number) => boolean) {
  const lost = new Set<number>();
  s.houses = s.houses.filter((h) => {
    if (!damaged(h.p)) return true;
    lost.add(h.p);
    const town = s.towns[h.town];
    town.counts[h.type]--;
    town.sites = town.sites.filter((k) => k !== h.p);
    return false;
  });
  for (const a of s.citizens)
    if (lost.has(a.home)) {
      a.home = -1;
      s.remember(a, "Lost home");
    }
}
function evacuate(s: Sim, p: number) {
  for (let r = 4; r <= s.o.size; r *= 2) {
    const dest = s.find(p, r);
    if (s.land.tiles[dest] >= 5) return dest;
  }
  return p;
}
export function intervene(
  s: Sim,
  name: string,
  p: number,
  r: number,
  value = 1,duration=350,
) {
  const n = s.o.size,
    t = nearest(s, p),
    i = s.towns.indexOf(t);
  if (p < 0 || p >= n * n) return;
  if(name==='Clear'){s.zones=s.zones.filter(z=>dist(z.p,p,n)>r);return}
  if(['Stasis','Haste','Oasis','Winter'].includes(name)){
  if(s.zones.length>=64)s.zones.shift()
  s.zones.push({p,r,name,end:['Winter','Oasis'].includes(name)?0:s.tick+duration});return}
  if(name==='Species'){
    const species='Grove '+s.tick+'-'+p
    for(let j=0;j<5;j++)s.animals.push({p:s.find(p,r),k:0,energy:65,species,adapt:cell(s,p).temp})
    s.event(species+' emerged near '+t.name);return
  }
  if(name==='Crown'){
    const a=s.citizens.find(a=>a.town===i&&dist(a.p,p,n)<=r)
    if(a){t.leader=a.id;t.rule='Monarchy';s.event(a.name+' crowned in '+t.name)}
    return
  }
  if (name === "Human") {
    if (s.total() >= s.o.limit) return;
    if (s.citizens.length < 1200) s.spawn(i, p, 20);
    else t.extra++;
  } else if (name === "Animal")
    s.animals.push({
      p,
      k: s.land.tiles[p] < 5 ? 3 : (s.rand() * 3) | 0,
      energy: 55,
    });
  else if (name === "Settlement") {
    const id = s.settle(p);
    for (
      let j = 0;
      j < 12 && s.total() < s.o.limit && s.citizens.length < 1200;
      j++
    )
      s.spawn(id, p, 22);
  } else if (name === "Research") t.science += 1500*value;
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
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        const k = p + x + y * n;
        if (
          k < 0 ||
          k >= n * n ||
          Math.abs((k % n) - (p % n)) > r ||
          Math.hypot(x, y) > r
        )
          continue;
        if(name==='Raise'||name==='Lower'){
        const h=s.land.height[k]=clamp(s.land.height[k]+(name==='Raise'?1:-1)*value*20,0,255)
        s.edit(k,h<75+s.o.sea?2:h>160?11:6)
        }
        if (tile[name] !== undefined) s.edit(k, tile[name]);
        if (name === "Resources") {
          s.land.ore[k] = 1 + Math.floor(s.rand() * 5);
          s.dirty.add(k);
        }
        if (name === "Fertility" || name === "Restore" || name === "Island")
          s.land.soil[k] = 255;
        if (["Wildfire", "Lightning", "Meteor", "Volcano"].includes(name))
          s.fires.push(k);
        if (name === "Tornado" && s.land.tiles[k] === 7) s.edit(k, 6);
      }
    if (name === "Restore") {
      t.pollution = 0;
      s.fires = s.fires.filter((k) => dist(k, p, n) > r);
    }
    if (major.includes(name) || name === "River") {
      destroyBuildings(s, (k) => dist(k, p, n) <= r);
    }
    for (let a of s.citizens)
      if (dist(a.p, p, n) <= r) {
        if (danger) {
          a.health = Math.max(
            a.immortal ? 1 : 0,
            a.health - (name === "Meteor" ? 100 : 38),
          );
          a.scared = s.tick + 80;
          s.remember(a, "Caught in " + name);
          if (name === "Tornado") a.p = s.find(p, r + 4);
        }
        if(name==='Flight')a.mind.flight=true
        if(name==='Forget'){a.mind.core=[];a.mind.local=[];a.mind.avoid=-1;a.scared=0}
        if (name === "Heal") a.health = 100;
        if (name === "Immortality") a.immortal = true;
        if (name === "Intelligence") a.intellect = 1;
        if (name === "Wealth") a.money += 500*value;
        if (name === "Happiness") a.happy = 100;
        if (name === "Freeze" || name === "Thaw") a.frozen = name === "Freeze";
        if (traits.includes(name)) a.traits[traits.indexOf(name)] = value;
        if (s.land.tiles[a.p] < 5) {
          a.p = evacuate(s, a.p);
          a.target = a.p;
        }
      }
  }
  if (
    destructive(name) ||
    ["Drought", "Rain", "Snow", "Research"].includes(name)
  )
    s.event(name + " near " + t.name + ".",p);
}
function destructive(name: string) {
  return major.includes(name) || name === "Lightning";
}
export function rules(s: Sim, o: Partial<Options>) {
  if (o.sea !== undefined && s.o.sea !== o.sea) {
    for (let k = 0; k < s.land.tiles.length; k++) {
      const h = s.land.height[k];
      if (h < 75 + o.sea && s.land.tiles[k] >= 5) s.edit(k, 2);
      if (h >= 75 + o.sea && s.land.tiles[k] < 3) s.edit(k, 5);
    }
    destroyBuildings(s, (p) => s.land.tiles[p] < 5);
    for (const t of s.towns)
      if (s.land.tiles[t.p] < 5) {
        t.p = evacuate(s, t.p);
        s.scan(t);
        s.event(t.name + " lost its center to the sea.");
      }
    for (const a of s.citizens)
      if (s.land.tiles[a.p] < 5) {
        a.p = a.target = evacuate(s, a.p);
        a.scared = s.tick + 80;
        s.remember(a, "Displaced by the sea");
      }
    s.event("Sea level changed to " + o.sea + ".");
  }
  Object.assign(s.o, o);
}
export const layers = [
  "Natural",
  "Population",
  "Temperature","Humidity","Groundwater","Snowpack",
  "Wealth",
  "Happiness",
  "Pollution",
  "Borders",
  "Resources",
  "Traffic",
  "Fertility",
];
export function overlay(s: Sim, mode: string) {
  const {
      land: L,
      o: { size: n },
    } = s,
    h = new Uint8Array(n * n);
  if (mode === "Fertility") return L.soil;
  if (["Population", "Wealth", "Happiness"].includes(mode)) {
    for (let a of s.citizens)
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
      if(mode==='Temperature')h[k]=clamp(65+cell(s,k).temp*3,0,255)
      if(mode==='Humidity')h[k]=cell(s,k).humidity*2.55
      if(mode==='Snowpack')h[k]=cell(s,k).snow*2.55
      if(mode==='Groundwater')h[k]=cell(s,k).water*2.55
      if (mode === "Traffic") h[k] = Math.min(255, s.traffic[k] * 5);
      if ((mode === "Borders" || mode === "Pollution") && L.tiles[k] >= 5) {
        const t = nearest(s, k);
        h[k] =
          mode === "Borders"
            ? s.towns.indexOf(t) + 1
            : clamp(t.pollution * 3 - dist(t.p, k, n), 0, 255);
      }
    }
  return h;
}
