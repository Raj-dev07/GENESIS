import type { Town, Citizen } from "./sim";
export type Payment = {
  at: number;
  from: string;
  to: string;
  amount: number;
  purpose: string;
};
export type Books = {
  journal: Payment[];
  cursor?: number;
  volume: number;
  count: number;
  samples: [number, number, number, number][];
};
// Each entry represents a single transfer. The source and recipient always
// share a value, including fractional prices below the display precision.
export function post(
  t: Town,
  at: number,
  from: string | number,
  to: string | number,
  amount: number,
  purpose: string,
) {
  if (amount === 0) return;
  if (!Number.isFinite(amount) || amount < 0) throw Error("Invalid payment");
  const b: Books = (t.city.books ??= {
    journal: [],
    volume: 0,
    count: 0,
    samples: [],
  });
  b.count++;
  b.volume += amount;
  if (b.journal.length < 32) {
    b.journal.push({ at, from: String(from), to: String(to), amount, purpose });
    return;
  }
  // An absent cursor denotes a legacy chronological array, oldest first.
  const i = b.cursor ?? 0;
  const entry = b.journal[i];
  entry.at = at;
  entry.from = String(from);
  entry.to = String(to);
  entry.amount = amount;
  entry.purpose = purpose;
  b.cursor = (i + 1) % 32;
}
export function payments(b: Books) {
  const i = b.cursor ?? 0;
  return b.journal.slice(i).concat(b.journal.slice(0, i)).reverse();
}
export function sample(t: Town, tick: number, people: Citizen[]) {
  const b = t.city.books;
  if (!b) return;
  const balance = people.reduce(
    (v, a) => v + a.money + a.account.bank,
    t.budget + (t.city.contracts ?? 0),
  );
  b.samples.push([tick, t.prices[2], t.gdp, balance]);
  if (b.samples.length > 48) b.samples.shift();
}

// Currency held on this planet's books, including off-world citizens and
// cash reserved for pending work. Each escrow is counted exactly once.
export function moneySupply(s: import("./sim").Sim) {
  let total = 0;
  for (const t of s.towns)
    total += t.budget + (t.city.contracts ?? 0) + (t.city.relief ?? 0);
  for (const a of s.citizens) total += a.money + a.account.bank;
  for (const trip of s.trips) total += trip.escrow;
  for (const b of s.spans) if (b.paid && !b.open) total += b.cost * 0.5;
  return total;
}
