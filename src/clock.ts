import { regional } from "./planet";
import { burn } from "./population";
import { survival } from "./human";
import type { Sim } from "./sim";
import { bridges, buildSpan, travel } from "./bridges";
import { move } from "./citizen";
import { clamp } from "./world";
export const TICK_MS = 8640000;
export function clock() {
  return { real: false, offset: 0, paused: false };
}
export function seconds(s: Sim) {
  return Math.floor((s.tick * TICK_MS + s.clock.offset) / 1000);
}
export function face(time: number) {
  return [Math.floor(time / 3600) % 24, Math.floor(time / 60) % 60, time % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export function advanceReal(s: Sim, ms: number, offline = false) {
  if (!(ms > 0 && Number.isFinite(ms))) return;
  ms = Math.min(ms, 7 * 86400000);
  if (
    !Number.isFinite(s.clock.offset) ||
    s.clock.offset < 0 ||
    s.clock.offset >= TICK_MS
  )
    throw Error("Invalid clock");
  // Split large catch-up intervals so sleep, food and age are interleaved.
  while (s.clock.offset + ms > TICK_MS) {
    const delta = TICK_MS - s.clock.offset;
    advanceReal(s, delta, true);
    ms -= delta;
  }
  const before = s.clock.offset;
  const end = before + ms;
  const ticks = Math.floor(end / TICK_MS);
  s.clock.offset = end % TICK_MS;
  const pulses = Math.floor(end / 500) - Math.floor(before / 500);
  const minutes = Math.floor(end / 60000) - Math.floor(before / 60000);
  burn(s, pulses);
  // Motion never accumulates a multi-hour walking backlog on resume.
  if (!offline && pulses) {
    const utc = (s.tick * TICK_MS + end) / 3600000;
    if (s.cuts.length || s.spans.some((v) => !v.open && !v.crew)) bridges(s, 0);
    for (const a of s.citizens) {
      if (a.frozen || a.post >= 0) continue;
      if (s.control.id === a.id) {
        for (let i = 0; i < Math.min(pulses, 4); i++) move(s, a);
        continue;
      }
      if (s.spans.length && buildSpan(s, a, (500 * pulses) / TICK_MS)) continue;
      if (s.journeys[a.id] && travel(s, a, Math.min(4, pulses))) continue;
      const t = s.towns[a.town];
      const hr =
        (utc +
          24 +
          (regional(s.o)
            ? 24 * (((a.p % s.o.size) + 0.5) / s.o.size - 0.5)
            : 0)) %
        24;
      if (a.hunger > 75 || a.energy < 10 || a.scared > s.tick) s.choose(a, t);
      else if (hr < 6 || hr >= 22) {
        a.task = "Sleep";
        a.target = a.home >= 0 ? a.home : t.p;
        a.reason = "Night rest";
      } else if (
        a.task === "Sleep" ||
        a.task === "Citizen mode" ||
        !Object.keys(a.mind.scores).length ||
        minutes
      )
        s.choose(a, t);
      if (minutes && a.task === "Eat" && a.p === a.target) s.interact(a, t, 1);
      a.walk = 0;
      if (a.p !== a.target) {
        const k = s.nav.step(a.p, a.target);
        if (k !== a.p) {
          a.p = k;
          a.walk = 1;
          s.traffic[k] = Math.min(65535, s.traffic[k] + 1);
        }
      }
    }
  }
  // Distribute survival over the 144 minutes in a legacy tick.
  if (minutes) {
    for (const a of s.citizens) {
      if (a.frozen || a.post >= 0) continue;
      const dt = minutes / 144;
      a.hunger = clamp(a.hunger + dt * 0.59 * s.o.difficulty, 0, 100);
      a.energy = clamp(
        a.energy + dt * (a.task === "Sleep" && a.target === a.p ? 9 : -0.41),
        0,
        100,
      );
      if (s.control.id === a.id) survival(s, a, dt);
    }
  }
  if (minutes && s.control.id) s.reap();
  for (let i = 0; i < ticks; i++) s.step(1, true, !offline);
}
export function catchUp(s: Sim, stamp: number, now: number) {
  if (!s.clock.real || s.clock.paused) return 0;
  const elapsed = clamp(now - stamp, 0, 7 * 86400000);
  advanceReal(s, elapsed, true);
  return elapsed;
}

// A one-time forward alignment. Device clock changes do not affect active play.
export function localAlignment(s: Sim, localMillis: number) {
  const current = (s.tick % 10) * TICK_MS + s.clock.offset;
  const delta = (localMillis - current + 86400000) % 86400000;
  return delta > 86399000 ? 0 : delta;
}
