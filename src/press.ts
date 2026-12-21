import { searchPeople } from "./panels";
import { dialog, el, esc, num, select } from "./panels";
import { button as b } from "./icons";
import { date, type Town } from "./sim";
import { discoveries } from "./industry";
export function press(m: any, towns: Town[]) {
  dialog(
    "THE GENESIS TIMES",
    '<div class="grid">' +
      b("timeline", "Timelines", "Hourglass") +
      b("archive", "Encyclopedia", "BookOpen") +
      "</div><h3>Market dispatches</h3>" +
      towns
        .map(
          (t) =>
            '<button class="article" data-do="go:' +
            t.p +
            '">' +
            esc(t.name) +
            " · " +
            (t.crisis ? "Food emergency" : "Market report") +
            "<small>Food $" +
            num(t.prices[2]) +
            " · Output $" +
            num(t.gdp) +
            " · Approval " +
            num(t.approval) +
            "%</small></button>",
        )
        .join("") +
      "<h3>Latest reports</h3>" +
      m.news
        .slice(-60)
        .reverse()
        .map(
          (item: any) =>
            '<button class="article" data-do="go:' +
            Number(item.p) +
            '"><small>' +
            esc(date(item.tick)) +
            "</small>" +
            esc(item.text) +
            "</button>",
        )
        .join(""),
  );
}
export function encyclopedia(
  towns: Town[],
  send: (type: string, data: any) => void,
) {
  const rows: [string, string][] = [
    ...towns.map((t): [string, string] => [
      t.name +
        " · " +
        t.level +
        " · " +
        t.rule +
        " · Leader #" +
        t.leader +
        " · " +
        discoveries.filter((_, i) => t.city.known[i]).join(", "),
      "go:" + t.p,
    ]),
  ];
  dialog(
    "Encyclopedia",
    '<label>Search<input type="search" id="lookup" placeholder="Name, nation, invention…"></label><div id="matches"></div><button id="morePeople" type="button">Show more people</button>',
  );
  searchPeople("#lookup", "#matches", send, (text) =>
    rows
      .filter(([s]) => s.toLowerCase().includes(text))
      .map(([s, id]) => b(id, esc(s)))
      .join(""),
  );
}
export function timeline(m: any) {
  const now = m.now;
  dialog(
    "Timelines",
    "<p>" +
      esc(now.world) +
      " · " +
      esc(now.branch) +
      " · " +
      date(now.tick) +
      " · " +
      now.total +
      " citizens</p>" +
      '<label>Timeline name<input id="branchName" maxlength="44" value="' +
      esc(now.branch) +
      '"></label><div class="grid">' +
      b("rename", "Rename") +
      b("fork", "Duplicate & enter") +
      "</div>" +
      b("checkpoint", "Save checkpoint", "Save") +
      select("Retain across worlds", "keep", m.keep, [3, 6, 12, 24]) +
      "<p>Restoring creates a new branch. Save your current checkpoint first to keep both outcomes. Replay is available between consecutive checkpoints from the same session.</p>" +
      m.entries
        .map(
          (v: any) =>
            "<article><h3>" +
            esc(v.world) +
            " · " +
            esc(v.branch) +
            "</h3>" +
            date(v.tick) +
            " · " +
            v.total +
            " people · Δ " +
            (v.total - now.total) +
            "<p>" +
            v.towns.map(esc).join("<br>") +
            "</p><details><summary>Recent events</summary>" +
            v.events.map(esc).join("<br>") +
            "</details>" +
            b("rewind:" + v.id, "Restore & branch", "Hourglass") +
            (v.replay ? b("replay:" + v.id, "Replay interval", "Play") : "") +
            "</article>",
        )
        .join(""),
  );
}
import { hash } from "./world";
import { stages, position, type planets } from "./space";
export function systemMap(
  bodies: ReturnType<typeof planets>,
  towns: Town[],
  tick: number,
  remote = false,
) {
  const offset = remote ? 4 : 0,
    shown = bodies.slice(offset, offset + 4);
  dialog(
    remote ? "Lumen system" : "Solar system",
    (bodies.length > 4
      ? '<button type="button" id="swapStar">' +
        (remote ? "Home system" : "Lumen system") +
        "</button>"
      : "") +
      '<canvas id="orbits" width="360" height="145"></canvas>' +
      towns
        .map(
          (t) =>
            "<h3>" +
            esc(t.name) +
            "</h3>" +
            esc(stages[t.agency.stage]) +
            " · " +
            t.agency.cargo +
            " iron inbound",
        )
        .join("") +
      "<p>Research space flight and construct an airport and laboratory. Launches consume goods, steel and power. Colonies require engineers, food, fuel and vehicles.</p>" +
      shown
        .map(
          (p, i) =>
            "<article><h3>" +
            esc(p.name) +
            " · " +
            esc(p.terrain) +
            "</h3>" +
            "Orbital period " +
            num(position(p.seed, i + offset, tick).period) +
            " days · Cargo transit at launch " +
            num(position(p.seed, i + offset, tick).travel / 10) +
            " days<br>" +
            num(p.gravity) +
            " g · " +
            p.temp +
            " °C · " +
            num(p.air) +
            " atm<br>" +
            p.ore +
            " iron · " +
            p.crew +
            " crew · " +
            num(p.stores) +
            " food" +
            (p.native.people
              ? "<h3>" +
                esc(p.native.name) +
                " · " +
                num(p.native.people) +
                " inhabitants</h3>" +
                esc(p.native.tradition) +
                " · " +
                esc(p.native.language) +
                "<br>Local year " +
                Math.floor(p.native.year) +
                " · Research " +
                Math.floor(p.native.science / 100) +
                (p.native.contact
                  ? " · Relations " + num(p.native.relations)
                  : " · No contact") +
                p.native.log.map((line) => "<p>" + esc(line) + "</p>").join("")
              : "<p>No native population</p>") +
            (i + offset === 4
              ? ""
              : b(
                  "surface:" + (i + offset),
                  "Explore " + esc(p.name),
                  "MapPin",
                )) +
            "</article>",
        )
        .join(""),
  );
  if (bodies.length > 4)
    el("#swapStar").onclick = () => systemMap(bodies, towns, tick, !remote);
  const g = (el("#orbits") as HTMLCanvasElement).getContext("2d")!;
  g.fillStyle = "#0a0c23";
  g.fillRect(0, 0, 360, 145);
  for (let j = 0; j < 230; j++) {
    g.fillStyle = j % 5 ? "#888ac1" : "#faf0cd";
    g.fillRect((hash(j) * 360) | 0, (hash(j + 6) * 145) | 0, 1, 1);
  }
  const phase = (2 * Math.PI * tick) / 1200;
  g.fillStyle = remote ? "#acdfff" : "#ffda86";
  g.beginPath();
  g.arc(180, 70, 9, 0, Math.PI * 2);
  g.fill();
  const colors = ["#d4d0f2", "#ff8767", "#7cdae6", "#ebb578"];
  for (const size of [0.64, 1, 1.54, 2.26]) {
    g.strokeStyle = "#424362";
    g.beginPath();
    g.ellipse(180, 70, 68 * size, 26 * size, 0, 0, 2 * Math.PI);
    g.stroke();
  }
  if (!remote) {
    g.fillStyle = "#a4f595";
    g.beginPath();
    g.arc(
      180 + 68 * Math.cos(phase),
      70 + 26 * Math.sin(phase),
      5,
      0,
      Math.PI * 2,
    );
    g.fill();
  } else {
    for (let j = 0; j < 72; j++) {
      g.fillStyle = "#a68376";
      g.fillRect(
        180 + 130 * Math.cos(j + phase),
        70 + 50 * Math.sin(j + phase),
        2,
        2,
      );
    }
  }
  shown.forEach((p, i) => {
    const orbit = position(p.seed, i + offset, tick);
    // Enlarge the satellite's separation so it remains visible at this scale.
    const x0 =
      i || remote
        ? 180 + 68 * orbit.x
        : 180 + 68 * Math.cos(phase) + 300 * (orbit.x - Math.cos(phase));
    const y0 =
      i || remote
        ? 70 + 26 * orbit.y
        : 70 + 26 * Math.sin(phase) + 300 * (orbit.y - Math.sin(phase));
    const r = [3, 6, 8, 7][i];
    for (let y = -r; y <= r; y += 2)
      for (let x = -r; x <= r; x += 2)
        if (x * x + y * y <= r * r) {
          const v =
            Math.sin(y * 0.65 + hash(p.seed + x)) * 0.14 +
            hash(x * 92 + y + p.seed) * 0.18;
          g.fillStyle =
            "hsl(" +
            [233, 16, 191, 42][i] +
            " 65% " +
            Math.round(54 + 36 * v - (24 * x) / r - (12 * y) / r) +
            "%)";
          g.fillRect(x0 + x, y0 + y, 2, 2);
        }
    g.fillStyle = colors[i];
    g.textAlign = "center";
    g.font = "14px monospace";
    g.fillText(p.name, 45 + i * 90, 141);
  });
}
