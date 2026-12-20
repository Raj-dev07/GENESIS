import { allArchived } from "./archive";
import { modes } from "./industry";
import type { Sim } from "./sim";
import { resources } from "./sim";

// A read-only, bounded command set keeps the console independent of JS evaluation.
export function diagnose(s: Sim, command: string) {
  const [op, id] = command.trim().toLowerCase().split(/\s+/);
  const lines = ["Tick " + s.tick + " · " + s.branch];
  switch (op) {
    case "check": {
      const issues: string[] = [];
      const ids = new Set<number>();
      const all = new Map(
        [...allArchived(s), ...s.citizens].map((a) => [a.id, a]),
      );
      for (const a of s.citizens) {
        if (a.health <= 0)
          issues.push("Dead citizen in active simulation #" + a.id);
        if (ids.has(a.id) || !s.index.has(a.id))
          issues.push("Invalid index #" + a.id);
        if (a.partner && s.index.get(a.partner)?.partner !== a.id)
          issues.push("Invalid partnership #" + a.id);
        if (a.parents.some((id) => !all.get(id)?.children.includes(a.id)))
          issues.push("Invalid ancestry #" + a.id);
        if (
          ![
            a.p,
            a.health,
            a.age,
            a.money,
            a.account.bank,
            a.food,
            a.goods,
          ].every((v) => Number.isFinite(v) && v >= 0)
        )
          issues.push("Invalid balance or needs #" + a.id);
        ids.add(a.id);
      }
      const local = s.towns.map((t) => t.extra);
      for (const a of s.citizens) if (a.post < 0) local[a.town]++;
      if (ids.size !== s.index.size || s.deaths < s.disasterDeaths)
        issues.push("Invalid population counters");
      for (const [id, town] of s.towns.entries()) {
        const g = town.city.bands;
        if (
          town.pop !== local[id] ||
          town.extra !== g.children + g.workers + g.elders ||
          town.extra !==
            (s.districts[id] ?? []).reduce((n, v) => n + v.count, 0)
        )
          issues.push("Invalid census in " + town.name);
        if (
          ![...town.stock, ...town.prices, town.budget].every(
            (v) => Number.isFinite(v) && v >= 0,
          )
        )
          issues.push("Invalid inventory or price in " + town.name);
      }
      lines.push(
        ids.size + " individuals · " + s.towns.length + " markets checked",
        issues.length + " issues",
        ...issues.slice(0, 20),
      );
      break;
    }
    case "paths":
      lines.push(
        s.nav.expanded + " path cells expanded since load",
        s.nav.fields.size + " reverse fields",
        s.nav.corridors.size + " freight searches cached",
      );
      break;
    case "freight":
      lines.push(s.trips.length + " shipments");
      for (const t of s.trips)
        lines.push(
          s.towns[t.from].name +
            " → " +
            s.towns[t.to].name +
            " · " +
            modes[t.mode] +
            " · " +
            t.qty.toFixed(2) +
            " " +
            resources[t.item] +
            " · $" +
            t.escrow.toFixed(2) +
            " held",
        );
      break;
    case "person": {
      const a = s.index.get(Number(id));
      lines.push(
        a
          ? a.name +
              " · " +
              a.task +
              " → " +
              a.target +
              "\n" +
              a.reason +
              "\n" +
              JSON.stringify(a.mind.scores, null, 2)
          : "No active citizen with that ID",
      );
      break;
    }
    case "events":
      lines.push(...s.events.slice(-10));
      break;
    default:
      lines.push("Try check, paths, freight, person 1 or events");
  }
  return lines.join("\n");
}

// Read completed queries only. Rendering never waits for the GPU.
export class GpuTimer {
  private ext;
  private query?: WebGLQuery;
  private next = 0;
  ms?: number;
  constructor(private gl: WebGL2RenderingContext) {
    this.ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  }
  draw(time: number, enabled: boolean, render: () => void) {
    const { gl, ext, query } = this;
    if (!ext || (!enabled && !query)) {
      render();
      return;
    }
    if (query && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
      this.ms = gl.getParameter(ext.GPU_DISJOINT_EXT)
        ? undefined
        : gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(query);
      this.query = undefined;
    }
    if (!enabled || time < this.next || this.query) {
      render();
      return;
    }
    this.next = time + 1000;
    const q = gl.createQuery();
    if (!q) {
      render();
      return;
    }
    this.query = q;
    gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
    try {
      render();
    } finally {
      gl.endQuery(ext.TIME_ELAPSED_EXT);
    }
  }
}
