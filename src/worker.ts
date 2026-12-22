import { surface } from "./surface";
import { directory as publicSites } from "./venues";
import { moneySupply } from "./ledger";
import { serviceAt } from "./services";
import { regional, skyAt } from "./planet";
import { register, archiveCount, archived } from "./archive";
import { compute, hosts, hierarchy, supported } from "./universe";
import { reserve } from "./market";
import { seconds, catchUp, localAlignment } from "./clock";
import { diagnose } from "./diagnostics";
import { cell } from "./climate";
import { list, summary, checkpoint, rewind } from "./timeline";
import { applyCommand, type Journal, type Command } from "./replay";
import { startReplay } from "./timeline";
import { Sim, dist, date } from "./sim";
import { save, load } from "./save";
import { capture, readSlot, writeSlot } from "./slots";
import { overlay, nearest } from "./powers";
import { clamp, type Options } from "./world";
import type { Scene } from "./render";
// New world requests supersede pending storage and decompression reads.
let directory: ReturnType<typeof register> | undefined;
let epoch = 0,
  worldRevision = 0,
  writes = Promise.resolve();
const ancestors: Sim[] = [];
function clearPath() {
  for (const w of ancestors) hosts.delete(w);
  ancestors.length = 0;
}
const buffers: ArrayBuffer[] = [];
let hiddenAt = 0;
let lastBytes = 0,
  checkpointAt = 0,
  checkpointSeconds = 0,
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
  heatPopulation = -1,
  lastFires: number[] | undefined,
  sentFireCount = 0,
  last = 0,
  lag = 0,
  lastStride = 0,
  lastFrame = 0,
  lastStatic = -Infinity,
  staticDirty = true,
  hidden = false,
  bench = false,
  previous: Sim | undefined;
let journal: Journal | undefined;
let replay:
  | (Awaited<ReturnType<typeof startReplay>> & {
      live: Sim;
      speed: number;
      layer: string;
    })
  | undefined;
