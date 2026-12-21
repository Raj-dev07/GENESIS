import { expedition } from "./expeditionUI";
import type { Street } from "./street";
import { preference } from "./preferences";
import { modes, creator, lifePanel } from "./lifeUI";
import { timeline, press, encyclopedia, systemMap } from "./press";
import { shape, brush, favorite, library, joystick, vitals } from "./controls";
import { powers } from "./powers";
import { atlasMap, globe, consequences } from "./map";
import "./style.css";
import { View, type Scene } from "./render";
import { fullscreen } from "./camera";
import { defaults, clamp } from "./world";
import { traits } from "./sim";
import { major } from "./powers";
import { menu } from "./menu";
import { animateSky } from "./title";
import { square, button as b } from "./icons";
import {
  el,
  esc,
  prefs,
  presets,
  dialog,
  setup,
  graphics,
  rules,
  saves,
  stats,
  hud,
  info,
  toolbar,
  mapLayers,
  result,
  book,
  inspection,
  select,
  num,
} from "./panels";
import { Sound } from "./audio";
import { hasSlot } from "./slots";

menu();
hud();
const settings = preference("graphics", prefs);
const audio = new Sound(settings),
  world = { ...defaults };
const view = new View(el("#world") as HTMLCanvasElement),
  cam = view.cam;
const worker = new Worker(new URL("./worker.ts", import.meta.url), {
  type: "module",
});
let street: Street | import("./explore").Explore | undefined;
let cameraRequest = 0;
let worldRevision = 0;
const send = (type: string, data: object = {}) => {
  if (type === "move" && street) {
    const { dx, dy } = data as { dx: number; dy: number };
    data = street.direction(dx, dy);
  }
  if (type === "new" || type === "bench" || type === "end") {
    worldRevision++;
    worker.postMessage({ type, ...data, worldRevision });
  } else worker.postMessage({ type, ...data });
};
let ready = false,
  playing = false,
  data: any,
  scene: Scene,
  debug = false,
  group = "",
  power = "",
  radius = 1,
  focusOnce = 0,
  follow = 0,
  lastPanel = 0,
  lastInfo = 0,
  toast = 0,
  prevRate = 1,
  context = 0,
  loaded = false,
  benchmark = false;
let frames: number[] = [],
  lastDraw = 0,
  lastReport = 0,
  lastSky = 0,
  res = 1,
  limit = 60,
  scale = 1;
const sky = el("#sky") as HTMLCanvasElement;
const notices: string[] = [];
function message(s: string) {
  notices.unshift(s);
  if (notices.length > 40) notices.pop();
  const o = el("output");
  o.textContent = s;
  o.hidden = false;
  clearTimeout(toast);
  toast = window.setTimeout(() => (o.hidden = true), 3300);
}
let tour = false,
  slow = 1;
function system() {
  document.body.classList.toggle("left", !!settings.left);
  document.body.style.fontSize = settings.scale * 0.15 + "px";
  const full =
    document.fullscreenElement ||
    document.documentElement.classList.contains("immersive");
  el("#system").innerHTML =
    (playing
      ? square("debug", "Performance", "Activity") +
        square("options", "Settings", "Settings")
      : square(
          "mute",
          settings.mute ? "Enable sound" : "Mute",
          settings.mute ? "VolumeX" : "Volume2",
        )) +
    square(
      "full",
      full ? "Exit fullscreen" : "Fullscreen",
      full ? "Minimize" : "Maximize",
    );
}
system();
document.addEventListener("fullscreenchange", system);
document.addEventListener("webkitfullscreenchange", system);
window.addEventListener("pagehide", (e) => {
  if (!e.persisted) audio.dispose();
});
function close() {
  el("#modal").hidden = true;
}
function dock() {
  toolbar(group, power, radius);
  cam.painting = !!power;
  view.radius = radius;
  view.shape = shape;
}
function unselect() {
  el("aside").hidden = true;
  focusOnce = 0;
  follow = 0;
  view.selected = -1;
  send("select", { p: -1, id: 0 });
}
function enter() {
  lastDraw = performance.now();
  lastReport = 0;
  frames = [];
  playing = true;
  if (!benchmark) loaded = true;
  el("#menu").hidden = true;
  el("#hud").hidden = false;
  close();
  system();
  send("hide", { value: false });
}
function home() {
  release();
  if (benchmark) {
    send("end");
    benchmark = false;
  } else if (loaded) send("write", { slot: "auto" });
  playing = debug = false;
  el("output").hidden = true;
  el("pre").hidden = true;
  el("#menu").hidden = false;
  el("#hud").hidden = true;
  unselect();
  close();
  system();
  send("hide", { value: true });
}
function center(p: number) {
  cam.move((p % cam.n) + 0.5, Math.floor(p / cam.n) + 0.5);
}
function pick(p: number, id?: number) {
  group = power = "";
  dock();
  focusOnce = id ?? 0;
  follow = 0;
  lastPanel = 0;
  send("select", { p, id });
}
function speed(v: number) {
  if (v) prevRate = v;
  send("speed", { value: v });
  lastInfo = 0;
}
let lastUse = -Infinity;
function powerAt(p: number) {
  if (performance.now() - lastUse < brush.cooldown) return;
  lastUse = performance.now();
  if (!power) return;
  if (
    major.includes(power) ||
    power === "River" ||
    power === "Lightning" ||
    power === "Settlement"
  ) {
    if (!snap) send("snapshot");
    snap = true;
    view.shake = power === "Earthquake" ? 12 : 4;
  }
  send("power", {
    name: power,
    p,
    r: radius,
    shape,
    value: brush.intensity,
    duration: brush.duration,
  });
}
let snap = false;
view.canvas.addEventListener("pointerdown", () => (snap = false));
cam.drag = () => (follow = 0);
cam.paint = powerAt;
let pilot = 0;
let replaying = false;
const playback = document.createElement("div");
playback.id = "playback";
playback.hidden = true;
playback.innerHTML =
  "<span>Historical replay</span>" + b("cancelReplay", "Return", "ArrowLeft");
