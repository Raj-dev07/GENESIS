import { cell } from "./climate";
import { list, summary, checkpoint, rewind } from "./timeline";
import { perform } from "./citizen";
import { Sim, dist, date } from "./sim";
import { save, load, storage } from "./save";
import { intervene, overlay, rules, nearest } from "./powers";
import { clamp, type Options } from "./world";
import type { Scene } from "./render";
const buffers: ArrayBuffer[] = [];
let lastBytes = 0,
  checkpointAt = 0,
  saving = false;
let sim: Sim,
  rate = 1,
  layer = "Natural",
  chosen = 0,
  point = -1,
  measure = performance.now(),
  steps = 0,
  tps = 0,
  ms = 0,
  heat: Uint8Array | undefined,
  lastHeat = 0,
  last = 0,
  lag = 0,
  lastFrame = 0,
  hidden = false,
  bench = false,
  previous: Sim | undefined;
const tell = (message: string) => postMessage({ message });
function refresh(full = false) {
  const s = sim,
    n = s.o.size,
    t = s.tick,
    now = performance.now();
  if (now - measure >= 1000) {
    tps = (steps * 1000) / (now - measure);
    steps = 0;
    measure = now;
  }
  const slots = 8 * (s.citizens.length + s.animals.length);
  const buf = buffers.pop();
  const stream = new Float32Array(
    buf && buf.byteLength >= 4 * slots
      ? buf
      : new ArrayBuffer(4 * Math.max(slots, 16384)),
  );
  let used = 0;
  function addActor(
    p: number,
    id: number,
    look: number,
    walk: number,
    height: number,
    hair: number,
    eye: number,
  ) {
    stream[used++] = (p % n) + 0.5;
    stream[used++] = Math.floor(p / n) + 0.92;
    stream[used++] = id;
    stream[used++] = look;
    stream[used++] = walk;
    stream[used++] = height;
    stream[used++] = hair;
    stream[used++] = eye;
  }
  const scene: Scene = {
    time: t,
    light: Math.cos((t * 0.2 * Math.PI) / s.o.day),
    season: Math.floor(t / 300) % 4,
    weather: s.weather,
    // One packed pair per low-resolution climate cell.
    sky: Uint8Array.from(
      s.air,
      (c) =>
        Math.round(Math.min(15, c.snow * 0.15)) * 16 +
        Math.round(
          Math.min(15, c.smog * 0.13 + Math.max(0, c.humidity - 75) * 0.22),
        ),
    ),
    rides: [],
    actors: stream,
    builds: [],
    fires: s.fires,
    speech: [],
  };
  let happy = 0,
    literate = 0,
    employed = 0,
    adults = 0;
  for (let a of s.citizens) {
    if (a.account.moving && a.post < 0) scene.rides.push(a.p, a.account.moving);
    if (a.post < 0)
      addActor(
        a.p,
        a.id,
        a.look,
        a.walk,
        (a.age < 16 ? 0.68 : 1) * (0.84 + 0.32 * a.mind.genes[0]),
        a.mind.genes[1],
        a.mind.genes[2],
      );
    if (a.mind.words && t - a.mind.spoken < 25 && scene.speech!.length < 8)
      scene.speech!.push([a.p, a.mind.words]);
    happy += a.happy;
    literate += +(a.education > 0.5);
    if (a.age >= 16 && a.age < 65) {
      adults++;
      employed += +(a.job !== 7);
    }
  }
  for (const trip of s.trips)
    if (trip.mode) scene.rides.push(trip.path[trip.step], trip.mode);
  s.animals.forEach((a, i) => addActor(a.p, -i - 2, a.k, 1, 1, 0, 0));
  scene.actors = stream.subarray(0, used);
  for (let b of s.houses)
    scene.builds.push(
      b.p,
      b.type,
      s.towns[b.town].era,
      clamp((t - b.start + 1) / 12, 0.15, 1),
    );
  const updates: number[] = [];
  if (!full && s.dirty.size < 5000)
    for (let k of s.dirty)
      updates.push(
        k,
        s.land.tiles[k],
        s.land.ore[k],
        s.land.soil[k],
        s.land.height[k],
        s.land.routes[k],
      );
  else full = true;
  s.dirty.clear();
  if (layer !== "Natural" && (full || !heat || now - lastHeat > 800)) {
    heat = overlay(s, layer);
    lastHeat = now;
    scene.heat = heat;
  }
  const person = chosen
    ? (s.index.get(chosen) ?? s.archive.find((a) => a.id === chosen))
    : undefined;
  const here = person?.p ?? point,
    town = person ? s.towns[person.town] : nearest(s, here);
  const selected =
    here >= 0
      ? {
          local: cell(s, here),
          person,
          here,
          building: s.houses.find((b) => b.p === here),
          town,
          soil: s.land.soil[here],
          traffic: s.traffic[here],
          ore: s.land.ore[here],
          tile: s.land.tiles[here],
          alive: s.index.has(chosen),
        }
      : undefined;
  const count = s.citizens.length;
  postMessage(
    {
      scene,
      lastBytes,
      animals: s.animals.length,
      species: new Set(s.animals.map((v) => v.species ?? v.k)).size,
      generation: s.animals.reduce((v, k) => Math.max(v, k.generation ?? 0), 0),
      expanded: s.nav.expanded,
      full: full ? s.land : null,
      updates,
      selected,
      controlled: s.index.has(s.control.id) ? s.control.id : 0,
      layer,
      rate,
      o: s.o,
      total: s.total(),
      count,
      births: s.births,
      deaths: s.deaths,
      life: s.life / (s.deaths || 1),
      happy: happy / (count || 1),
      literacy: literate / (count || 1),
      employment: employed / (adults || 1),

      history: s.population,
      marks: s.bookmarks,
      towns: s.towns,
      tps,
      ms,
      bench,
      climate: s.o.climate + s.warming,
    },
    { transfer: [stream.buffer] },
  );
  lastFrame = now;
}
function reset(s: Sim) {
  lastBytes = 0;
  sim = s;
  checkpointAt = s.tick;
  rate = bench ? 10 : 1;
  layer = "Natural";
  chosen = 0;
  point = -1;
  heat = undefined;
  lag = tps = steps = 0;
  measure = last = performance.now();
  refresh(true);
}
async function write(slot: string) {
  const raw = save(sim);
  lastBytes = new Blob([raw]).size;
  if (slot === "export") postMessage({ file: raw });
  else {
    await storage(slot, raw);
    if (slot !== "auto" && slot !== "snapshot") tell("World saved · " + slot);
  }
}
async function read(slot: string, source: string, offline: boolean) {
  let raw = source || (await storage(slot));
  if (!raw) throw Error("This save slot is empty");
  let s: Sim;
  try {
    s = load(raw);
  } catch (e) {
    const backup = !source && (await storage(slot + "-backup"));
    if (!backup) throw e;
    raw = backup;
    s = load(raw);
    tell("Recovered previous backup");
  }
  if (offline) {
    const elapsed = clamp(
      Math.floor((Date.now() - JSON.parse(raw).stamp) / 100),
      0,
      12000,
    );
    if (elapsed >= 10) {
      const old = s.total(),
        b = s.births,
        d = s.deaths,
        events = s.eventCount;
      for (let i = 0; i < elapsed; i += 30) s.step(Math.min(30, elapsed - i));
      tell(
        "Catch-up · " +
          Math.floor(elapsed / 10) +
          " days · " +
          old +
          " → " +
          s.total() +
          " citizens · " +
          (s.births - b) +
          " births · " +
          (s.deaths - d) +
          " deaths · " +
          (s.eventCount - events) +
          " events",
      );
    }
  }
  bench = false;
  previous = undefined;
  reset(s);
  postMessage({ loaded: true });
}
onmessage = async ({ data: m }) => {
  try {
    if (m.type === "new") {
      bench = false;
      previous = undefined;
      reset(new Sim(m.o as Options));
      return;
    }
    if (m.type === "read") return await read(m.slot, m.source, m.offline);
    if (m.type === "bench") {
      previous = sim;
      bench = true;
      reset(new Sim(m.o));
      return;
    }
    if (m.type === "end") {
      bench = false;
      if (previous) reset(previous);
      else hidden = true;
      previous = undefined;
      return;
    }
    if (!sim) return;
    const s = sim;
    switch (m.type) {
      case "hide":
        hidden = m.value;
        last = performance.now();
        return;
      case "recycle":
        if (buffers.length < 2) buffers.push(m.buf);
        return;
      case "focus":
        s.focus = m.p;
        return;
      case "speed":
        rate = m.value;
        lag = steps = 0;
        measure = performance.now();
        tps = 0;
        break;
      case "layer":
        layer = m.value;
        heat = undefined;
        break;
      case "write":
        if (!bench) {
          await write(m.slot);
          if (m.slot === "snapshot") tell("Snapshot saved");
        }
        return;
      case "snapshot":
        await write("snapshot");
        return;
      case "rules":
        if (m.o.sea !== undefined && m.o.sea !== s.o.sea)
          await write("snapshot");
        rules(s, m.o);
        break;
      case "possess":
        s.control = { id: m.id, dx: 0, dy: 0, drive: false };
        if (m.id) chosen = m.id;
        break;
      case "move":
        s.control.dx = m.dx;
        s.control.dy = m.dy;
        return;
      case "act": {
        const a = s.index.get(s.control.id);
        if (a && !a.frozen && rate) tell(perform(s, a, m.cmd));
        else tell("Resume time to act");
        break;
      }
      case "power":
        intervene(s, m.name, m.p, m.r, m.value, m.duration);
        break;
      case "modify": {
        const a = s.index.get(chosen);
        if (a) {
          a.frozen = m.frozen;
          a.intellect = m.intellect;
          a.strength = m.strength;
          a.creativity = m.creativity;
          a.traits = m.traits;
        }
        break;
      }
      case "select":
        point = m.p;
        chosen =
          m.id ?? s.citizens.find((a) => dist(a.p, m.p, s.o.size) < 1)?.id ?? 0;
        break;
      case "mark":
        s.bookmarks.push({
          id: chosen,
          p: point,
          name:
            s.index.get(chosen)?.name ??
            s.archive.find((a) => a.id === chosen)?.name ??
            "Location " + point,
        });
        tell("Bookmarked");
        break;
      case "solar":
        postMessage({ planets: s.planets });
        return;
      case "news":
        postMessage({ news: s.news });
        return;
      case "archive":
        postMessage({
          people: [...s.citizens, ...s.archive].map((a) => [
            a.id,
            a.name,
            a.parents,
            a.history.some((e) => e.includes("leader")) ? "Leader" : a.goal,
          ]),
        });
        return;
      case "keep":
        s.retention = m.keep;
        return;
      case "rewind":
        reset(await rewind(m.id));
        postMessage({ loaded: true });
        return;
      case "checkpoint":
        if (saving) return tell("Still compressing. Try again shortly.");
        saving = true;
        try {
          await checkpoint(s);
          checkpointAt = s.tick;
        } finally {
          saving = false;
        }
      case "timeline":
        postMessage({
          now: summary(s),
          keep: s.retention,
          entries: (await list()).map(({ blob, ...rest }) => rest),
        });
        return;
      case "history":
        postMessage({
          book: s.events,
          people: [...s.archive, ...s.citizens].map((a) => [a.id, a.name, a.p]),
        });
        return;
    }
    refresh();
  } catch (e) {
    tell((e as Error).message);
  }
};
setInterval(() => {
  if (!sim || hidden) return;
  let now = performance.now();
  lag = Math.min(lag + ((now - last) * rate) / 100, Math.max(1, rate * 5));
  last = now;
  const start = now;
  while (lag >= 1 && performance.now() - start < 15) {
    const d = Math.min(
      Math.floor(lag),
      rate >= 1000 ? 30 : rate >= 100 ? 5 : 1,
    );
    sim.step(d);
    lag -= d;
    steps += d;
  }
  if (!bench && !saving && sim.tick - checkpointAt >= 1200) {
    checkpointAt = sim.tick;
    saving = true;
    checkpoint(sim)
      .catch(() => tell("Checkpoint storage unavailable"))
      .finally(() => (saving = false));
  }
  const cost = performance.now() - start;
  if (cost > 0.01) ms = cost;
  if (now - lastFrame >= (rate > 0 ? 75 : 700)) refresh();
}, 16);
