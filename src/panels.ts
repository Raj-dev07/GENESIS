import { payments } from "./ledger";
import { face } from "./clock";
import { discoveries, modes, district } from "./industry";
import { button as b, icon, square } from "./icons";
import { defaults, eras, names } from "./world";
import {
  date,
  jobs,
  places,
  resources,
  traits,
  type Citizen,
  type Town,
} from "./sim";
import { layers, powers } from "./powers";
export const el = (s: string) => document.querySelector(s) as HTMLElement;
export const esc = (s: unknown) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("'", "&#39;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const num = (v: number) => Number(v.toFixed(2)).toLocaleString("en-US");
export const row = (a: string, value: unknown) =>
  '<div class="row"><span>' +
  esc(a) +
  "</span><strong>" +
  esc(value) +
  "</strong></div>";
const input = (s: string, name: string, v: string | number, attrs = "") =>
  `<label>${s}<input name="${name}" value="${esc(v)}" ${attrs}></label>`;
export function select(
  s: string,
  name: string,
  v: number | string,
  labels: (string | number)[],
  values: (string | number)[] = labels,
) {
  return `<label>${s}<select name="${name}">${labels.map((l, i) => '<option value="' + values[i] + '" ' + (values[i] === v ? "selected" : "") + ">" + l + "</option>").join("")}</select></label>`;
}
const idx = (n: number) => Array.from({ length: n }, (_, i) => i);
const range = (
  s: string,
  name: string,
  v: number,
  min: number,
  max: number,
  step = 1,
) =>
  input(
    s + " <em>" + v + "</em>",
    name,
    v,
    `type="range" min="${min}" max="${max}" step="${step}"`,
  );
const toggle = (s: string, name: string, v: boolean) =>
  select(s, name, +v, ["Off", "On"], [0, 1]);
export function dialog(
  name: string,
  html: string,
  action = "",
  label = "Apply",
) {
  el("#modal").hidden = false;
  el("#modal").innerHTML =
    `<section><header><h2>${name}</h2>${square("close", "Close", "X")}</header><form id="form">${html}</form>${action ? "<footer>" + b(action, label, "Check", "primary") + "</footer>" : ""}</section>`;
}
export function setup(o = defaults) {
  dialog(
    "Create World",
    select(
      "Origins",
      "beginning",
      0,
      ["Established settlements", "THE BEGINNING"],
      [0, 1],
    ) +
      '<p id="originNote" hidden>100 foragers · No homes, money or institutions. Food, language and shelter depend on local discoveries.</p>' +
      '<div id="headStart" hidden>' +
      select(
        "Simulate before playing",
        "historyYears",
        0,
        ["Start now", "100 years", "1,000 years", "10,000 years"],
        [0, 100, 1000, 10000],
      ) +
      input(
        "Population cap",
        "frontierLimit",
        o.limit,
        'type="number" min="100" max="1000000"',
      ) +
      "<p>Long runs can take several minutes and considerable memory. A cap of 160 keeps the run smaller. You can stop and enter the world at any time.</p></div>" +
      input("World name", "name", o.name, 'maxlength="30"') +
      input("Seed", "seed", o.seed, 'maxlength="64"') +
      select(
        "Map size",
        "size",
        o.size,
        ["Small · 128²", "Medium · 256²", "Large · 512²", "Massive · 1024²"],
        [128, 256, 512, 1024],
      ) +
      input(
        "Starting population",
        "population",
        o.population,
        'type="number" min="0" max="1000000"',
      ) +
      select(
        "Resources",
        "stock",
        o.stock,
        ["Scarce", "Standard", "Abundant"],
        [0.5, 2, 6],
      ) +
      range("Climate offset", "climate", o.climate, -30, 35) +
      select(
        "Terrain",
        "terrain",
        o.terrain,
        ["Continent", "Islands", "Highlands"],
        [0, 1, 2],
      ) +
      select("Era", "era", o.era, eras, idx(9)) +
      select(
        "Difficulty",
        "difficulty",
        o.difficulty,
        ["Relaxed", "Balanced", "Harsh"],
        [0.65, 1, 1.45],
      ) +
      range("Ageing · 0 disables", "age", o.age, 0, 10, 0.5) +
      "<p>Up to 1,200 people live individual lives. Additional residents are simulated in groups.</p>",
    "begin",
    "Create World",
  );
  const origin = el("[name=beginning]") as HTMLSelectElement;
  const update = () => {
    const wild = origin.value === "1";
    el("#originNote").hidden = !wild;
    el("#headStart").hidden = !wild;
    for (const name of ["frontierLimit", "historyYears"])
      (el("[name=" + name + "]") as HTMLInputElement).disabled = !wild;
    for (const key of ["era", "stock", "population"]) {
      const node = el("[name=" + key + "]") as HTMLInputElement;
      node.disabled = wild;
      node.closest("label")!.hidden = wild;
    }
  };
  origin.onchange = update;
  update();
}
export function rules(o: import("./world").Options = defaults, playing = true) {
  dialog(
    "World Settings",
    range("Gravity", "gravity", o.gravity, 0.5, 3, 0.25) +
      range("Temperature °C offset", "climate", o.climate, -30, 35) +
      (playing ? range("Sea level", "sea", o.sea, -40, 70) : "") +
      range("Regeneration", "regen", o.regen, 0, 5, 0.25) +
      range("Ageing · 0 disables", "age", o.age, 0, 10, 0.5) +
      range("Light cycle at accelerated speeds", "day", o.day, 1, 50) +
      input(
        "Population cap",
        "limit",
        o.limit,
        'type="number" min="1" max="1000000"',
      ) +
      range("Weather frequency", "weather", o.weather, 0, 4, 0.1) +
      "<details><summary>Environment and development</summary><p>Multipliers for the climate grid, ecosystems and town production. One is the original model.</p>" +
      range("Axial tilt °", "tilt", o.tilt ?? 23.4, 0, 75, 0.1) +
      range(
        "Accelerated rotation",
        "rotation",
        o.rotation ?? 1,
        0.25,
        4,
        0.25,
      ) +
      range("Air density", "density", o.density, 0.25, 3, 0.25) +
      range("Seasonal swing", "seasonality", o.seasonality, 0, 3, 0.25) +
      range("Rainfall", "rainfall", o.rainfall, 0, 3, 0.25) +
      range("Wind", "wind", o.wind, 0, 3, 0.25) +
      range("Tree growth", "growth", o.growth, 0, 3, 0.25) +
      range("Animal breeding", "breeding", o.breeding, 0, 3, 0.25) +
      range("Power output", "energy", o.energy, 0, 3, 0.25) +
      range("Academic research", "discovery", o.discovery, 0, 3, 0.25) +
      range("Storms and drought", "storms", o.storms, 0, 3, 0.25) +
      "</details>" +
      b("resetRules", "Reset sliders") +
      (playing
        ? "<p>Applying changes saves a snapshot first.</p>"
        : "<p>Defaults for your next world.</p>"),
    "applyRules",
  );
}
export const presets = ["Potato", "Low", "Medium", "High", "Cinematic"];
export const prefs = {
  quality: 2,
  auto: 1,
  battery: 0,
  fps: 60,
  offline: 0,
  music: 24,
  ambient: 42,
  effects: 55,
  mute: 0,
  left: 0,
  scale: 100,
  lock: 1,
  bubbles: 1,
};
export function graphics(g = prefs) {
  dialog(
    "Graphics & audio",
    select("Quality", "quality", g.quality, presets, idx(5)) +
      toggle("Left-handed HUD", "left", !!g.left) +
      toggle("Landscape lock", "lock", !!g.lock) +
      range("Text scale", "scale", g.scale, 90, 120, 5) +
      toggle("Speech bubbles", "bubbles", !!g.bubbles) +
      toggle("Adaptive resolution", "auto", !!g.auto) +
      toggle("Battery saver", "battery", !!g.battery) +
      select("FPS limit", "fps", g.fps, [30, 45, 60, 90, 120]) +
      toggle("Offline progress", "offline", !!g.offline) +
      toggle("Mute all", "mute", !!g.mute) +
      range("Music", "music", g.music, 0, 100) +
      range("Ambience", "ambient", g.ambient, 0, 100) +
      range("Effects", "effects", g.effects, 0, 100),
    "applyGraphics",
  );
}
export function saves(writing: boolean) {
  dialog(
    writing ? "Save World" : "Load World",
    '<div class="grid">' +
      (writing
        ? ["Slot 1", "Slot 2", "Slot 3"]
        : ["auto", "Slot 1", "Slot 2", "Slot 3", "snapshot"]
      )
        .map((s) =>
          b(
            (writing ? "write:" : "read:") + s,
            s === "auto" ? "Autosave" : s === "snapshot" ? "Snapshot" : s,
            writing ? "Save" : "FolderOpen",
          ),
        )
        .join("") +
      (writing
        ? b("export", "Export file", "Save") +
          b("snapshot", "Snapshot", "Bookmark") +
          b("seed", "Copy seed", "Globe2")
        : '</div><label>Import save<input type="file" accept=".json" id="file"></label><div>') +
      "</div>",
  );
}
export function townPanel(t: Town) {
  return (
    "<h3>" +
    esc(t.name) +
    " · " +
    esc(t.level) +
    "</h3>" +
    row("Population", t.pop) +
    row("Technology", eras[t.era] + " Age") +
    row("Space flight", t.space ? "Achieved" : "Undiscovered") +
    row("Research", num(t.science)) +
    row(
      "Discoveries",
      discoveries.filter((_, i) => t.city.known[i]).join(", "),
    ) +
    (t.city.works
      ? row(
          "Utility condition",
          num(t.city.works.condition) +
            "% · " +
            t.city.works.repairs +
            " repairs",
        ) +
        row("Connected road tiles", t.city.works.access) +
        row(
          "Sites served / overloaded",
          (t.city.works.served ?? 0) + " / " + (t.city.works.overload ?? 0),
        ) +
        row("Water reserve", num(t.city.works.reservoir ?? 0)) +
        row("Waste treated", num(t.city.works.treated ?? 0)) +
        row("Emergency visits", t.city.works.rescues ?? 0) +
        row(
          "Wages paid / tax retained",
          num(t.city.works.paid) + " / " + num(t.city.works.taxes),
        ) +
        row(
          "Food sales / rent",
          num(t.city.works.sold) + " / " + num(t.city.works.leases),
        )
      : "") +
    row("Electric grid", t.city.grid ? "Online" : "Offline") +
    row("Water supply", t.city.water ? "Connected" : "Local") +
    row("Wealth Gini", num(t.city.gini)) +
    (t.city.books
      ? "<details><summary>Ledger · " +
        num(t.city.books.count) +
        " payments</summary>" +
        row("Gross transfers", "$" + num(t.city.books.volume)) +
        "<p>Latest 32 recorded payments · numeric accounts are citizen IDs.</p>" +
        payments(t.city.books)
          .map((e) =>
            row(
              esc(e.purpose) + " · " + esc(e.from) + " → " + esc(e.to),
              "$" + e.amount.toFixed(3),
            ),
          )
          .join("") +
        [1, 2, 3]
          .map((k, i) => {
            const series = t.city.books!.samples.map((v) => v[k]);
            if (series.length < 2) return "";
            const peak = Math.max(...series, 0.01);
            return (
              "<h3>" +
              ["Meal price", "Output", "Local cash and deposits"][i] +
              '</h3><svg width="100%" viewBox="0 0 256 48" role="img" aria-label="Monthly trend"><polyline fill="none" stroke="#7af9ca" stroke-width="2" points="' +
              series
                .map(
                  (v, j) =>
                    (j * 256) / (series.length - 1) +
                    "," +
                    (46 - (v / peak) * 44),
                )
                .join(" ") +
              '"/></svg>' +
              row("First / last", num(series[0]) + " / " + num(series.at(-1)!))
            );
          })
          .join("") +
        "</details>"
      : "") +
    row("Units imported", num(t.city.trade)) +
    (t.city.assembly ? row("Regional assembly", "Member") : "") +
    (t.band?.expedition
      ? row("Settlers on route", t.band.expedition.ids.length)
      : "") +
    row("Government", t.rule) +
    (t.leader ? b("person:" + t.leader, "Leader #" + t.leader, "Users") : "") +
    row("Policy", t.policy) +
    row("Approval", num(t.approval) + "%") +
    row("Relations", t.relations) +
    row("Corruption", num(t.city.corruption * 100) + "%") +
    Object.entries(t.city.partners)
      .map(([k, v]) => row(k, v))
      .join("") +
    row("Income tax", num(t.tax * 100) + "%") +
    row("Budget", num(t.budget)) +
    row("Public contract fund", num(t.city.contracts ?? 0)) +
    row("Food relief fund", num(t.city.relief ?? 0)) +
    row("Inflation / update", num(t.inflation) + "%") +
    row("Output / day", num(t.gdp)) +
    row("Pollution", num(t.pollution)) +
    "<h3>Local stock · unit price</h3>" +
    resources
      .map((v, i) => row(v, num(t.stock[i]) + " · $" + num(t.prices[i])))
      .join("") +
    "<h3>Buildings</h3>" +
    places.map((v, i) => row(v, t.counts[i])).join("") +
    "<h3>National history</h3>" +
    t.city.log.map((x) => "<p>" + esc(x) + "</p>").join("")
  );
}
export function inspection(sel: any, follow: number) {
  const a: Citizen = sel.person;
  const links = (ids: number[]) =>
    ids.map((id) => b("person:" + id, "#" + id)).join(" ") || "—";
  const occupation =
    a && a.age < 16
      ? "Student"
      : a && a.age >= 65
        ? "Retired"
        : a && jobs[a.job];
  return (
    "<header><h2>" +
    esc(
      a ? a.name : sel.building ? places[sel.building.type] : names[sel.tile],
    ) +
    "</h2>" +
    square("unselect", "Close", "X") +
    '</header><div class="tools">' +
    (a && sel.alive
      ? b("follow", follow === a.id ? "Unfollow" : "Follow", "Focus") +
        b("modify", "Edit", "Settings") +
        b("possess", "Possess", "Play")
      : "") +
    square("mark", "Bookmark", "Bookmark") +
    "</div>" +
    (a
      ? "<p>" +
        esc(
          sel.alive
            ? (a.frozen ? "Frozen" : a.task) + " · " + a.reason
            : "Deceased",
        ) +
        "</p>" +
        row("ID · Age", "#" + a.id + " · " + Math.floor(a.age)) +
        row("Life goal", a.goal) +
        row("Current destination", a.target) +
        (a.mind.field
          ? row("Next priority", a.mind.field.plan) +
            row("Hydration", num(a.mind.field.water) + "%") +
            row("Body heat", num(a.mind.field.temperature) + " °C") +
            a.mind.field.seen
              .map((q) =>
                row(
                  (
                    {
                      4: "Water",
                      7: "Forest",
                      6: "Fertile land",
                      20: "Mineral seam",
                    } as Record<number, string>
                  )[q.kind],
                  q.p +
                    " · " +
                    (q.from ? "via #" + q.from : "Seen") +
                    " · " +
                    Math.round(q.confidence * 100) +
                    "%",
                ),
              )
              .join("")
          : "") +
        brainPanel(a) +
        (sel.language?.name
          ? row(
              "Local speech",
              sel.language.name +
                " · " +
                sel.language.greeting +
                " means hello",
            )
          : "") +
        row("Occupation", occupation) +
        row("Job knowledge", num(a.mind.skills[a.job])) +
        row("Stamina", Math.round(100 * a.mind.genes[3]) + "%") +
        row(
          "Values",
          a.traits[1] > a.traits[2] ? "Mutual aid" : "Self-reliance",
        ) +
        row("Property", a.account.property < 0 ? "None" : a.account.property) +
        row("Deposits", num(a.account.bank)) +
        row("Employer", a.account.boss || "Independent") +
        row("Transport", modes[a.account.ride]) +
        row("Health", num(a.health)) +
        row("Hunger", num(a.hunger)) +
        row("Energy", num(a.energy)) +
        row("Happiness", num(a.happy)) +
        row("Wealth", "$" + num(a.money)) +
        row("Home tile", a.home < 0 ? "None" : a.home) +
        row("Food · Goods", a.food + " · " + a.goods) +
        row("Skill", num(a.skill)) +
        row("Education", num(a.education)) +
        row("Business", a.business ? "Market stall" : "None") +
        row("Beliefs", a.belief) +
        row("Reputation", num(a.rep)) +
        "<h3>Personality</h3>" +
        row("Intelligence", num(a.intellect)) +
        row("Strength", num(a.strength)) +
        row("Creativity", num(a.creativity)) +
        traits.map((k, i) => row(k, num(a.traits[i]))).join("") +
        "<h3>Parents</h3>" +
        links(a.parents) +
        "<h3>Partner & children</h3>" +
        links([a.partner, ...a.children].filter(Boolean)) +
        "<h3>Friends</h3>" +
        links(a.friends) +
        "<h3>Memories</h3>" +
        a.history.map((v) => "<p>" + esc(v) + "</p>").join("")
      : row("Tile", sel.here) +
        (sel.crossing
          ? row(
              sel.crossing.kind,
              sel.crossing.open
                ? "Open · " + sel.crossing.durability + "%"
                : sel.crossing.paid
                  ? "Crew #" +
                    sel.crossing.crew +
                    " · " +
                    Math.round(sel.crossing.progress * 100) +
                    "%"
                  : "Awaiting " +
                    sel.crossing.cost +
                    " " +
                    resources[sel.crossing.resource],
            )
          : "") +
        (sel.building ? row("District", district(sel.building.type)) : "") +
        (sel.solar
          ? row(
              "Latitude · Longitude",
              num((sel.solar.lat * 180) / Math.PI) +
                "° · " +
                num((sel.solar.lon * 180) / Math.PI) +
                "°",
            ) +
            row("Solar time", face(Math.floor(sel.solar.hour * 86400))) +
            row("Daylight", num(sel.solar.daylight) + " h") +
            row("Tidal index", num(sel.solar.tide))
          : "") +
        row("Temperature", num(sel.local.temp) + " °C") +
        row("Ocean drift", num(sel.local.current ?? 0)) +
        row("Fault strain", num(100 * (sel.local.strain ?? 0)) + "%") +
        row("Humidity", num(sel.local.humidity) + "%") +
        row("Pressure", num(sel.local.pressure) + " hPa") +
        row("Groundwater", num(sel.local.water)) +
        row("Smog", num(sel.local.smog)) +
        row("Fertility", num(sel.soil / 2.55) + "%") +
        row("Visits", sel.traffic) +
        (sel.ore ? row("Recoverable units", num(sel.reserve)) : "") +
        row(
          "Deposit",
          ["None", "Stone", "Iron", "Coal", "Gold", "Oil"][sel.ore],
        )) +
    townPanel(sel.town)
  );
}
function census(d: any) {
  return (
    row("Population", num(d.total)) +
    row("Individual", num(d.count)) +
    row("Grouped", num(d.total - d.count)) +
    row("Births", num(d.births)) +
    row("Deaths", num(d.deaths)) +
    row("Disaster deaths", num(d.disasterDeaths)) +
    row(
      "Births / year",
      d.scene.time ? num((d.births * 1200) / d.scene.time) : "—",
    ) +
    row(
      "Deaths / year",
      d.scene.time ? num((d.deaths * 1200) / d.scene.time) : "—",
    ) +
    row(
      "Mean lifespan · individuals",
      d.life === null ? "No deaths" : num(d.life),
    )
  );
}
export function stats(d: any) {
  const towns: Town[] = d.towns;
  dialog(
    "World statistics",
    row("Seed", d.o.seed) +
      row(
        "Calendar",
        "Year " +
          (Math.floor(d.scene.time / 1200) + 1) +
          " · Month " +
          (1 + (Math.floor(d.scene.time / 100) % 12)) +
          " · Day " +
          (1 + (Math.floor(d.scene.time / 10) % 10)),
      ) +
      row("Weather", d.scene.weather) +
      row("Animals · lineages", d.animals + " · " + d.species) +
      row("Latest wildlife generation", d.generation) +
      (d.lineages?.length
        ? "<details><summary>Species ancestry</summary>" +
          d.lineages
            .slice()
            .reverse()
            .map((v: any) =>
              b(
                "go:" + Number(v.p),
                esc(v.parent) + " → " + esc(v.name) + " · " + date(v.tick),
              ),
            )
            .join("") +
          "</details>"
        : "") +
      '<div id="census">' +
      census(d) +
      "</div>" +
      row("GDP / day", num(towns.reduce((v, t) => v + t.gdp, 0))) +
      row("Currency incl. reserves", "$" + num(d.currency)) +
      row("Temperature offset", num(d.climate) + "°C") +
      "<h3>Individual citizens</h3>" +
      row("Happiness", num(d.happy)) +
      row("Employment", num(d.employment * 100) + "%") +
      row("Literacy", num(d.literacy * 100) + "%") +
      '<h3>Population · every 10 days</h3><div class="chart">' +
      d.history
        .map(
          (v: number) =>
            '<i title="' +
            v +
            '" style="height:' +
            (100 * v) / Math.max(1, ...d.history) +
            '%"></i>',
        )
        .join("") +
      "</div>" +
      towns
        .map(
          (t, i) =>
            b("go:" + t.p, esc(t.name), "MapPin") +
            '<div data-town="' +
            i +
            '">' +
            townPanel(t) +
            "</div>",
        )
        .join(""),
  );
}
let sequence = 0,
  receive: ((page: any) => void) | undefined;
export function result(request: number, page: any) {
  if (request === sequence) receive?.(page);
}
export function searchPeople(
  input: string,
  container: string,
  send: (type: string, data: any) => void,
  extra?: (q: string) => string,
) {
  const field = el(input) as HTMLInputElement,
    list = el(container),
    button = el("#morePeople") as HTMLButtonElement;
  let cursor = 0;
  const next = () => {
    button.disabled = true;
    send("lookup", {
      query: field.value,
      start: cursor,
      request: ++sequence,
      full: !!extra,
    });
  };
  receive = ({ hits, next }) => {
    if (!field.isConnected) return;
    list.insertAdjacentHTML(
      "beforeend",
      hits
        .map(([id, name, dead, parents, rank]: any) =>
          b(
            "person:" + Number(id),
            esc(name) +
              " #" +
              Number(id) +
              (dead ? " · Deceased" : "") +
              (extra
                ? " · " +
                  esc(rank) +
                  (parents.length
                    ? " · Parents " + esc(parents.join(", "))
                    : "")
                : ""),
          ),
        )
        .join(""),
    );
    cursor = next;
    button.hidden = cursor < 0;
    button.disabled = false;
  };
  field.oninput = () => {
    cursor = 0;
    list.innerHTML = extra?.(field.value.toLowerCase()) ?? "";
    next();
  };
  button.onclick = next;
  list.innerHTML = extra?.("") ?? "";
  next();
}
export function book(
  data: any,
  marks: any[],
  send: (type: string, data: any) => void,
) {
  dialog(
    "World history",
    '<div class="grid">' +
      b("news", "Genesis Times", "ScrollText") +
      b("archive", "Encyclopedia", "BookOpen") +
      b("timeline", "Timelines", "Hourglass") +
      "</div><h3>Bookmarks</h3>" +
      marks
        .map((m) =>
          b(
            m.id ? "person:" + Number(m.id) : "go:" + Number(m.p),
            esc(m.name),
            "Bookmark",
          ),
        )
        .join(" ") +
      "<details><summary>Individual records · " +
      data.living +
      " living · " +
      (data.totalRecords - data.living) +
      " deceased" +
      '</summary><label>Find a person<input id="personFilter" type="search" placeholder="Name or ID"></label><div class="grid" id="personList"></div><button type="button" id="morePeople">Show more people</button></details><div id="eventList"></div><button type="button" id="moreEvents">Earlier events</button>',
  );
  searchPeople("#personFilter", "#personList", send);
  let events = data.book.length;
  const earlier = () => {
    const page = data.book.slice(Math.max(0, events - 80), events);
    events -= page.length;
    el("#eventList").insertAdjacentHTML(
      "beforeend",
      page
        .reverse()
        .map((v: string) => "<p>" + esc(v) + "</p>")
        .join(""),
    );
    el("#moreEvents").hidden = !events;
  };
  el("#moreEvents").onclick = earlier;
  earlier();
}
export function toolbar(group: string, power: string, r: number) {
  const tabs = ["Inspect", ...Object.keys(powers)];
  el("#dock").innerHTML =
    (group
      ? '<div class="powers">' +
        powers[group as keyof typeof powers]
          .map((k) => b("power:" + k, k, "", k === power ? "on" : ""))
          .join("") +
        '</div><div class="brush">' +
        square("r-", "Smaller brush", "Minus") +
        "<span>Radius " +
        r +
        " · " +
        (power || "Choose a power") +
        "</span>" +
        square("r+", "Larger brush", "Plus") +
        square("group:Inspect", "Close powers", "X") +
        "</div>"
      : "") +
    '<div class="tabs">' +
    tabs
      .map((k, i) =>
        b(
          "group:" + k,
          k,
          ["MousePointer2", "Sparkles", "Leaf", "Heart", "Hourglass"][i],
          k === (group || "Inspect") ? "on" : "",
        ),
      )
      .join("") +
    "</div>";
}
export function hud() {
  el("#hud").innerHTML =
    `<button data-do="stats" id="info"></button><div id="time">${b("modes", "Modes")}${square("pause", "Pause", "Pause")}<button data-do="speed" id="speed"></button></div>
 <div id="side">${square("library", "Power wheel", "Sparkles") + square("atlas", "World atlas", "Compass") + square("layers", "Map layers", "Layers") + square("history", "History", "BookOpen") + square("zoom", "Zoom in", "Plus") + square("out", "Zoom out", "Minus")}</div><div id="dock"></div>`;
  toolbar("", "", 1);
}
let counterIcons: string[];
export function info(d: any) {
  counterIcons ??= [icon("Baby"), icon("Skull"), icon("Flame")];
  const live = el("#census");
  if (live && !el("#modal").hidden) {
    live.innerHTML = census(d);
    document.querySelectorAll<HTMLElement>("[data-town]").forEach((node) => {
      const town = d.towns[Number(node.dataset.town)];
      if (town) node.querySelector("strong")!.textContent = num(town.pop);
    });
  }
  el("#info").innerHTML =
    "<strong>" +
    esc(d.o.name) +
    "</strong><span>" +
    icon("Users") +
    esc(d.total) +
    " · " +
    date(d.scene.time).split(" · ").slice(0, 2).join(" · ") +
    "</span>" +
    '<small class="vitals">' +
    ["Births", "Deaths", "Disaster deaths"]
      .map((label, i) => {
        const value = esc([d.births, d.deaths, d.disasterDeaths][i]);
        return (
          '<b title="' +
          label +
          '" aria-label="' +
          label +
          " " +
          value +
          '">' +
          counterIcons[i] +
          value +
          "</b>"
        );
      })
      .join("") +
    "</small>";
  el("#speed").innerHTML =
    (d.rate === -1 ? "Real time" : d.rate + "×") +
    " <small>" +
    num(d.real ? d.tps : d.tps / 10) +
    "× actual</small>";
  el("#info strong").insertAdjacentHTML(
    "afterend",
    "<small class=calendar>" +
      face(d.seconds) +
      " · Day " +
      (1 + (Math.floor(d.scene.time / 10) % 10)) +
      " · Month " +
      (1 + (Math.floor(d.scene.time / 100) % 12)) +
      "</small>",
  );
  const pause = el("#time .square");
  pause.innerHTML = icon(d.rate ? "Pause" : "Play");
  pause.title = d.rate ? "Pause" : "Resume";
  pause.setAttribute("aria-label", pause.title);
}
export function mapLayers(layer: string) {
  dialog(
    "Map layers",
    '<div class="grid">' +
      layers
        .map((v) => b("layer:" + v, v, "", v === layer ? "on" : ""))
        .join("") +
      "</div><p>Stronger red indicates a higher value. Borders show nearest settlement by color.</p>",
  );
}

function brainPanel(a: Citizen) {
  const m = a.mind,
    peak = Math.max(1, ...Object.values(m.scores));
  return (
    "<h3>Live decisions · utility points</h3>" +
    (Object.keys(m.scores).length
      ? ""
      : "<p>No decision yet. Resume time to see scores.</p>") +
    Object.entries(m.scores)
      .sort((a, b) => b[1] - a[1])
      .map(
        ([k, v]) =>
          '<div class="utility ' +
          (k === a.task ? "winner" : "") +
          '" style="--bar:' +
          Math.max(0, (100 * v) / peak) +
          '%">' +
          row(k === a.task ? "✓ " + k : k, num(v)) +
          "</div>",
      )
      .join("") +
    row("Next", m.plan) +
    row(
      "Routine",
      ["Work · meet · rest", "Meet · rest · work", "Rest · work · meet"][
        m.shift
      ],
    ) +
    row("Community", m.group) +
    row(
      "Problems",
      [
        a.hunger > 68 ? "Hunger" : "",
        a.energy < 25 ? "Fatigue" : "",
        a.health < 50 ? "Illness" : "",
        a.home < 0 ? "No home" : "",
        a.age >= 16 && a.age < 65 && a.job === 7 ? "Unemployed" : "",
      ]
        .filter(Boolean)
        .join(" · ") || "None urgent",
    ) +
    "<h3>Emotions</h3>" +
    Object.entries(m.mood)
      .map(([k, v]) => row(k, Math.round(v) + "%"))
      .join("") +
    (m.psyche
      ? "<h3>Reflections</h3>" +
        row("Observed", m.psyche.observation || "No direct sighting") +
        row("Evidence", m.psyche.evidence) +
        row("Idea", m.psyche.hypothesis || "Undecided") +
        row("Dream", m.psyche.dream || "None recalled")
      : "") +
    "<h3>Experiences</h3>" +
    [...m.local, ...m.core]
      .map((v) => row(v.tone < 0 ? "Risk" : "Memory", v.text))
      .join("") +
    "<h3>Opinions</h3>" +
    Object.entries(m.opinion)
      .map(([k, v]) => row("#" + Number(k), v < -15 ? "Rival" : num(v)))
      .join("") +
    "<h3>Recent choices</h3>" +
    m.decisions.map((v) => "<p>" + esc(v) + "</p>").join("")
  );
}
