import { convey, type fieldbook } from "./frontier";
import { exchange, type psyche } from "./culture";
import type { Citizen, Sim, Town } from "./sim";
import { clamp, hash } from "./world";
type Experience = {
  text: string;
  weight: number;
  at: number;
  p: number;
  tone: number;
};
export function mind(id: number) {
  const gene = (i: number) => hash(id * 137 + i);
  return {
    ...({} as {
      field?: ReturnType<typeof fieldbook>;
      psyche?: ReturnType<typeof psyche>;
    }),
    flight: false,
    genes: [gene(0), gene(1), gene(2), gene(3)],
    local: [] as Experience[],
    core: [] as Experience[],
    opinion: {} as Record<number, number>,
    skills: Array(8).fill(0) as number[],
    scores: {} as Record<string, number>,
    decisions: [] as string[],
    mood: {
      Happiness: 70,
      Sadness: 0,
      Fear: 0,
      Anger: 0,
      Curiosity: 50,
      Jealousy: 0,
      Trust: 50,
      Loneliness: 30,
      Confidence: 50,
      Stress: 10,
      Hope: 50,
    },
    avoid: -1,
    until: 0,
    spoken: 0,
    words: "",
    shift: id % 3,
    plan: "Settle in",
    group: ["Growers", "Makers", "Storytellers"][id % 3],
    lastContact: 0,
  };
}
export function recall(
  a: Citizen,
  text: string,
  at: number,
  tone = 1,
  weight = 5,
  p = a.p,
) {
  const m = a.mind;
  if (m.local.some((e) => e.text === text && at - e.at < 100)) return;
  m.local.unshift({ text, weight, at, p, tone });
  if (m.local.length > 6) m.local.pop();
}
export function reflect(a: Citizen, t: Town, s: Sim) {
  const m = a.mind,
    e = m.mood;
  for (let i = m.local.length - 1; i >= 0; i--) {
    const v = m.local[i];
    if (s.tick - v.at < 60) continue;
    m.local.splice(i, 1);
    if (v.weight >= 5) {
      m.core.push(v);
      m.core.sort((a, b) => b.weight - a.weight || b.at - a.at);
      m.core.length = Math.min(8, m.core.length);
    }
  }
  if (
    m.core.length &&
    s.tick - m.core.at(-1)!.at > 1200 * m.core.at(-1)!.weight
  )
    m.core.pop();
  const danger =
    m.local.find((v) => v.tone < 0) ??
    m.core.find((v) => v.tone < 0 && s.tick - v.at < 400);
  e.Happiness = a.happy;
  e.Sadness = 100 - a.happy;
  e.Fear = a.scared > s.tick ? 95 : danger ? 45 : Math.max(0, e.Fear - 3);
  e.Anger = clamp(
    a.traits[7] * 38 + (t.crisis ? 38 : 0) + (100 - t.approval) * 0.2,
    0,
    100,
  );
  e.Curiosity = (a.traits[3] * 0.7 + 0.3 * (1 - a.education)) * 100;
  e.Loneliness = clamp((s.tick - m.lastContact) * 0.4, 0, 100);
  e.Trust = clamp(e.Trust * 0.96 + 4 * a.traits[1], 0, 100);
  e.Confidence = clamp(
    25 + a.skill * 45 + Math.min(a.rep, 30) - e.Fear * 0.3,
    0,
    100,
  );
  e.Stress = clamp(
    (100 - a.energy) * 0.33 +
      a.hunger * 0.4 +
      t.pollution * 0.2 +
      (a.home < 0 ? 12 : 0),
    0,
    100,
  );
  e.Hope = clamp(
    t.approval * 0.45 +
      e.Confidence * 0.45 +
      (m.core.some((v) => v.tone > 0) ? 10 : 0),
    0,
    100,
  );
  m.plan =
    a.hunger > 65
      ? "Eat before work"
      : a.home < 0
        ? "Save for housing"
        : a.age < 16
          ? "Study, then seek employment"
          : e.Loneliness > 65
            ? "Visit the market to find company"
            : a.money < 10
              ? "Earn a reserve for meals"
              : "Work, then return home";
}
export function preference(a: Citizen, s: Sim, task: string, p: number) {
  const m = a.mind,
    e = m.mood;
  const routine = (Math.floor(s.tick / 10) + m.shift) % 3;
  const risk = m.avoid === p && s.tick < m.until ? 24 : 0;
  if (task === "Sleep") return e.Stress * 0.05 + (routine === 2 ? 5 : 0);
  if (task === "Eat") return e.Sadness * 0.04;
  if (task === "Flee") return e.Fear * 0.14;
  if (task === "Socialize")
    return (
      e.Loneliness * 0.12 +
      e.Trust * 0.05 -
      e.Anger * 0.07 +
      (routine === 1 ? 4 : 0) +
      (s.tick % 1200 < 40 ? 9 : 0) -
      risk
    );
  if (task === "Explore")
    return (
      (m.psyche?.hypothesis ? 4 : 0) +
      (m.psyche && s.tick - m.psyche.lastDream < 40 ? 5 : 0) +
      (e.Curiosity - e.Fear) * 0.09 +
      e.Confidence * 0.035 -
      risk
    );
  return (
    (e.Hope + e.Jealousy + e.Happiness - 130) * 0.04 +
    (routine === 0 ? 5 : 0) +
    m.skills[a.job] * 4 -
    risk
  );
}
export function talk(s: Sim, a: Citizen, b: Citizen, manual = false) {
  const m = a.mind,
    n = b.mind;
  if (
    (!manual && m.lastContact + 15 > s.tick) ||
    b.frozen ||
    !s.index.has(b.id)
  )
    return;
  m.lastContact = s.tick;
  convey(s, a, b);
  exchange(s, a, b);
  const score =
    (a.traits[1] - 0.45) * 15 + (m.group === n.group ? 5 : 0) - a.traits[7] * 4;
  if (Object.keys(m.opinion).length >= 12 && m.opinion[b.id] === undefined)
    delete m.opinion[+Object.keys(m.opinion)[0]];
  const value = (m.opinion[b.id] = clamp(
    (m.opinion[b.id] ?? 0) + score,
    -100,
    100,
  ));
  m.mood.Trust = clamp(m.mood.Trust + score, 0, 100);
  m.mood.Jealousy = clamp((b.money - a.money) * a.traits[2], 0, 100);
  // A local request for a meal can cause a real transfer.
  if (
    b.hunger > 65 &&
    !b.food &&
    a.food &&
    a.traits[1] > a.traits[2] &&
    a.hunger < 45 &&
    value >= 0
  ) {
    a.food--;
    b.food++;
    a.rep += 0.25;
    n.mood.Trust = clamp(n.mood.Trust + 8, 0, 100);
    recall(b, "Shared a meal with " + a.name, s.tick, 1, 7);
    m.words = "Take my meal, " + b.name + ".";
    m.spoken = s.tick;
    return;
  }
  const news = n.local.find(
    (v) => v.at < s.tick && !m.local.some((w) => w.text === v.text),
  );
  if (news && value >= 0 && m.mood.Trust > 25) {
    recall(a, news.text, s.tick, news.tone, news.weight - 1, news.p);
    m.words = "I heard from " + b.name + " · " + news.text;
    if (news.tone < 0) {
      m.avoid = news.p;
      m.until = s.tick + 160;
    }
    if (value > 40) a.belief = b.belief;
  } else
    m.words =
      value < -15
        ? "I still distrust " + b.name
        : a.hunger > 60
          ? "Can you spare food, " + b.name + "?"
          : s.tick % 1200 < 40
            ? "Come celebrate spring, " + b.name + "!"
            : "Meet our " + m.group + " at the market.";
  if (!s.languages[a.town].name) m.words = "Gestures toward the gathering";
  else if (s.tick % 7 === 0) {
    const lang = s.languages[a.town];
    m.words =
      (lang.reverse
        ? b.name + " " + lang.greeting
        : lang.greeting + " " + b.name) +
      " · " +
      m.words;
  }
  m.spoken = s.tick;
}