document.body.append(playback);
joystick(send);
function pilotAs(id: number) {
  power = group = "";
  dock();
  close();
  pilot = id;
  follow = focusOnce = 0;
  el("aside").hidden = true;
  document.body.classList.add("possessed");
  el("#pilot").hidden = false;
  send("possess", { id });
  if (!data.rate) speed(data.real ? -1 : 1);
  cam.target = 48;
}
function groundExit() {
  cameraRequest++;
  frames.length = 0;
  street?.close();
  street = undefined;
  send("move", { dx: 0, dy: 0 });
}
function release() {
  if (street) groundExit();
  if (!pilot) return;
  pilot = 0;
  send("possess", { id: 0 });
  el("#pilot").hidden = true;
  document.body.classList.remove("possessed");
  unselect();
}
cam.tap = (p, long) => {
  if (tour || replaying) return;
  if (pilot) {
    if (!data.resident || !data.selected?.person) return;
    if (long || p === data.selected?.person?.p)
      lifePanel(data, p === data.selected?.person?.home ? "Home" : "Pack");
    else send("act", { cmd: "Walk " + p });
    return;
  }
  if (long) {
    context = p;
    dialog(
      "Tile " + p,
      '<div class="grid">' +
        b("inspect", "Inspect", "Focus") +
        b("markTile", "Bookmark", "Bookmark") +
        b("found", "Settle", "MapPin") +
        b("spawn", "Spawn human", "Users") +
        "</div>",
    );
  } else if (power) powerAt(p);
  else pick(p);
};
worker.onerror = (e) => message("Simulation error · " + e.message);
worker.onmessage = ({ data: m }) => {
  if (m.scene && m.worldRevision !== worldRevision) return;
  if (m.historyRun) {
    if (m.worldRevision !== worldRevision) return;
    const state = m.historyRun;
    let box = document.getElementById("historyRun");
    if (state.done) {
      box?.remove();
      if (state.live) center(state.center);
      message(
        "Recorded " +
          Math.floor(state.year) +
          " years · " +
          state.live +
          " survivors",
      );
      return;
    }
    if (!box) {
      box = document.createElement("div");
      box.id = "historyRun";
      box.innerHTML =
        '<section><h2>THE BEGINNING</h2><p role="status"></p><progress></progress><p class="counts"></p>' +
        b("stopHistory", "Enter now", "Play") +
        "</section>";
      document.body.append(box);
    }
    box.querySelector("p")!.textContent =
      "Simulating year " +
      Math.floor(state.year).toLocaleString() +
      " of " +
      state.years.toLocaleString();
    const bar = box.querySelector("progress")!;
    bar.max = state.years;
    bar.value = state.year;
    box.querySelector(".counts")!.textContent =
      state.live +
      " people · " +
      state.births +
      " births · " +
      state.deaths +
      " deaths";
    return;
  }
  if (m.created) {
    pilotAs(m.created);
    return;
  }
  if (m.acted) {
    const tab = document.querySelector<HTMLElement>("#lifeTabs")?.dataset.page;
    if (tab && pilot && !el("#modal").hidden) {
      const pos = el("#modal section").scrollTop;
      const minimized = [
        ...document.querySelectorAll<HTMLDetailsElement>(
          ".os > details:not([open])",
        ),
      ].map((d) => d.id);
      lifePanel(data, tab);
      for (const id of minimized)
        document.getElementById(id)?.removeAttribute("open");
      el("#modal section").scrollTop = pos;
    }
    return;
  }
  if (m.replayStart || m.replayEnd) {
    replaying = !!m.replayStart;
    playback.hidden = !replaying;
    document.body.classList.toggle("cinema", replaying);
    el("#playback span").textContent = "Historical replay";
    close();
    return;
  }
  if (m.replayEvent) {
    el("#playback span").textContent = m.replayEvent.text;
    center(m.replayEvent.p);
    return;
  }
  if (m.renamed) {
    send("timeline");
    return;
  }
  if (m.tree) {
    const active = m.tree.find((w: any) => w.active);
    dialog(
      "Universe hierarchy",
      m.tree
        .map(
          (w: any) =>
            "<h3>" +
            (w.depth ? "› ".repeat(w.depth) : "Root · ") +
            esc(w.name) +
            (w.active ? " · Here" : "") +
            "</h3><p>Day " +
            (1 + Math.floor(w.tick / 10)) +
            " · " +
            w.pop +
            " citizens</p>" +
            (w.host
              ? esc(w.host) +
                " laboratory · " +
                (w.online ? "Running" : "Suspended")
              : ""),
        )
        .join("") +
        "<p>An AI-capable lab needs an educated scholar, goods, funds and electricity. A power failure suspends its world. Entered worlds consume compute each simulated day.</p>" +
        grid([
          ...(active.depth
            ? [["ascend", "Return to parent", "ArrowLeft"]]
            : []),
          ...(active.online ? [["descend", "Enter simulation", "Globe2"]] : []),
        ]),
    );
    return;
  }
  if (m.effects) {
    consequences(m.effects, m.why);
    return;
  }
  if (m.diagnostic) {
    const log = document.querySelector("#diagnostics");
    if (log) log.textContent = m.diagnostic;
    return;
  }
  if (m.message) return message(m.message);
  if (m.file) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([m.file], { type: "application/json" }),
    );
    a.download = "genesis.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    return;
  }
  if (m.loaded) {
    view.previous.clear();
    view.jumpAt = -Infinity;
    release();
    group = power = "";
    dock();
    unselect();
    enter();
    return;
  }
  if (m.surface) {
    const data = m.surface;
    expedition(data, (tile) =>
      send("surface", { id: data.id, action: "walk " + tile }),
    );
    return;
  }
  if (m.planets) {
    systemMap(m.planets, data.towns, data.scene.time);
    return;
  }
  if (m.entries) {
    timeline(m);
    return;
  }
  if (m.news) {
    press(m, data.towns);
    return;
  }
  if (m.searchResult) {
    result(m.request, m.searchResult);
    return;
  }
  if (m.directory) {
    encyclopedia(data.towns, send);
    return;
  }
  if (m.book) {
    book(m, data.marks, send);
    return;
  }
  const now = performance.now();
  if (
    data?.total !== m.total ||
    data?.rate !== m.rate ||
    data?.births !== m.births ||
    data?.deaths !== m.deaths
  )
    lastInfo = 0;
  if (m.full) {
    const reset =
      !data ||
      data.o.seed !== m.o.seed ||
      data.o.size !== m.o.size ||
      data.scene.time > m.scene.time ||
      data.bench !== m.bench;
    view.clear();
    view.land = m.full;
    cam.n = m.o.size;
    if (reset || !playing) {
      view.previous.clear();
      center(m.towns[0].p);
      cam.z = cam.target = innerWidth < 650 ? 23 : 31;
      cam.zoom(1);
    }
  }
  for (let i = 0; i < m.updates.length; i += 6) {
    let p = m.updates[i];
    view.land.tiles[p] = m.updates[i + 1];
    view.land.ore[p] = m.updates[i + 2];
    view.land.soil[p] = m.updates[i + 3];
    view.land.height[p] = m.updates[i + 4];
    view.land.routes[p] = m.updates[i + 5];
    view.dirty(p);
  }
  if (!m.sendStatic && data) {
    m.scene.profiles = scene.profiles;
    m.scene.builds = scene.builds;
    m.history = data.history;
    m.marks = data.marks;
  }
  m.scene.fires ??= scene?.fires;
  if (m.layer !== "Natural" && data?.layer === m.layer && !m.scene.heat)
    m.scene.heat = scene.heat;
  if (m.layer === "Borders")
    m.scene.zones = m.towns.map(
      (_: unknown, i: number) =>
        [0x3182fa, 0xff521a, 0xc92bff, 0xffd600, 0x0aeabd][i % 5],
    );
  if (scene?.actors.buffer) {
    const buf = scene.actors.buffer;
    worker.postMessage({ type: "recycle", buf }, [buf]);
  }
  if (
    pilot &&
    m.controlled === pilot &&
    m.resident?.jumps > data?.resident?.jumps
  ) {
    view.jumpAt = now;
    view.jumpGravity = m.o.gravity;
  }
  scene = m.scene;
  data = m;
  const speech = el("#speech");
  const line =
    playing && !street && settings.bubbles && cam.z >= 20
      ? scene.speech?.find(
          ([p]) =>
            Math.abs((p % cam.n) - cam.x) * cam.z < innerWidth / 2 - 85 &&
            Math.abs(Math.floor(p / cam.n) - cam.y) * cam.z <
              innerHeight / 2 - 120,
        )
      : null;
  speech.hidden = !line;
  if (line) {
    speech.textContent = line[1];
    speech.style.left =
      innerWidth / 2 + ((line[0] % cam.n) + 0.5 - cam.x) * cam.z + "px";
    speech.style.top =
      innerHeight / 2 +
      (Math.floor(line[0] / cam.n) - cam.y) * cam.z -
      5 +
      "px";
  }
  if (now - lastInfo > 300 || lastInfo === 0) {
    info(data);
    lastInfo = now;
  }
  const a = m.selected?.person;
  view.selected = a?.id ?? -1;
  if (pilot && m.controlled === pilot) {
    if (a) {
      center(a.p);
      vitals(a, m.seconds, m.resident?.thirst ?? 0);
    }
    return;
  }
  if (pilot && a?.id === pilot && !m.selected?.alive) {
    release();
    dialog(
      "A life remembered",
      "<p>" +
        esc(a.name) +
        " · " +
        Math.floor(a.age) +
        " years</p>" +
        a.children
          .map((id: number) => b("be:" + id, "Continue as descendant #" + id))
          .join("") +
        b("human", "New character") +
        b("modes", "Other modes"),
    );
    return;
  }
  if (a && ((follow === a.id && m.selected.alive) || focusOnce === a.id)) {
    const bottomSheet =
      innerWidth <= 760 && !(innerHeight <= 520 && innerWidth > innerHeight);
    // Center the subject in the part of the world left visible by the inspector.
    const x = bottomSheet ? 0 : Math.min(185, innerWidth * 0.22);
    const y = bottomSheet ? innerHeight * 0.18 : 0;
    cam.move(
      (a.p % cam.n) + 0.5 + x / cam.z,
      Math.floor(a.p / cam.n) + 0.5 + y / cam.z,
    );
    focusOnce = 0;
  }
  const panel = el("aside");
  if (!m.selected) panel.hidden = true;
  if (
    m.selected &&
    playing &&
    (now - lastPanel > 900 || lastPanel === 0) &&
    !panel.matches(":active")
  ) {
    panel.hidden = false;
    const html = inspection(m.selected, follow),
      end = html.indexOf("</header>") + 9;
    if (!lastPanel || !panel.firstElementChild) {
      panel.innerHTML =
        html.slice(0, end) +
        '<div class="scroll">' +
        html.slice(end) +
        "</div>";
    } else {
      const content = panel.lastElementChild!;
      const scroll = content.scrollTop;
      // Retain matching control nodes during live updates and touch gestures.
      const fragment = document.createElement("template");
      fragment.innerHTML = html.slice(end);
      const fresh = fragment.content.children;
      while (content.children.length > fresh.length)
        content.lastElementChild!.remove();
      for (let i = 0; i < fresh.length; i++) {
        const old = content.children[i],
          next = fresh[i];
        if (!old) content.appendChild(next.cloneNode(true));
        else if (!old.isEqualNode(next)) {
          if (
            old.classList.contains("utility") &&
            next.classList.contains("utility")
          ) {
            old.className = next.className;
            (old as HTMLElement).style.cssText = (
              next as HTMLElement
            ).style.cssText;
            old.innerHTML = next.innerHTML;
          } else old.replaceWith(next.cloneNode(true));
        }
      }
      content.scrollTop = scroll;
    }
    lastPanel = now;
  }
};
function form() {
  const f = el("#form") as HTMLFormElement;
  if (!f.reportValidity()) return;
  return Object.fromEntries(
    [...new FormData(f)].map(([k, v]) => [
      k,
      ["name", "seed"].includes(k)
        ? String(v).trim() || defaults[k as "name" | "seed"]
        : +v,
    ]),
  );
}
function grid(items: string[][]) {
  return (
    '<div class="grid">' +
    items.map(([id, l, k]) => b(id, l, k)).join("") +
    "</div>"
  );
}
function options() {
  if (pilot) {
    modes(data);
    return;
  }
  dialog(
    benchmark ? "Benchmark" : "Game settings",
    grid(
      benchmark
        ? [
            ["home", "End benchmark", "ArrowLeft"],
            ["graphics", "Graphics", "Monitor"],
          ]
        : [
            ["resume", "Resume", "Play"],
            ["tour", "Cinema", "Focus"],
            ["shot", "Screenshot", "Maximize"],
            ["quick", "Quick save", "Save"],
            ["quickLoad", "Quick load", "FolderOpen"],
            ["guide", "How to play", "Compass"],
            ["news", "News", "ScrollText"],
            ["notices", "Notifications", "Activity"],
            ["solar", "Solar system", "Sun"],
            ["console", "Developer", "Activity"],
            ["timeline", "Timelines", "Hourglass"],
            ["save", "Save World", "Save"],
            ["load", "Load World", "FolderOpen"],
            ["rules", "World Settings", "Globe2"],
            ["graphics", "Graphics", "Monitor"],
            ["stats", "Statistics", "ChartNoAxesCombined"],
            ["history", "History", "BookOpen"],
            ["home", "Main menu", "Menu"],
          ],
    ),
  );
}
function read(slot: string, source = "") {
  send("read", { slot, source, offline: settings.offline });
}
function persist() {
  localStorage.setItem("graphics", JSON.stringify(settings));
  system();
  audio.last = -2000;
}
async function action(cmd: string) {
  const [op, v] = cmd.split(":");
  switch (op) {
    case "modes":
      modes(data);
      break;
    case "human":
      creator(data.towns);
      break;
    case "startLife": {
      if (!(el("#form") as HTMLFormElement).reportValidity()) return;
      const cfg = Object.fromEntries(
        [...new FormData(el("#form") as HTMLFormElement)].map(([k, v]) => [
          k,
          k === "name" ? v : Number(v),
        ]),
      );
      send("createLife", { config: cfg });
      break;
    }
    case "be":
      send("resumeLife", { id: Number(v) });
      break;
    case "life":
      if (!data.resident || !data.selected?.person) return;
      lifePanel(data, v);
      break;
    case "camera": {
      if (!pilot) return;
      groundExit();
      if (v !== "top") {
        const request = cameraRequest;
        if (v === "third" || v === "first") {
          try {
            const { Explore } = await import("./explore");
            if (!pilot || request !== cameraRequest) return;
            street = new Explore(v === "third");
          } catch {
            message("3D unavailable · using the lightweight street camera");
          }
        }
        if (!street) {
          const { Street } = await import("./street");
          if (!pilot || request !== cameraRequest) return;
          street = new Street(v === "third" || v === "liteThird");
        }
      }
      close();
      break;
    }
    case "file": {
      const file = data.resident.device?.files[+v];
      (el("#filename") as HTMLInputElement).value = file?.name ?? "";
      (el("#script") as HTMLTextAreaElement).value = file?.text ?? "";
      break;
    }
    case "pane": {
      const panel = document.querySelector<HTMLDetailsElement>(".os > #" + v);
      if (panel) {
        panel.open = true;
        panel.scrollIntoView({ block: "start" });
        panel.querySelector("summary")?.focus({ preventScroll: true });
      }
      break;
    }
    case "shell":
      send("act", {
        cmd: "OS Shell\n" + (el("#shell") as HTMLInputElement).value,
      });
      break;
    case "os":
      (el(".os > #console") as HTMLDetailsElement).open = true;
      send("act", {
        cmd:
          "OS " +
          v +
          "\n" +
          (el("#filename") as HTMLInputElement).value +
          "\n" +
          (el("#script") as HTMLTextAreaElement).value,
      });
      break;
    case "note":
      send("note", { text: (el("#note") as HTMLInputElement).value });
      message("Note saved");
      break;
    case "god":
      release();
      close();
      break;
    case "spectate":
      release();
      await action("tour");
      break;
    case "tree":
    case "descend":
    case "ascend":
      send(op);
      break;
    case "fork":
    case "rename":
      send(op, { name: (el("#branchName") as HTMLInputElement).value });
      break;
    case "globe":
      globe(
        view,
        () => data,
        (p) => {
          close();
          unselect();
          center(p);
          pick(p, 0);
        },
      );
      break;
    case "why":
    case "effects":
      send("effects", { why: +v || 0 });
      break;
    case "universes":
      release();
      dialog(
        "Universe",
        grid([
          ["tree", "Hierarchy", "Globe2"],
          ["effects", "Why did this happen?", "Activity"],
          ["globe", "Planetary view", "Globe2"],
          ["solar", "Planets", "Sun"],
          ["timeline", "Timelines", "Hourglass"],
          ["checkpoint", "Checkpoint", "Save"],
          ["rules", "Reality", "Globe2"],
        ]),
      );
      break;
    case "console":
      dialog(
        "Developer console",
        '<label>Command<input id="command" value="check" autocomplete="off" spellcheck="false"></label>' +
          '<div class="grid">' +
          b("diagnose", "Run", "Play") +
          b("toggleOverlay", "Frame metrics", "Activity") +
          '</div><p>Use check, paths, events, freight or person 1.</p><samp id="diagnostics"></samp>',
      );
      el("#command").onkeydown = (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          void action("diagnose");
        }
      };
      send("diagnose", { cmd: "check" });
      break;
    case "diagnose":
      send("diagnose", { cmd: (el("#command") as HTMLInputElement).value });
      break;
    case "toggleOverlay":
      close();
      await action("debug");
      break;
    case "notices":
      dialog(
        "Notifications",
        "<p>Recent messages this session</p>" +
          notices
            .map((v) => "<article><p>" + esc(v) + "</p></article>")
            .join("") +
          b("news", "World news", "ScrollText"),
      );
      break;
    case "atlas":
      atlasMap(view, data.towns, (p) => {
        close();
        if (pilot) {
          send("act", { cmd: "Walk " + p });
          return;
        }
        unselect();
        center(p);
      });
      break;
    case "quick":
      send("write", { slot: "Quick" });
      close();
      break;
    case "quickLoad":
      read("Quick");
      break;
    case "guide":
      dialog(
        "Field guide",
        "<p>Drag to travel, pinch to zoom and hold a tile to create a settlement. The compass opens the world atlas.</p><p>Tap a citizen to see what they need. Food prices rise as town stores run low. Drought hurts farms and incomes. Try comparing a dry year with a rainy one.</p><p>Tap the date for markets and the clock for time speed. Inspect exits brush mode.</p>",
      );
      break;
    case "shot": {
      close();
      view.app.render();
      (street?.canvas ?? view.canvas).toBlob((blob) => {
        if (!blob) return message("Screenshot unavailable");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "Genesis-" + data.scene.time + ".png";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      });
      break;
    }
    case "tour":
      close();
      unselect();
      tour = true;
      slow = data.rate;
      speed(0.5);
      document.body.classList.add("cinema");
      break;
    case "full":
      await fullscreen(!!settings.lock);
      system();
      break;
    case "mute":
      settings.mute = +!settings.mute;
      persist();
      if (settings.mute) audio.ctx?.suspend();
      break;
    case "close":
    case "resume":
      close();
      break;
    case "create":
      setup(world);
      break;
    case "stopHistory":
      send("stopHistory");
      break;
    case "begin": {
      const values = form();
      if (!values) return;
      const { historyYears, frontierLimit, ...rest } = values;
      const o = { ...world, ...rest };
      o.limit = Math.max(+o.population, +o.limit);
      group = power = "";
      dock();
      data = null;
      if (rest.beginning) o.limit = +frontierLimit;
      send("new", { o, years: Number(historyYears || 0) });
      enter();
      break;
    }
    case "continue":
      if (loaded) enter();
      else if (await hasSlot("auto")) read("auto");
      else {
        send("new", { o: world });
        enter();
        message("Welcome to " + world.name + " · tap to inspect");
      }
      break;
    case "load":
      saves(false);
      break;
    case "read":
      read(v);
      break;
    case "save":
      saves(true);
      break;
    case "write":
    case "export":
    case "snapshot":
      send("write", { slot: v || op });
      close();
      break;
    case "seed":
      await navigator.clipboard.writeText(data.o.seed);
      message("Seed copied");
      break;
    case "rules":
      rules(playing ? data.o : world, playing);
      break;
    case "resetRules":
      rules(
        { ...defaults, limit: playing ? data.o.limit : world.limit },
        playing,
      );
      break;
    case "applyRules": {
      const o = form();
      if (!o) return;
      if (
        playing &&
        o.sea !== data.o.sea &&
        !confirm("Change global sea level? This may flood inhabited land.")
      )
        return;
      if (playing) send("rules", { o });
      else Object.assign(world, o);
      close();
      break;
    }
    case "graphics":
      graphics(settings);
      break;
    case "applyGraphics":
      Object.assign(settings, form());
      scale = 1;
      persist();
      close();
      break;
    case "credits":
      dialog(
        "Credits",
        "<h3>Project Genesis · 4.0</h3><p>Original world simulation, procedural pixel sprites and synthesized soundtrack. Title landscapes created with OpenAI image generation.</p><p>Built with PixiJS, Vite and TypeScript. Lucide icons. Pixelify Sans, Silkscreen and Space Grotesk fonts.</p>",
      );
      break;
    case "benchmark":
      dialog(
        "Benchmark",
        "<p>Seed GENESIS-BENCH · 256² · 10×. Choose a population and watch live measurements. End via Settings. Your current world is preserved.</p>" +
          grid(
            [100, 500, 1000, 1200, 10000, 100000, 1000000].map((n) => [
              "bench:" + n,
              n + " citizens",
            ]),
          ),
      );
      break;
    case "bench":
      benchmark = debug = true;
      frames = [];
      send("bench", {
        o: {
          ...defaults,
          seed: "GENESIS-BENCH",
          size: 256,
          population: +v,
          limit: Math.max(1200, +v),
        },
      });
      enter();
      break;
    case "home":
      home();
      break;
    case "options":
      options();
      break;
    case "pause":
      speed(data.rate ? 0 : data.real ? -1 : prevRate);
      break;
    case "speed":
      dialog(
        "Time control",
        grid(
          [0, -1, 1, 2, 5, 10, 50, 100, 1000].map((n) => [
            "rate:" + n,
            n === -1 ? "Real time" : n ? n + "×" : "Pause",
          ]),
        ) +
          '<label>Custom speed<input id="customRate" type="number" min="0.01" max="1000" step="0.01" value="3"></label>' +
          b("custom", "Apply custom speed") +
          b("sync", "Match local time", "Hourglass") +
          "<p>Real time runs one second per second. Legacy 1× advances a day per second. 100× and 1,000× batch decisions. Actual speed is measured in the toolbar.</p>",
      );
      break;
    case "sync":
      if (
        confirm(
          "Advance to the next local clock time and enter Real time? This can move the world forward by up to one day.",
        )
      ) {
        send("sync");
        close();
      }
      break;
    case "custom": {
      const value = Number((el("#customRate") as HTMLInputElement).value);
      if (value >= 0.01 && value <= 1000) {
        speed(value);
        close();
      } else message("Choose 0.01 to 1000");
      break;
    }
    case "rate":
      speed(+v);
      close();
      break;
    case "zoom":
      cam.zoom(1.35);
      break;
    case "out":
      cam.zoom(0.74);
      break;
    case "surface": {
      const [id, ...rest] = v.split(" ");
      send("surface", { id: +id, action: rest.join(" ") });
      break;
    }
    case "solar":
    case "news":
    case "archive":
    case "timeline":
    case "checkpoint":
      send(op);
      break;
    case "replay":
      group = power = "";
      dock();
      unselect();
      send("replay", { id: v });
      break;
    case "cancelReplay":
      send("cancelReplay");
      break;
    case "rewind":
      send("rewind", { id: v });
      break;
    case "history":
      send("history");
      break;
    case "stats":
      stats(data);
      break;
    case "layers":
      mapLayers(data.layer);
      break;
    case "layer":
      send("layer", { value: v });
      close();
      break;
    case "debug":
      debug = !debug;
      el("pre").hidden = !debug;
      lastReport = 0;
      break;
    case "group":
      unselect();
      group = v === "Inspect" || group === v ? "" : v;
      power = "";
      dock();
      break;
    case "power":
      power = v;
      el("#dock .powers")
        .querySelectorAll("button")
        .forEach((k) => k.classList.toggle("on", k.dataset.do === cmd));
      el(".brush span").textContent = "Radius " + radius + " · " + power;
      cam.painting = true;
      break;
    case "r+":
    case "r-":
      radius = clamp(radius + (op === "r+" ? 1 : -1), 0, 12);
      dock();
      break;
    case "inspect":
      close();
      pick(context);
      break;
    case "markTile":
      pick(context, 0);
      close();
      send("mark");
      break;
    case "spawn":
    case "found":
      if (op === "found") send("snapshot");
      send("power", {
        name: op === "spawn" ? "Human" : "Settlement",
        p: context,
        r: 0,
      });
      close();
      break;
    case "person":
      pick(-1, +v);
      close();
      break;
    case "go":
      release();
      center(+v);
      pick(+v, 0);
      close();
      break;
    case "mark":
      send("mark");
      break;
    case "follow":
      follow = follow ? 0 : data.selected.person.id;
      lastPanel = 0;
      break;
    case "library":
      library();
      break;
    case "fav":
      favorite(v);
      break;
    case "use":
      group = Object.keys(powers).find((k) => (powers as any)[k].includes(v))!;
      power = v;
      unselect();
      dock();
      close();
      message("Tap the map · " + v);
      break;
    case "wheel":
      group = v;
      power = "";
      unselect();
      dock();
      close();
      break;
    case "possess":
      pilotAs(data.selected.person.id);
      break;
    case "act":
      if (v.startsWith("Walk ")) close();
      send("act", {
        cmd: v.startsWith("OS License|") ? v.replaceAll("|", "\n") : v,
      });
      break;
    case "release":
      release();
      break;
    case "modify": {
      const a = data.selected.person;
      dialog(
        "Edit citizen",
        select("Frozen", "frozen", +a.frozen, ["No", "Yes"], [0, 1]) +
          [...traits, "Intelligence", "Strength", "Creativity"]
            .map(
              (t, i) =>
                "<label>" +
                t +
                " <em>" +
                num([...a.traits, a.intellect, a.strength, a.creativity][i]) +
                '</em><input type="range" min="0" max="1" step=".01" name="' +
                i +
                '" value="' +
                [...a.traits, a.intellect, a.strength, a.creativity][i] +
                '"></label>',
            )
            .join(""),
        "applyCitizen",
      );
      break;
    }
    case "applyCitizen": {
      const f = form();
      if (!f) return;
      send("modify", {
        intellect: f[8],
        strength: f[9],
        creativity: f[10],
        traits: traits.map((_, i) => f[i]),
        frozen: !!f.frozen,
      });
      lastPanel = 0;
      close();
      break;
    }
    case "unselect":
      unselect();
      break;
  }
}
function opNeedsWorld(cmd: string) {
  return !["full", "mute", "debug", "close", "home"].includes(cmd);
}
document.addEventListener(
  "pointerdown",
  (e) => {
    if (tour && !(e.target as HTMLElement).closest("#system")) {
      e.stopPropagation();
      tour = false;
      document.body.classList.remove("cinema");
      speed(slow);
    }
  },
  true,
);
document.onclick = (e) => {
  const target = e.target as HTMLElement;
  if (target === el("#modal")) close();
  const cmd = target.closest("button")?.dataset.do;
  if (!cmd) return;
  if (!data && playing && opNeedsWorld(cmd)) return;
  e.preventDefault();
  audio.start();
  action(cmd).catch((e) => message(e.message));
};
document.oninput = (e) => {
  const input = e.target as HTMLInputElement;
  if (input.id === "webQuery")
    for (const item of document.querySelectorAll("#pages article"))
      (item as HTMLElement).hidden = !item.textContent
        ?.toLowerCase()
        .includes(input.value.toLowerCase());
  if (input.type === "range")
    input.closest("label")!.querySelector("em")!.textContent = input.value;
};
document.onsubmit = (e) => e.preventDefault();
document.onchange = async (e) => {
  if ((e.target as HTMLInputElement).name === "keep")
    send("keep", { keep: Number((e.target as HTMLInputElement).value) });
  const f = (e.target as HTMLInputElement).files?.[0];
  if (f && f.size < 50000000) read("", await f.text());
  else if (f) message("File too large");
};
document.addEventListener("keyup", () => {
  if (pilot) send("move", { dx: 0, dy: 0 });
});
document.onkeydown = (e) => {
  if ((e.target as HTMLElement)?.id === "shell" && e.key === "Enter") {
    e.preventDefault();
    if (!e.repeat) void action("shell");
    return;
  }
  if (document.getElementById("historyRun")) return;
  if (replaying) {
    if (e.key === "Escape") send("cancelReplay");
    return;
  }
  if (street && el("#modal").hidden) {
    if (e.key === "Escape") return groundExit();
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      street.rotate(e.key === "ArrowLeft" ? -0.16 : 0.16);
      return;
    }
  }
  if (pilot && el("#modal").hidden && e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) void action("act:Jump");
    return;
  }
  if (pilot && el("#modal").hidden && e.key === "i")
    return void action("life:Pack");
  if (pilot && el("#modal").hidden && ["w", "a", "s", "d"].includes(e.key)) {
    send("move", {
      dx: +(e.key === "d") - +(e.key === "a"),
      dy: +(e.key === "s") - +(e.key === "w"),
    });
    return;
  }
  if (e.key === "Escape") {
    if (tour) {
      tour = false;
      document.body.classList.remove("cinema");
      speed(slow);
      return;
    }
    if (!el("#modal").hidden) close();
    else if (playing) options();
  }
  if (
    e.code === "Space" &&
    playing &&
    el("#modal").hidden &&
    e.target === document.body
  )
    action("pause");
};
document.onvisibilitychange = () => {
  if (!playing) {
    if (document.hidden) audio.ctx?.suspend();
    else audio.ctx?.resume();
    return;
  }
  if (document.hidden) {
    send("write", { slot: "auto" });
    audio.ctx?.suspend();
  } else audio.ctx?.resume();
  send("hide", { value: document.hidden, offline: settings.offline });
};
setInterval(() => {
  if (playing && !benchmark && !document.hidden)
    send("write", { slot: "auto" });
}, 30000);
let renderMS = 0;
function report(t: number) {
  if (!frames.length) return;
  const sorted = frames.slice().sort((a, b) => b - a);
  const avg = frames.reduce((v, f) => v + f, 0) / frames.length,
    fps = 1000 / avg;
  if (settings.auto) {
    if (
      fps < limit * 0.75 ||
      sorted[Math.floor(sorted.length * 0.05)] > 2500 / limit
    )
      scale = Math.max(0.56, scale - 0.1);
    else if (fps > limit * 0.93) scale = Math.min(1, scale + 0.04);
  }
  const mem = (performance as any).memory;
  if (debug) {
    el("pre").hidden = false;
    el("pre").textContent = [
      (benchmark ? "BENCH · " : "") +
        presets[settings.quality] +
        " · " +
        num(fps) +
        " FPS",
      num(1000 / frames.at(-1)!) + " current · " + num(renderMS) + " ms render",
      frames
        .slice(-28)
        .map((v) => "▁▂▃▄▅▆▇█"[Math.min(7, Math.floor(v / 7))])
        .join(""),
      num(avg) +
        " ms · 1% low " +
        num(1000 / sorted[Math.floor(sorted.length * 0.01)]),
      num(data.tps) +
        (data.real ? " sim s/s · " : " ticks/s · ") +
        num(data.ms) +
        " ms worker",
      data.expanded + " path cells · " + scene.rides.length / 2 + " vehicles",
      (data.lastBytes
        ? num(data.lastBytes / 1024) + " KiB last save"
        : "No save measured") +
        " · " +
        num(data.real ? data.tps : data.tps / 10) +
        "×",
      data.count + " individuals · " + (data.total - data.count) + " grouped",
      street
        ? "stats" in street
          ? street.stats()
          : "Lite street view"
        : view.visible +
          " chunks · " +
          view.count +
          " sprites" +
          (view.drawCalls === undefined
            ? ""
            : " · " + view.drawCalls + " draws"),
      (street?.canvas ?? view.canvas).width +
        " × " +
        (street?.canvas ?? view.canvas).height +
        (mem ? " · " + num(mem.usedJSHeapSize / 1048576) + " MB heap" : ""),
      ...(street || view.gpu?.ms === undefined
        ? []
        : [num(view.gpu.ms) + " ms GPU"]),
    ].join("\n");
  }
  lastReport = t;
  send("focus", { p: cam.point(innerWidth / 2, innerHeight / 2) });
}
function loop(t: number) {
  requestAnimationFrame(loop);
  if (!playing) {
    if (t - lastSky > 42) {
      animateSky(sky, t);
      lastSky = t;
      audio.update(t, 7, "Clear", 15, false);
    }
    return;
  }
  if (!ready || !data) return;
  if (tour) {
    const p = data.towns[Math.floor(t / 9000) % data.towns.length].p;
    cam.x += ((p % cam.n) + 3 * Math.sin(t / 3300) - cam.x) * 0.025;
    cam.y += (Math.floor(p / cam.n) + 3 * Math.cos(t / 3300) - cam.y) * 0.025;
    cam.target = 27 + 12 * Math.cos(t / 4600);
  }
  limit = Math.min(
    settings.fps,
    [120, 60, 60, 60, 30][settings.quality],
    settings.battery || street ? 30 : 120,
  );
  const dt = t - lastDraw;
  if (dt < 1000 / limit - 0.75) return;
  lastDraw = t;
  if (dt < 2000) {
    frames.push(dt);
    if (frames.length > 240) frames.shift();
  }
  view.detail = settings.battery ? 0 : Math.round(settings.quality * scale);
  res =
    Math.min(devicePixelRatio, [0.75, 1, 1.25, 1.6, 2][settings.quality]) *
    scale *
    (settings.battery ? 0.75 : 1);
  const startRender = performance.now();
  view.timing = debug;
  if (
    street &&
    (!pilot || !data?.selected?.person || data.resident?.inside >= 0)
  )
    groundExit();
  if (street) street.frame(view, scene, t, data.selected.person.p, pilot);
  else view.frame(scene, t, Math.min(dt, 65), res);
  renderMS = performance.now() - startRender;
  audio.update(
    t,
    view.land.tiles[cam.point(innerWidth / 2, innerHeight / 2)],
    scene.weather,
    cam.z,
    scene.builds.some((v, i) => i % 4 === 3 && v < 1),
  );
  if (t - lastReport > 1000 && frames.length) report(t);
}
requestAnimationFrame(loop);
view
  .init()
  .then(() => (ready = true))
  .catch((e) => message("Renderer · " + e.message));
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js");