function execute(m: Command) {
  if (journal) {
    if (journal.commands.length >= 4096) journal = undefined;
    else journal.commands.push(m);
  }
  const day = Math.floor(sim.tick / 10);
  const msg = applyCommand(sim, m);
  if (
    typeof m !== "number" &&
    ["act", "mark", "power", "createLife"].includes(m.type)
  )
    staticDirty = true;
  if (typeof m !== "number" && m.type === "possess" && m.id) lastStride = 0;
  for (let i = day; ancestors.length && i < Math.floor(sim.tick / 10); i++) {
    for (const host of ancestors) {
      host.step();
      compute(host, true);
    }
    if (!ancestors.every(supported)) {
      while (ancestors.length) {
        const w = ancestors.pop()!;
        hosts.delete(w);
        sim = w;
      }
      reset(sim);
      postMessage({ loaded: true });
      tell("Computing interrupted · returned to root");
    }
  }
  if (msg) tell(msg);
}
async function record(s: Sim) {
  const id = Date.now() + "-" + crypto.randomUUID(),
    interval = journal;
  journal = { base: id, control: { ...s.control }, commands: [] };
  checkpointAt = s.tick;
  checkpointSeconds = seconds(s);
  saving = true;
  try {
    const pending = checkpoint(s, id, interval, writes);
    writes = pending.catch(() => {});
    await pending;
  } catch (e) {
    if (journal?.base === id) journal = undefined;
    throw e;
  } finally {
    saving = false;
  }
}
function finishReplay(text: string) {
  if (!replay) return;
  sim = replay.live;
  rate = replay.speed;
  layer = replay.layer;
  replay = undefined;
  lag = steps = 0;
  measure = last = performance.now();
  refresh(true);
  postMessage({ replayEnd: true });
  tell(text);
}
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
  const sendStatic = full || staticDirty || now - lastStatic >= 300;
  if (sendStatic) {
    lastStatic = now;
    staticDirty = false;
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
    light: regional(s.o)
      ? skyAt(
          s.o,
          s.focus >= 0 ? s.focus : s.towns[0].p,
          seconds(s),
          s.clock.real,
        ).light
      : s.clock.real
        ? -Math.cos((seconds(s) * Math.PI) / 43200)
        : Math.cos((t * 0.2 * Math.PI) / s.o.day),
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
    profiles: {},
    plots: [],
    spans: s.spans,
    rides: [],
    actors: stream,
    builds: [],
    speech: [],
  };
  let happy = 0,
    literate = 0,
    employed = 0,
    adults = 0;
  for (const key in s.homes) {
    const h = s.homes[key];
    if (h.stage < 5) scene.plots.push(+key, h.stage);
  }
  for (let a of s.citizens) {
    const profile = s.lives[a.id]?.profile;
    if (sendStatic && profile) scene.profiles[a.id] = profile;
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
  if (sendStatic)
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
  // The active list is append-only until spread or restoration replaces it.
  // Send one bit per tile when changed, even in a world-wide fire.
  if (
    full ||
    sentFireCount !== s.fires.length ||
    (sentFireCount && lastFires !== s.fires)
  ) {
    const mask = new Uint8Array(s.fires.length ? (n * n) / 8 : 0);
    for (const p of s.fires) mask[p >> 3] |= 1 << (p & 7);
    scene.fires = mask;
    sentFireCount = s.fires.length;
    lastFires = s.fires;
  }
  const total = s.total();
  if (
    layer !== "Natural" &&
    (full ||
      !heat ||
      now - lastHeat > 800 ||
      (layer === "Population" && heatPopulation !== total))
  ) {
    heatPopulation = total;
    heat = overlay(s, layer);
    lastHeat = now;
    scene.heat = heat;
  }
  const person = chosen
    ? (s.index.get(chosen) ?? archived(s, chosen))
    : undefined;
  const here = person?.p ?? point,
    town = person ? s.towns[person.town] : nearest(s, here);
  const selected =
    here >= 0
      ? {
          crossing: s.spans.find((b) => b.deck.includes(here)),
          local: cell(s, here),
          solar: skyAt(s.o, here, seconds(s), s.clock.real),
          language: person ? s.languages[person.town] : undefined,
          person,
          here,
          building: s.houses.find((b) => b.p === here),
          town,
          soil: s.land.soil[here],
          traffic: s.traffic[here],
          ore: s.land.ore[here],
          reserve: reserve(s, here),
          tile: s.land.tiles[here],
          alive: s.index.has(chosen),
        }
      : undefined;
  const count = s.citizens.length;
  postMessage(
    {
      worldRevision,
      sendStatic,
      seconds: seconds(s),
      real: s.clock.real,
      scene,
      lastBytes,
      animals: s.animals.length,
      lineages: s.lineages,
      species: new Set(s.animals.map((v) => v.species ?? v.k)).size,
      generation: s.animals.reduce((v, k) => Math.max(v, k.generation ?? 0), 0),
      expanded: s.nav.expanded,
      full: full ? s.land : null,
      updates,
      selected,
      player: s.player,
      savedPerson: s.index.get(s.player)?.name,
      listings:
        person && s.lives[person.id]?.phone
          ? s.houses
              .filter(
                (h) =>
                  h.town === person.town &&
                  h.type === 0 &&
                  !s.citizens.some((a) => a.account.property === h.p),
              )
              .slice(0, 8)
              .map((h) => h.p)
          : [],
      contacts:
        person && s.lives[person.id]?.phone
          ? Object.keys(person.mind.opinion)
              .map((id) => s.index.get(+id))
              .filter(Boolean)
              .map((a) => [a!.name, a!.mind.words || a!.mind.plan, a!.id])
          : [],
      venues:
        person && person.id === s.control.id && person.post < 0
          ? publicSites(s, person)
          : undefined,
      resident: s.lives[s.control.id],
      supply:
        person && s.lives[person.id]?.inside >= 0
          ? serviceAt(s, s.towns[person.town], s.lives[person.id].inside)
          : undefined,
      interior: s.homes[s.lives[s.control.id]?.inside],
      plot: s.homes[s.lives[s.control.id]?.plot],
      controlled: s.index.has(s.control.id) ? s.control.id : 0,
      layer,
      rate,
      o: s.o,
      total,
      count,
      currency: moneySupply(s),
      births: s.births,
      deaths: s.deaths,
      disasterDeaths: s.disasterDeaths,
      life: archiveCount(s) ? s.life / archiveCount(s) : null,
      happy: happy / (count || 1),
      literacy: literate / (count || 1),
      employment: employed / (adults || 1),

      history: sendStatic ? s.population : undefined,
      marks: sendStatic ? s.bookmarks : undefined,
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
  directory = undefined;
  epoch++;
  journal = undefined;
  lastBytes = 0;
  hiddenAt = 0;
  sim = s;
  checkpointAt = s.tick;
  checkpointSeconds = seconds(s);
  rate = bench ? 10 : s.clock.paused ? 0 : s.clock.real ? -1 : 1;
  layer = "Natural";
  chosen = 0;
  point = -1;
  heat = undefined;
  lag = tps = steps = 0;
  measure = last = performance.now();
  refresh(true);
}
async function write(slot: string) {
  if (bench) return;
  const root = ancestors[0] ?? sim;
  if (slot === "export") {
    const raw = save(root);
    lastBytes = new Blob([raw]).size;
    postMessage({ file: raw });
  } else {
    const captured = capture(root);
    const pending = writes.then(async () => {
      lastBytes = await writeSlot(slot, captured);
    });
    writes = pending.catch(() => {});
    await pending;
    if (slot !== "auto" && slot !== "snapshot") tell("World saved · " + slot);
  }
}
async function read(slot: string, source: string, offline: boolean) {
  const token = ++epoch;
  await writes;
  if (token !== epoch) return;
  let restored;
  try {
    restored = source
      ? { s: load(source), stamp: JSON.parse(source).stamp }
      : await readSlot(slot);
    if (!restored) throw Error("This save slot is empty");
  } catch (e) {
    if (source || token !== epoch) throw e;
    restored = await readSlot(slot, true);
    if (!restored) throw e;
    if (token === epoch) tell("Recovered previous backup");
  }
  if (token !== epoch) return;
  const { s, stamp } = restored;
  if (offline && s.clock.real) {
    const dt = catchUp(s, stamp, Date.now());
    if (dt) tell("Real time · " + Math.floor(dt / 1000) + " seconds elapsed");
  } else if (offline && !s.clock.paused) {
    const elapsed = clamp(Math.floor((Date.now() - stamp) / 100), 0, 12000);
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
  clearPath();
  reset(s);
  postMessage({ loaded: true });
}
let runYears = 0,
  reportedAt = 0;
function progress(done = false) {
  postMessage({
    worldRevision,
    historyRun: {
      center: sim.towns.reduce((a, b) => (a.pop >= b.pop ? a : b)).p,
      years: runYears,
      year: sim.tick / 1200,
      live: sim.total(),
      births: sim.births,
      deaths: sim.deaths,
      done,
    },
  });
  reportedAt = performance.now();
  if (done) {
    runYears = 0;
    rate = 0;
    sim.clock.paused = true;
    lag = steps = tps = 0;
    checkpointAt = sim.tick;
    checkpointSeconds = seconds(sim);
    last = measure = performance.now();
    refresh(true);
  }
}
onmessage = async ({ data: m }) => {
  try {
    if (runYears) {
      if (m.type === "stopHistory") {
        progress(true);
        return;
      }
      if (!["hide", "write", "recycle", "new"].includes(m.type)) return;
    }
    if (replay && m.type !== "recycle" && m.type !== "hide") {
      if (m.type === "cancelReplay") finishReplay("Returned to the live world");
      return;
    }
    if (["new", "bench", "end"].includes(m.type))
      worldRevision = m.worldRevision ?? worldRevision;
    if (m.type === "new") {
      bench = false;
      previous = undefined;
      clearPath();
      reset(new Sim(m.o as Options));
      runYears =
        m.o.beginning && [100, 1000, 10000].includes(m.years) ? m.years : 0;
      if (runYears) progress();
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
    if (
      ancestors.length &&
      ["timeline", "replay", "rewind", "checkpoint", "fork", "rename"].includes(
        m.type,
      )
    )
      return tell("Return to the root to manage timelines");
    switch (m.type) {
      case "tree":
        postMessage({ tree: hierarchy(s, ancestors) });
        return;
      case "descend":
        if (!s.virtual || !supported(s)) return tell("Laboratory unavailable");
        s.control = { id: 0, dx: 0, dy: 0, drive: false };
        hosts.add(s);
        ancestors.push(s);
        reset(s.virtual.world);
        postMessage({ loaded: true });
        return;
      case "ascend": {
        const parent = ancestors.pop();
        if (!parent) return;
        s.control = { id: 0, dx: 0, dy: 0, drive: false };
        hosts.delete(parent);
        reset(parent);
        postMessage({ loaded: true });
        return;
      }
      case "rename":
      case "fork": {
        const name = String(m.name).trim().slice(0, 44);
        if (!name) return tell("Enter a timeline name");
        if (m.type === "fork") {
          if (saving) return tell("Checkpoint in progress");
          await record(s);
          if (sim !== s) return;
        }
        s.branch = name;
        journal = undefined;
        tell("Active timeline · " + name);
        postMessage({ renamed: true });
        return;
      }

      case "hide":
        if (!hidden && rate === -1)
          execute({ type: "real", ms: performance.now() - last });
        if (m.value && !hidden) hiddenAt = Date.now();
        if (!m.value && hiddenAt) {
          if (m.offline && rate === -1) {
            const ms = clamp(Date.now() - hiddenAt, 0, 604800000);
            execute({ type: "away", ms });
            tell("Caught up " + Math.floor(ms / 1000) + " seconds");
          }
          hiddenAt = 0;
        }
        hidden = m.value;
        last = performance.now();
        return;
      case "recycle":
        if (buffers.length < 2) buffers.push(m.buf);
        return;
      case "focus":
        if (s.focus !== m.p) execute(m);
        return;
      case "sync": {
        const now = performance.now();
        if (rate === -1 && !hidden) execute({ type: "real", ms: now - last });
        const device = new Date();
        const ms = localAlignment(
          s,
          ((device.getHours() * 60 + device.getMinutes()) * 60 +
            device.getSeconds()) *
            1000 +
            device.getMilliseconds(),
        );
        execute({ type: "away", ms });
        rate = -1;
        execute({ type: "tempo", rate });
        lag = steps = tps = 0;
        measure = last = now;
        break;
      }
      case "speed":
        if (rate === -1 && !hidden)
          execute({ type: "real", ms: performance.now() - last });
        last = performance.now();
        rate = m.value;
        execute({ type: "tempo", rate });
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
        await write("snapshot");
        if (s === sim) execute(m);
        break;
      case "resumeLife":
        if (!s.index.has(m.id)) tell("This person is no longer living");
        else postMessage({ created: m.id });
        return;
      case "createLife": {
        const prev = s.player;
        execute(m);
        if (prev !== s.player) {
          chosen = s.player;
          refresh();
          postMessage({ created: chosen });
        }
        return;
      }
      case "note":
        execute(m);
        break;
      case "possess":
        execute(m);
        if (m.id) chosen = m.id;
        break;
      case "move":
        execute(m);
        return;
      case "act":
        if (rate) {
          execute(m);
          refresh();
          postMessage({ acted: true });
          return;
        } else tell("Resume time to act");
        break;
      case "power":
        execute(m);
        break;
      case "modify":
        execute({ ...m, id: chosen });
        break;
      case "select":
        point = m.p;
        chosen =
          m.id ?? s.citizens.find((a) => dist(a.p, m.p, s.o.size) < 1)?.id ?? 0;
        break;
      case "mark":
        execute({
          type: "mark",
          id: chosen,
          p: point,
          name:
            s.index.get(chosen)?.name ??
            archived(s, chosen)?.name ??
            "Location " + point,
        });

        break;
      case "diagnose":
        postMessage({ diagnostic: diagnose(s, m.cmd) });
        return;
      case "surface":
        if (!Number.isInteger(m.id) || !s.planets[m.id] || m.id === 4) return;
        if (m.action) {
          if (!rate) return tell("Resume time to direct the crew");
          execute(m);
        }
        postMessage({ surface: surface(s, m.id) });
        return;
      case "solar":
        postMessage({ planets: s.planets });
        return;
      case "effects":
        postMessage({ effects: s.causes, why: m.why });
        return;
      case "news":
        postMessage({ news: s.news });
        return;
      case "archive":
        directory = register(s);
        postMessage({ directory: true });
        return;
      case "lookup":
        if (directory)
          postMessage({
            searchResult: directory.search(m.query, m.start, m.full),
            request: m.request,
          });
        return;
      case "keep":
        execute(m);
        return;
      case "rewind": {
        const token = ++epoch;
        const restored = await rewind(m.id);
        if (token !== epoch) return;
        reset(restored);
        postMessage({ loaded: true });
        return;
      }
      case "replay": {
        const token = ++epoch;
        const interval = await startReplay(m.id);
        if (token !== epoch || s !== sim || replay) return;
        replay = { ...interval, live: s, speed: rate, layer };
        sim = replay.s;
        chosen = 0;
        point = -1;
        layer = "Natural";
        rate = 0;
        postMessage({ replayStart: true });
        refresh(true);
        return;
      }
      case "checkpoint":
        if (saving) return tell("Still compressing. Try again shortly.");
        await record(s);
      case "timeline": {
        const entries = await list();
        postMessage({
          now: summary(s),
          keep: s.retention,
          entries: entries.map(({ blob, journal, pages, ...rest }) => ({
            ...rest,
            replay:
              !!journal?.commands.length &&
              entries.some((e) => e.id === journal.base),
          })),
        });
        return;
      }
      case "history":
        directory = register(s);
        postMessage({
          book: s.events,
          living: directory.living,
          totalRecords: directory.total,
        });
        return;
    }
    refresh();
  } catch (e) {
    tell((e as Error).message);
  }
};
function autoCheckpoint() {
  if (
    !bench &&
    !ancestors.length &&
    !saving &&
    (rate === -1
      ? seconds(sim) - checkpointSeconds >= 300
      : sim.tick - checkpointAt >= 1200)
  ) {
    record(sim).catch(() => tell("Checkpoint storage unavailable"));
  }
}
setInterval(() => {
  if (!sim || hidden) return;
  let now = performance.now();
  if (replay) {
    try {
      // Pace playback independently of the original wall clock and yield to input.
      for (let i = 0; i < 2 && replay.at < replay.commands.length; i++) {
        const before = sim.eventCount;
        applyCommand(sim, replay.commands[replay.at++]);
        if (sim.eventCount > before)
          postMessage({ replayEvent: sim.news.at(-1) });
      }
      if (now - lastFrame > 75) refresh();
      if (replay.at === replay.commands.length) {
        const verified = JSON.parse(save(sim)).checksum === replay.checksum;
        finishReplay(
          verified
            ? "Replay verified · returned to live world"
            : "Replay diverged · returned to live world",
        );
      }
    } catch {
      finishReplay("Replay interrupted · returned to live world");
    }
    return;
  }
  if (runYears) {
    try {
      const until = runYears * 1200;
      while (sim.tick < until && performance.now() - now < 12) sim.step(30);
      if (sim.tick >= until) progress(true);
      else if (now - reportedAt > 450) progress();
    } catch (e) {
      progress(true);
      tell((e as Error).message);
    }
    return;
  }
  if (rate === -1) {
    const dt = now - last;
    if (dt >= 100) {
      last = now;
      execute({ type: "real", ms: dt });
      autoCheckpoint();
      steps += dt / 1000;
      ms = performance.now() - now;
      refresh();
    }
    return;
  }
  lag = Math.min(lag + ((now - last) * rate) / 100, Math.max(1, rate * 5));
  last = now;
  const start = now;
  if (rate > 1 && sim.control.id && now - lastStride >= 140) {
    execute({ type: "stride" });
    lastStride = now;
  }
  while (lag >= 1 && performance.now() - start < 15) {
    const d = Math.min(
      Math.floor(lag),
      rate >= 1000 ? 30 : rate >= 100 ? 5 : 1,
    );
    execute(rate > 1 && sim.control.id ? { type: "accelerate", width: d } : d);
    lag -= d;
    steps += d;
  }
  autoCheckpoint();
  const cost = performance.now() - start;
  if (cost > 0.01) ms = cost;
  if (now - lastFrame >= (rate > 0 ? 75 : 700)) refresh();
}, 16);
