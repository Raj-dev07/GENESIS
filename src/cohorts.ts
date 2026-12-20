import { clamp } from "./world";
// Statistical residents live in three age bands. Carry fractional flows rather
// than rounding every small settlement up to a whole birth or death per day.
export function cohorts(size = 0) {
  const children = Math.floor(size * 0.24),
    elders = Math.floor(size * 0.12);
  return {
    children,
    elders,
    workers: size - children - elders,
    born: 0,
    died: 0,
    carry: [0, 0, 0, 0],
    food: 0,
    harvest: 0,
  };
}
export function demographics(
  c: ReturnType<typeof cohorts>,
  days: number,
  yieldFactor: number,
  capacity: number,
  age = 1,
  housing = true,
) {
  const count = c.children + c.workers + c.elders;
  if (!count || !(days > 0) || !Number.isFinite(days)) return count;
  c.harvest = c.workers * 0.18 * days * yieldFactor;
  const demand = count * 0.1 * days;
  const available = c.food + c.harvest;
  const shortage = 1 - clamp(available / demand);
  c.food = clamp(available - demand, 0, Math.max(1, count * 8));
  function transfer(i: number, flow: number, max: number) {
    const raw = c.carry[i] + flow;
    c.carry[i] = raw % 1;
    return Math.min(max, Math.floor(raw));
  }
  const years = (days * age) / 120;
  const born = transfer(
    0,
    housing && c.workers >= 2 ? c.workers * 0.034 * years * (1 - shortage) : 0,
    Math.max(0, capacity - count),
  );
  const adults = transfer(1, (c.children * years) / 16, c.children);
  const retired = transfer(2, (c.workers * years) / 49, c.workers);
  const deaths = transfer(
    3,
    (c.elders * years) / 16 + count * shortage * 0.002 * days,
    count,
  );
  const old = Math.min(deaths, c.elders),
    working = Math.min(c.workers, deaths - old);
  c.elders += Math.min(retired, c.workers - working) - old;
  c.workers +=
    Math.min(adults, c.children - (deaths - old - working)) -
    Math.min(retired, c.workers - working) -
    working;
  c.children +=
    born -
    Math.min(adults, c.children - (deaths - old - working)) -
    (deaths - old - working);
  c.born += born;
  c.died += deaths;
  return count + born - deaths;
}
