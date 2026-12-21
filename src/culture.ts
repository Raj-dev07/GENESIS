import { visible } from "./frontier";
import { brushDistance, hash, key, clamp } from "./world";
import type { Sim, Citizen } from "./sim";
export type Cause = {
  id: number;
  source: number;
  tick: number;
  text: string;
  p: number;
  cuts?: number[];
  contributors?: number[];
};
export function trace(
  s: Sim,
  text: string,
  p: number,
  source = 0,
  others: number[] = [],
) {
  const id = ++s.sequence;
  const event: Cause = { id, tick: s.tick, text, p, source };
  for (const n of others) {
    if (!n || n >= id || event.source === n || event.contributors?.includes(n))
      continue;
    if (!event.source) event.source = n;
    else (event.contributors ??= []).push(n);
    if (event.contributors?.length === 3) break;
  }
  s.causes.push(event);
  if (s.causes.length > 160) s.causes.shift();
  return id;
}
// The event ring is chronological. Reverse order keeps causes after their
// effects in the inspector, including when several paths share an ancestor.
export function dependencies(records: Cause[], why: number) {
  const pending = new Set([why]);
  const chain: Cause[] = [];
  for (let i = records.length - 1; i >= 0 && pending.size; i--) {
    const e = records[i];
    if (!pending.delete(e.id)) continue;
    chain.push(e);
    if (e.source) pending.add(e.source);
    for (const extra of e.contributors ?? []) pending.add(extra);
  }
  return { chain, missing: [...pending] };
}
export function dialect(seed: string, town: number) {
  const root = key(seed) + town * 413;
  const word = (i: number) =>
    [1, 2]
      .map((j) => {
        const a = root + 73 * i + j;
        return [
          "na",
          "se",
          "lu",
          "ka",
          "tu",
          "ve",
          "ro",
          "mi",
          "da",
          "ha",
          "pi",
          "zi",
        ][Math.floor(hash(a) * 12)];
      })
      .join("");
  return {
    name: word(0),
    greeting: word(1),
    sky: word(2),
    water: word(3),
    reverse: hash(root) > 0.5,
    shrine: -1,
    rites: 0,
  };
}
export function psyche() {
  return {
    evidence: 0,
    hypothesis: "",
    observation: "",
    dream: "",
    lastDream: -1000,
    source: 0,
  };
}
export function witness(
  s: Sim,
  name: string,
  p: number,
  r: number,
  town: string,
  shape = 0,
) {
  if (
    ![
      "Heal",
      "Rain",
      "Meteor",
      "Lightning",
      "River",
      "Snow",
      "Flight",
      "Wealth",
      "Immortality",
      "Crown",
    ].includes(name)
  )
    return;
  const cause = trace(s, name + " near " + town, p);
  const n = s.o.size;
  const entry = s.causes.at(-1)!;
  for (const a of s.citizens) {
    const range = brushDistance(
      (p % n) - (a.p % n),
      Math.floor(p / n) - Math.floor(a.p / n),
      shape,
    );
    const loud = name === "Meteor" || name === "Lightning";
    if (a.post >= 0 || a.frozen || range > r + (loud ? 8 : 3)) continue;
    if (range > r && (range > r + 3 || !visible(s, a.p, p, r + 3))) {
      if (loud) {
        s.remember(a, "Heard a distant impact");
        a.mind.mood.Fear = Math.min(100, a.mind.mood.Fear + 8);
      }
      continue;
    }
    const m = a.mind,
      h = (m.psyche ??= psyche());
    const sign =
      name === "Rain" && s.weather === "Drought"
        ? "Rain after drought"
        : name === "River"
          ? "Water rising"
          : name === "Heal"
            ? "Sudden recovery"
            : name;
    if (
      (name === "Heal" && a.health >= 100) ||
      (["Heal", "Wealth", "Flight", "Immortality"].includes(name) && range > r)
    )
      continue;
    h.observation = sign;
    h.evidence = Math.min(12, h.evidence + 1);
    h.source = cause;
    s.remember(a, "Witnessed " + sign);
    if (h.evidence >= 2) {
      const lang = s.languages[a.town];
      const skeptic = a.education * 0.5 + a.intellect * 0.3 + a.traits[3] * 0.2;
      h.hypothesis =
        skeptic > 0.65
          ? "Can we test the pattern?"
          : a.traits[3] > 0.55
            ? "Could someone be guiding us?"
            : lang.sky
              ? "Keepers of " + lang.sky
              : "What moved the sky?";
      if (h.hypothesis.startsWith("Keepers") && lang.shrine < 0)
        lang.shrine = a.p;
      h.source = trace(s, a.name + " wondered · " + h.hypothesis, a.p, cause);
      m.mood.Curiosity = Math.min(100, m.mood.Curiosity + 12);
    }
  }
  return entry;
}
export function exchange(s: Sim, a: Citizen, b: Citizen) {
  const h = b.mind.psyche;
  if (h?.hypothesis && a.mind.mood.Trust > 45 && !a.mind.psyche?.hypothesis) {
    const m = (a.mind.psyche ??= psyche());
    m.hypothesis = h.hypothesis;
    m.source = trace(
      s,
      a.name + " heard " + b.name + "’s theory",
      a.p,
      h.source,
    );
    s.remember(a, b.name + " said · " + m.hypothesis);
  }
  if (a.town !== b.town && a.mind.mood.Trust > 60)
    s.languages[a.town].greeting = s.languages[b.town].greeting;
}
export function dream(s: Sim, a: Citizen) {
  const h = a.mind.psyche;
  if (s.tick - (h?.lastDream ?? -1000) < 180 || hash(s.tick + 97 * a.id) > 0.14)
    return;
  const mem = a.mind.local[0]?.text ?? a.goal;
  const m = (a.mind.psyche ??= psyche());
  m.lastDream = s.tick;
  m.dream =
    (a.mind.mood.Fear > 40 ? "I fled from " : "I returned to ") +
    mem +
    " · " +
    (m.hypothesis || a.mind.plan);
  a.creativity = clamp(a.creativity + 0.001);
  a.happy = clamp(a.happy + (a.mind.mood.Fear > 40 ? -2 : 2), 0, 100);
}
export function tradition(s: Sim, i: number, people: Citizen[]) {
  const lang = s.languages[i];
  if (!lang || s.tick % 1200 >= 30) return;
  if (s.tick % 12000 < 30 && s.towns[i].city.trade < 1)
    lang.greeting =
      lang.greeting.slice(0, 2) +
      dialect(s.o.seed + s.tick, i).greeting.slice(2);
  if (lang.shrine < 0 || s.tick < (lang.rites + 1) * 1200) return;
  const followers = people.filter(
    (a) => a.mind.psyche?.hypothesis === "Keepers of " + lang.sky && !a.frozen,
  );
  if (followers.length >= 3) {
    lang.rites = Math.floor(s.tick / 1200);
    for (const a of followers) {
      a.happy = Math.min(100, a.happy + 5);
      s.remember(a, "Celebrated the " + lang.sky + " gathering");
    }
    s.event(
      s.towns[i].name + " · " + followers.length + " celebrated " + lang.sky,
      lang.shrine,
    );
  }
}
