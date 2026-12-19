import {advanceReal} from "./clock";
import type { Sim, Citizen } from "./sim";
import type { Options } from "./world";
import { rules, intervene } from "./powers";
import { perform } from "./citizen";

// Record actual step widths and camera focus. Both change subsequent AI updates.
export type Command =
  | number
 |{type:"real";ms:number}|{type:"tempo";rate:number}
  | { type: "focus"; p: number }
  | { type: "rules"; o: Partial<Options> }
  | { type: "possess"; id: number }
  | { type: "move"; dx: number; dy: number }
  | { type: "act"; cmd: string }
  | {
      type: "power";
      name: string;
      p: number;
      r: number;
      value?: number;
      duration?: number;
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
case "real":advanceReal(s,m.ms);break;
case "tempo":s.clock.paused=m.rate===0;if(m.rate)s.clock.real=m.rate===-1;break;
case "focus":
      s.focus = m.p;
      break;
    case "rules":
      rules(s, m.o);
      break;
    case "possess":
      s.control = { id: m.id, dx: 0, dy: 0, drive: false };
      break;
    case "move":
      s.control.dx = m.dx;
      s.control.dy = m.dy;
      break;
    case "act": {
      const a = s.index.get(s.control.id);
      if (a && !a.frozen) return perform(s, a, m.cmd);
      break;
    }
    case "power":
      intervene(s, m.name, m.p, m.r, m.value, m.duration);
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
