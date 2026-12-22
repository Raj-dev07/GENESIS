import { post } from "./ledger";
import type { Citizen, Sim, Town } from "./sim";

export type Vehicle = {
  model: number;
  condition: number;
  quality: number;
  cost: number;
};
export function validVehicle(v: Vehicle) {
  return (
    !!v &&
    [1, 2, 3].includes(v.model) &&
    Number.isFinite(v.condition) &&
    v.condition >= 0 &&
    v.condition <= 100 &&
    v.quality >= 1 &&
    v.quality <= 3 &&
    Number.isInteger(v.quality) &&
    Number.isFinite(v.cost) &&
    v.cost >= 0 &&
    v.cost <= 100000
  );
}
export function resale(v: Vehicle) {
  return Math.floor(v.cost * v.condition * 0.5) / 100;
}
export function usedPrice(v: Vehicle) {
  return Math.max(0.01, Math.ceil(resale(v) * 125) / 100);
}
// Earlier saves only record the mode. Assign ordinary condition and quality
// when the vehicle first moves or changes hands.
export function owned(a: Citizen): Vehicle {
  return (
    a.account.vehicle ?? {
      model: a.account.ride,
      condition: 100,
      quality: 1,
      cost: 10,
    }
  );
}
export function wear(a: Citizen, highway: boolean) {
  const v = (a.account.vehicle ??= owned(a));
  v.condition = Math.max(0, v.condition - (highway ? 0.12 : 0.2) / v.quality);
}
function give(a: Citizen, v: Vehicle) {
  a.account.ride = v.model;
  a.account.vehicle = v;
}
export function returnVehicle(a: Citizen, t: Town) {
  const v = owned(a);
  if (v.condition > 0 && (t.city.used?.length ?? 0) < 8)
    (t.city.used ??= []).push(v);
  else t.stock[9]++; // recover one manufactured part at end of life
  a.account.ride = a.account.moving = 0;
  delete a.account.vehicle;
}
export function dealership(s: Sim, t: Town, a: Citizen, op: string) {
  if (!t.counts[14]) return "No local transit hub";
  const ac = a.account;
  let charge = 0;
  if (op === "Service vehicle") {
    if (!ac.ride || owned(a).condition >= 100) return "No maintenance due";
    if (t.stock[9] < 1 || a.money < 2)
      return "Requires one manufactured part and $2";
    t.stock[9]--;
    const v = (ac.vehicle ??= owned(a));
    v.condition = Math.min(100, v.condition + 60);
    charge = 2;
  } else if (op === "Sell vehicle") {
    if (!ac.ride || (t.city.used?.length ?? 0) >= 8)
      return "No vehicle or dealer lot full";
    const value = resale(owned(a));
    if (value <= 0 || t.budget < value)
      return "Repair first or wait for dealer funding";
    returnVehicle(a, t);
    t.budget -= value;
    a.money += value;
    post(t, s.tick, "Treasury", a.id, value, "Trade-in");
    return "Sold for $" + value;
  } else {
    if (ac.ride) return "Already own a vehicle";
    const used = op === "Buy used";
    const lot = t.city.used,
      v = lot?.[0];
    if (used && !v) return "No used vehicle available";
    if (!used && t.stock[11] < 1) return "No vehicles in stock";
    charge = used ? usedPrice(v!) : t.prices[11];
    if (a.money < charge) return "Need $" + charge.toFixed(2);
    if (used) give(a, { ...lot!.shift()!, cost: charge });
    else {
      t.stock[11]--;
      const model =
        t.era >= 6 && (s.control.id === a.id || t.stock[7] >= 1)
          ? s.control.id === a.id
            ? 3
            : 2 + (a.id % 2)
          : 1;
      const quality =
        1 +
        Number(t.city.known[8] && t.city.grid) +
        Number(t.city.known[9] && t.counts[5] > 0);
      give(a, { model, quality, cost: charge, condition: 100 });
    }
  }
  t.budget += charge;
  a.money -= charge;
  post(t, s.tick, a.id, "Treasury", charge, op);
  return op + " · paid $" + charge.toFixed(2);
}
