import { commandSurface } from "./surface";
import { createLife, identity, type Profile } from "./human";
import { advanceReal } from "./clock";
import type { Sim, Citizen } from "./sim";
import type { Options } from "./world";
import { rules, intervene } from "./powers";
import { move, perform } from "./citizen";

// Record actual step widths and camera focus. Both change subsequent AI updates.
export type Command =
  | number
  | { type: "stride" }
  | { type: "accelerate"; width: number }
  | { type: "createLife"; config: Profile }
  | { type: "note"; text: string }
  | { type: "away"; ms: number }
  | { type: "real"; ms: number }
  | { type: "tempo"; rate: number }
  | { type: "focus"; p: number }
  | { type: "rules"; o: Partial<Options> }
  | { type: "possess"; id: number }
  | { type: "move"; dx: number; dy: number }
  | { type: "surface"; id: number; action: string }
  | { type: "act"; cmd: string }
  | {
      type: "power";
      name: string;
      p: number;
      r: number;
      value?: number;
      duration?: number;
      shape?: number;
    }
  | ({ type: "modify" } & Pick<
      Citizen,
      "id" | "frozen" | "intellect" | "strength" | "creativity" | "traits"
    >)
  | { type: "mark"; id: number; p: number; name: string }
  | { type: "keep"; keep: number };

export type Journal = {
  base: string;
  control: Sim["control"];
  commands: Command[];
};
export function applyCommand(s: Sim, m: Command) {
  if (typeof m === "number") {
    s.step(m);
    return;
  }
  switch (m.type) {
    case "stride": {
      const a = s.index.get(s.control.id);
      if (a && !a.frozen && a.post < 0) move(s, a);
      break;
    }
    case "accelerate":
      s.step(m.width, false, false, true);
      break;
    case "away":
      advanceReal(s, m.ms, true);
      break;
    case "real":
      advanceReal(s, m.ms);
      break;
    case "tempo":
      s.clock.paused = m.rate === 0;
      if (m.rate) s.clock.real = m.rate === -1;
      break;
    case "focus":
      s.focus = m.p;
      break;
    case "rules":
      rules(s, m.o);
      break;
    case "createLife":
      return createLife(s, m.config);
    case "note":
      if (s.lives[s.control.id]?.phone)
        s.lives[s.control.id].note = m.text.slice(0, 500);
      break;
    case "possess":
      if (s.lives[s.control.id]) s.lives[s.control.id].inside = -1;
      delete s.journeys[m.id];
      if (m.id) s.lives[m.id] ??= identity();
      s.control = { id: m.id, dx: 0, dy: 0, drive: false };
      break;
    case "move":
      if (m.dx || m.dy) delete s.control.destination;
      s.control.dx = m.dx;
      s.control.dy = m.dy;
      break;
    case "surface":
      return commandSurface(s, m.id, m.action);
    case "act": {
      const a = s.index.get(s.control.id);
      if (a && !a.frozen) return perform(s, a, m.cmd);
      break;
    }
    case "power":
      intervene(s, m.name, m.p, m.r, m.value, m.duration, m.shape);
      break;
    case "modify": {
      const a = s.index.get(m.id);
      if (a) {
        a.frozen = m.frozen;
        a.intellect = m.intellect;
        a.strength = m.strength;
        a.creativity = m.creativity;
        a.traits = [...m.traits];
      }
      break;
    }
    case "mark":
      s.bookmarks.push({ id: m.id, name: m.name, p: m.p });
      return "Bookmarked";
    case "keep":
      s.retention = m.keep;
      break;
  }
}
