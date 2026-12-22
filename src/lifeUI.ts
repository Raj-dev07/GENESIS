import { residentSprite } from "./portrait";
import { owned, resale, usedPrice } from "./dealer";
import { venue } from "./venues";
import { layout, entrance, roomArea } from "./interior";
import { linked, publicTerminal } from "./digital";
import {
  backgrounds,
  furniture,
  stages,
  type identity,
  type room,
} from "./human";
import { date, jobs, places, traits, type Citizen, type Town } from "./sim";
import { careers, interview } from "./careers";
import { discoveries } from "./industry";
import { face } from "./clock";
import { button as b } from "./icons";
import { select, esc, row, dialog, num, el } from "./panels";
const grid = (items: string[]) =>
  '<div class="grid">' + items.join("") + "</div>";
const act = (cmd: string, title = cmd) => b("act:" + cmd, title);
export function modes(d: any) {
  dialog(
    "Choose a mode",
    grid([
      b("god", "God", "Sparkles"),
      b("human", "Human", "Users"),
      b("spectate", "Spectator", "Focus"),
      b("universes", "Universe", "Globe2"),
    ]) +
      "<p>Choose Human to start a life or inspect a resident to possess them. Tap nearby ground to walk. Hold for your pack. When you leave Human Mode, they make their own decisions again.</p>" +
      (d.savedPerson
        ? b(
            "be:" + d.player,
            "Resume " + esc(d.savedPerson),
            "Heart",
            "primary",
          )
        : ""),
  );
}
export function creator(towns: Town[]) {
  const choice = (title: string, name: string, items: string[], v = 0) =>
    select(
      title,
      name,
      v,
      items,
      items.map((_, i) => i),
    );
  dialog(
    "Start a life",
    '<label>Name<input name="name" placeholder="Random name" maxlength="32"></label>' +
      choice(
        "Home town",
        "town",
        towns.map((t) => esc(t.name)),
      ) +
      choice("Scenario", "scenario", backgrounds, 2) +
      choice("Survival", "creative", ["World rules", "Creative"]) +
      '<div id="customLife" hidden>' +
      choice("Occupation", "job", jobs) +
      '<label>Cash<input name="cash" type="number" value="35" min="0" max="1000"></label></div>' +
      "<h3>Appearance</h3>" +
      choice("Haircut", "style", ["Crop", "Bob", "Top knot"]) +
      choice("Hair", "hair", ["Midnight", "Chestnut", "Honey", "Silver"]) +
      choice("Skin", "skin", ["Amber", "Umber", "Peach", "Walnut"]) +
      choice(
        "Clothing",
        "shirt",
        ["Coral", "Lagoon", "Gold", "Lavender", "Pearl", "Pine"],
        1,
      ) +
      "<h3>Aptitudes</h3>" +
      choice("Dominant trait", "trait", traits, 3) +
      choice("Training", "skill", jobs.slice(0, 7)),
    "startLife",
    "Enter world",
  );
  const selectScenario = el('[name="scenario"]') as HTMLSelectElement;
  selectScenario.onchange = () =>
    (el("#customLife").hidden = selectScenario.value !== "8");
}
type Home = ReturnType<typeof room>;
function cutaway(
  sprite: string,
  h: Home,
  tile: number,
  placing: number | undefined,
  owner: boolean,
  partition = false,
) {
  const sprites: Record<string, string> = {
    Machine:
      '<path fill="#415277" d="M1 2h14v13H1z"/><path fill="#71bcd3" d="M2 3h12v6H2z"/><path fill="#ffbd54" d="M3 10h3v3H3zm7 0h3v3h-3z"/>',
    Tickets:
      '<path fill="#364366" d="M1 1h14v14H1z"/><path fill="#f3b343" d="M2 2h12v4H2z"/><path fill="#7fdbca" d="M3 7h7v4H3z"/><path fill="#fff1d2" d="M7 12h6v2H7z"/>',
    Books:
      '<path fill="#854935" d="M1 1h14v14H1z"/><path fill="#ffbe52" d="M2 2h2v5H2zm4 6h3v6H6z"/><path fill="#72bdbc" d="M5 3h3v4H5zm6 5h2v6h-2z"/><path fill="#f17b62" d="M10 2h3v5h-3zm-8 8h3v4H2z"/>',
    "First aid":
      '<path fill="#f7e1cb" d="M1 3h14v11H1z"/><path fill="#de4b56" d="M6 4h4v9H6zM3 7h10v3H3z"/>',
    Seedlings:
      '<path fill="#945734" d="M4 10h8v5H4z"/><path fill="#3a8557" d="M7 4h2v7H7zM1 3h5v5H3zM9 5h5V1h-4z"/>',
    Produce:
      '<path fill="#a26735" d="M1 6h14v9H1z"/><path fill="#db564f" d="M2 3h5v5H2zm8 1h4v4h-4z"/><path fill="#8ec050" d="M6 1h5v6H6z"/><path fill="#f0ac58" d="M1 9h14v2H1z"/>',
    Lamp: '<path fill="#79534a" d="M7 5h2v9H7zm-3 8h8v2H4z"/><path fill="#ffe28a" d="M5 2h6l3 6H2z"/>',
    Tap: '<path fill="#2a6fa4" d="M4 1h8v13H4z"/><path fill="#99e1e8" d="M5 2h6v5H5z"/><path fill="#fff" d="M7 9h3v3H7z"/>',
    Bed: '<path fill="#ffeace" d="M1 1h14v14H1z"/><path fill="#de6158" d="M1 6h14v9H1z"/><path fill="#ffab79" d="M1 6h14v2H1z"/>',
    Chair:
      '<path fill="#ac593b" d="M2 2h12v10H2z"/><path fill="#82baba" d="M3 7h10v4H3z"/>',
    Kitchen:
      '<path fill="#eedfc8" d="M0 0h16v11H0z"/><path fill="#393447" d="M2 2h5v5H2zm7 0h5v5H9z"/>',
    Fridge:
      '<path fill="#c0dddd" d="M3 0h11v16H3z"/><path fill="#557293" d="M3 6h11v1H3zM5 9h1v3H5z"/>',
    Computer:
      '<path fill="#6fdced" d="M2 1h12v8H2z"/><path fill="#dddaca" d="M6 9h4v3H6zm-4 4h12v2H2z"/>',
    TV: '<path fill="#897de4" d="M1 3h14v8H1z"/><path fill="#ade0ef" d="M3 4h6v2H3z"/>',
    Bathroom:
      '<path fill="#fff3d7" d="M1 2h14v12H1z"/><path fill="#69bedd" d="M3 4h10v8H3z"/>',
    Wardrobe: '<path fill="#ba7545" d="M1 0h6v15H1zm8 0h6v15H9z"/>',
    Chest:
      '<path fill="#ce8b49" d="M0 4h16v10H0z"/><path fill="#ffdc63" d="M6 7h4v4H6z"/>',
  };
  const { slots, doors } = layout(h);
  const labels = ["Ash", "Pine", "Oak"];
  let body = partition
    ? "<p>Tap an empty tile to build a partition for one timber. Tap a wall to dismantle it. Keep all doorways and furnishings accessible.</p>"
    : owner
      ? "<p>Tap the floor to walk. Select furniture to move it. Keep doorways clear.</p>"
      : "<p>Tap the floor to walk or use a service to approach the counter.</p>";
  for (let room = 0; room < h.rooms; room++) {
    body += '<div class="floor paint' + h.paint + '">';
    for (let k = 0; k < roomArea; k++) {
      const pos = roomArea * room + k,
        index = slots.indexOf(pos),
        item = h.items[index],
        door = (room > 0 && k === doors[room - 1]) || k === 10 + doors[room];
      const wall = h.walls?.includes(pos);
      const label = wall
        ? "Wall"
        : tile === pos
          ? "You"
          : (item ??
            (door
              ? "Door"
              : pos === entrance
                ? "Entry"
                : labels[h.paint] + " floor"));
      const action = partition
        ? "Partition " + pos
        : item && owner && placing === undefined
          ? "Arrange " + index
          : "Floor " + pos;
      body +=
        '<button type="button" data-do="act:' +
        action +
        '" class="' +
        (wall ? "roomWall " : door ? "threshold " : "") +
        (index === placing ? "moving" : "") +
        '" title="' +
        esc(label) +
        '" aria-label="' +
        esc(label) +
        '">' +
        (tile === pos
          ? sprite
          : item
            ? '<svg viewBox="0 0 16 16" shape-rendering="crispEdges">' +
              (sprites[item] ?? "") +
              "</svg>"
            : door
              ? "Door"
              : pos === entrance
                ? "Entry"
                : "") +
        "</button>";
    }
    body += "</div>";
    if (owner && !partition && room < doors.length)
      body += act(
        "Door " + room,
        "Move door · rooms " + (room + 1) + " and " + (room + 2),
      );
  }
  if (placing !== undefined)
    body += act(
      "Arrange " + placing,
      "Cancel moving " + esc(h.items[placing] ?? ""),
    );
  return body;
}
export function lifePanel(d: any, page = "Pack") {
  const a: Citizen = d.selected.person,
    l: ReturnType<typeof identity> = d.resident,
    t: Town = d.selected.town,
    r: Home = d.interior,
    h: Home = d.plot;
  if (!a || !l) return;
  const sites: { type: number; p: number; distance: number }[] = d.venues ?? [];
  const site = sites.find((x) => x.p === l.inside);
  const building = site && venue(site.type);
  const kiosk = l.inside < 0 && a.post < 0 && publicTerminal(t, a.p, d.o.size);
  const actions = (...items: string[]) => grid(items.map((i) => act(i)));
  let body =
    '<nav id="lifeTabs">' +
    ["Pack", "Home", "Work", "Phone", "Story"]
      .map((k) => b("life:" + k, k, "", k === page ? "current" : ""))
      .join("") +
    "</nav>" +
    '<p class="wallet">' +
    esc(t.name) +
    " · $" +
    num(a.money) +
    " · " +
    a.food +
    " meals · " +
    l.wood +
    " wood · " +
    l.stone +
    " stone</p>" +
    (l.inside < 0 && page !== "Work"
      ? grid([
          act("Walk " + t.p, "To center"),
          ...(l.plot >= 0 || a.home >= 0
            ? [act("Walk " + (l.plot >= 0 ? l.plot : a.home), "To home")]
            : []),
        ])
      : "");
  if (page === "Town" || (building && page !== "Desktop")) {
    if (site && building) {
      body +=
        "<h3>" +
        places[site.type] +
        "</h3>" +
        cutaway(
          residentSprite(a, l.profile),
          building.plan,
          l.tile ?? entrance,
          undefined,
          false,
        ) +
        row("Power", d.supply?.power ? "Connected" : "Unavailable") +
        row("Water", d.supply?.water ? "Connected" : "Unavailable") +
        grid([
          act("Service", building.label),
          ...([6, 9, 18].includes(site.type) && t.city.known[6]
            ? [b("life:Desktop", "Field OS")]
            : []),
          act("Leave", "Go outside"),
        ]);
      page = "Town";
    } else {
      body +=
        "<h3>Local facilities</h3><p>Walk to a site, then open Pack → Town to enter.</p>" +
        (sites
          .map(
            (x) =>
              '<div class="row"><span>' +
              places[x.type] +
              " · " +
              Math.ceil(x.distance) +
              " tiles</span>" +
              (x.distance <= 1.5
                ? act("Visit " + x.p, "Enter")
                : act("Walk " + x.p, "Walk")) +
              "</div>",
          )
          .join("") || "<p>No public sites yet.</p>");
    }
  }
  if (page === "Pack")
    body +=
      (l.inside < 0
        ? b("life:Town", "Town · public buildings", "MapPin")
        : "") +
      (l.inside < 0
        ? grid([
            b("camera:top", "Top-down"),
            b("camera:first", "First person"),
            b("camera:third", "Third person"),
            b("camera:liteFirst", "Lite · first"),
            b("camera:liteThird", "Lite · third"),
          ]) +
          "<p>Drag the scene or use the arrow keys to turn. Move with the stick or WASD. Return here to change views.</p>"
        : "") +
      actions(
        "Drink",
        "Bank",
        "Ride",
        "Eat",
        "Rest",
        "Wash",
        "Buy",
        "Talk",
        ...(t.band ? ["Forage"] : []),
        "Gather",
        "Craft",
        "Swim",
        "Drop",
        "Pick",
        "Clinic",
        "Bridge",
        "Ferry",
        ...(a.account.ride ? ["Drive"] : ["Vehicle"]),
        "Study",
        "Own",
      ) +
      (a.account.ride
        ? row(
            ["", "Bicycle", "Motorcycle", "Car"][a.account.ride] +
              " · Q" +
              owned(a).quality,
            num(owned(a).condition) + "%",
          ) +
          grid([
            act("Service vehicle", "Repair · $2 + part"),
            act("Sell vehicle", "Sell · $" + num(resale(owned(a)))),
          ])
        : t.counts[14]
          ? row("New vehicle", "$" + num(t.prices[11])) +
            (t.city.used?.length
              ? act(
                  "Buy used",
                  "Used · " +
                    num(t.city.used[0].condition) +
                    "% · $" +
                    num(usedPrice(t.city.used[0])),
                )
              : "")
          : "") +
      row(
        "Hatchet",
        l.tools ? l.tools + " uses" : "Craft · 2 wood and 1 stone",
      ) +
      row("Swimming", l.swim ? "Enabled · 4 stamina per tile" : "Off") +
      "<h3>Condition</h3>" +
      Object.entries({
        Health: a.health,
        Energy: a.energy,
        Hunger: a.hunger,
        Thirst: l.thirst,
        Hygiene: l.hygiene,
        Stamina: l.stamina,
        Comfort: l.comfort,
        Social: l.social,
        Happiness: a.happy,
        Stress: l.stress,
        "Body °C": l.temp,
      })
        .map(([k, v]) => row(k, num(v)))
        .join("") +
      grid([
        b("quick", "Quick save"),
        b("shot", "Screenshot"),
        b("zoom", "Closer"),
        b("out", "Wider"),
      ]);
  if (page === "Plan" && r)
    body +=
      cutaway(
        residentSprite(a, l.profile),
        r,
        l.tile ?? entrance,
        undefined,
        true,
        true,
      ) + b("life:Home", "Done");
  if (page === "Home") {
    body += r
      ? cutaway(
          residentSprite(a, l.profile),
          r,
          l.tile ?? entrance,
          l.placing,
          l.plot === l.inside,
        ) +
        row(
          "Electricity",
          r.power ? (d.supply?.power ? "Live" : "Disconnected") : "Unwired",
        ) +
        row(
          "Plumbing",
          r.water ? (d.supply?.water ? "Live" : "Disconnected") : "No pipes",
        ) +
        row("Waste", d.supply?.sewer ? "Treatment plant" : "Local") +
        (l.inside === l.plot ? b("life:Plan", "Edit partitions") : "") +
        act("Leave", "Go outside") +
        row("Stored", "Meals " + r.food + " · Timber " + r.wood) +
        grid(
          r.items.flatMap((k) =>
            ["Fridge", "Chest"].includes(k)
              ? [act(">" + k, "Fill " + k), act("<" + k, "Take from " + k)]
              : [
                  act(
                    "!" + k,
                    (
                      {
                        Bed: "Sleep",
                        Chair: "Sit",
                        Kitchen: "Cook",
                        TV: "Watch TV",
                        Bathroom: "Bathe",
                        Computer: "Research",
                        Wardrobe: "Change clothes",
                      } as Record<string, string>
                    )[k],
                  ),
                ],
          ),
        ) +
        "<h3>Furnish · $4 each</h3>" +
        grid(
          furniture
            .filter((k) => !r.items.includes(k))
            .map((k) => act("+" + k, k)),
        )
      : "<p>Gather at trees and mineral deposits or buy materials near town. Claim a plot off the road. A home needs 3 stone and 8 wood.</p>" +
        grid([
          act("Timber", "4 wood · $" + num(t.prices[0] * 4)),
          act("Stone", "4 stone · $" + num(t.prices[1] * 4)),
          act("Gather"),
          act("Claim", "Claim land"),
          act("Own", "Buy house · $15"),
          act("Enter"),
        ]);
    if (h)
      body +=
        row(
          "Plot",
          (l.plot % d.o.size) +
            ", " +
            Math.floor(l.plot / d.o.size) +
            " · " +
            h.stage +
            "/5",
        ) +
        (h.stage < 5
          ? act("Build", "Build " + stages[h.stage])
          : "<h3>Renovate · $3</h3>" +
            actions("Expand", "Paint", "Garden", "Power", "Plumbing"));
  }
  if (page === "Work" && l.applying !== undefined && careers[l.applying]) {
    const { required, evidence } = interview(a, l.applying);
    body +=
      "<h3>Interview · " +
      careers[l.applying][0] +
      "</h3><p>What evidence would you like to present? You need " +
      num(required * 100) +
      "%. Each interview uses 2 energy.</p>" +
      grid(
        evidence.map(([label, value], i) =>
          act("Interview" + i, label + " · " + num(value * 100) + "%"),
        ),
      );
  }
  if (page === "Work")
    body +=
      row("Job", careers[l.career]?.[0] ?? jobs[a.job]) +
      row("Education", Math.floor(a.education * 100) + "%") +
      row("Shifts", l.shifts) +
      grid([act("Work", careers[l.career]?.[5] ?? "Work"), act("Study")]) +
      "<h3>Local careers</h3>" +
      careers
        .map(
          ([name, , site, tech, edu, task], i) =>
            '<div class="row"><span>' +
            name +
            "<br><small>" +
            (places[site] ?? "Town center") +
            " · " +
            task +
            "</small></span>" +
            (site >= 0 && !t.counts[site]
              ? "No site"
              : tech >= 0 && !t.city.known[tech]
                ? discoveries[tech]
                : a.education < edu
                  ? "Study to " + Math.ceil(edu * 100) + "%"
                  : i === l.career
                    ? "Employed"
                    : act("Apply" + i, "Apply")) +
            "</div>",
        )
        .join("");
  if (page === "Story")
    body +=
      row("Savings", "$" + num(a.account.bank)) +
      row("Home", a.home < 0 ? "None" : a.home) +
      row("Reputation", num(a.rep)) +
      row("Children", a.children.length) +
      "<h3>Personal history</h3>" +
      [...a.history]
        .reverse()
        .map((k) => "<p>" + esc(k) + "</p>")
        .join("");
  if (page === "Desktop") {
    const os = l.device,
      file = os?.files.find((f) => f.name === os.active);
    body +=
      '<div class="os"><h3>Field OS · ' +
      (linked(t) ? "Connected" : "Local only") +
      "</h3>" +
      '<nav class="osDock" aria-label="Field OS windows">' +
      b("pane:editor", "Editor", "FolderOpen") +
      b("pane:console", "Console", "Monitor") +
      b("pane:network", "Network", "Globe2") +
      "</nav>" +
      '<details id="editor" open><summary>Editor · ' +
      (os?.files.length ?? 0) +
      ' / 8 files</summary><div class="grid">' +
      (os?.files.map((f, i) => b("file:" + i, esc(f.name))).join("") ?? "") +
      b("file:-1", "New file") +
      "</div>" +
      '<label>Filename<input id="filename" maxlength="16" value="' +
      esc(file?.name ?? "field") +
      '"></label><label>Editor<textarea spellcheck="false" maxlength="640" id="script">' +
      esc(file?.text ?? "PRINT Local meals\nREAD food\nSHOW") +
      "</textarea></label>" +
      grid(
        ["Save", "Run", "Delete", "Publish", "Learn"].map((k) =>
          b("os:" + k, k),
        ),
      ) +
      '</details><details id="console" open><summary>Terminal</summary><samp aria-live="polite">' +
      esc(os?.output ?? "Ready") +
      '</samp><div class="commandLine"><input aria-label="Terminal command" id="shell" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="80" placeholder="HELP or LIST">' +
      b("shell", "Send") +
      "</div>" +
      "<p>Commands draw 0.1 electricity. Type HELP for commands. Save your edits before opening or running files.</p>" +
      "<details><summary>Instruction set</summary><p>READ people, food, power or price. ADD or MUL a number. SHOW the current value or PRINT text. HISTORY reads the last five local records over the town network. Up to 16 lines. Learn takes a remote class using 3 energy.</p></details>" +
      '</details><details id="network" open><summary>Town network</summary>' +
      (linked(t)
        ? (t.city.rack
            ? row(
                "Hosted job",
                esc(t.city.rack.name) + " · " + num(t.city.rack.runs) + " runs",
              )
            : "") +
          "<p>HOST filename installs a reporting server for $4, two goods and one steel. Each ten-day report uses 0.5 power. STOP ends your job.</p>" +
          '<label>Town network<input id="webQuery" placeholder="Find local and relayed reports"></label><div id="pages">' +
          (t.city.sites
            ?.map(
              (v) =>
                "<article><h3>" +
                esc(v.title) +
                "</h3>" +
                esc(v.by) +
                " · " +
                date(v.tick) +
                "<p>" +
                esc(v.text) +
                "</p>" +
                (v.source === undefined &&
                v.script &&
                v.author &&
                v.author !== a.id
                  ? act(
                      "OS License|" + Number(v.author) + "|" + Number(v.tick),
                      "Buy analysis program · $1",
                    )
                  : "") +
                "</article>",
            )
            .join("") || "<p>No local pages yet.</p>") +
          "</div>"
        : "<p>Publishing and courses require a working internet exchange.</p>") +
      "</details></div>";
  }
  if (
    (page === "Phone" || page === "Home") &&
    t.city.known[6] &&
    (l.phone || r?.items.includes("Computer"))
  )
    body += b("life:Desktop", "Open Field OS", "Monitor");
  else if (page === "Phone" && t.counts[2] && linked(t))
    body += kiosk
      ? b("life:Desktop", "Public terminal · Field OS", "Monitor")
      : "<p>Walk to the town center to use the public terminal. It draws power from the local grid.</p>";
  if (page === "Phone")
    body += !l.phone
      ? "<p>Buy a smartphone at the market after internet and grid power become available.</p>" +
        act("Phone", "Buy · $" + num(t.prices[9]))
      : row(
          face(d.seconds),
          d.scene.weather + " · " + num(d.selected.local.temp) + "°C",
        ) +
        grid([
          b("atlas", "Map"),
          b("shot", "Camera"),
          b("news", "News"),
          b("life:Work", "Jobs"),
          b("mute", "Toggle sound"),
          act("Buy", "Groceries"),
        ]) +
        row("Calendar", date(d.scene.time)) +
        "<h3>Property listings · $15</h3>" +
        grid(
          d.listings.map((p: number) =>
            act(
              "Walk " + p,
              "Visit " + (p % d.o.size) + ", " + Math.floor(p / d.o.size),
            ),
          ),
        ) +
        "<h3>Contacts</h3>" +
        d.contacts
          .map(
            ([name, words, id]: [string, string, number]) =>
              row(name, words) +
              act("Message " + id, "Check in with " + esc(name)),
          )
          .join("") +
        "<h3>Conversations</h3>" +
        l.mail.map((k) => "<p>" + esc(k) + "</p>").join("") +
        '<label>Notes<input maxlength="500" id="note" value="' +
        esc(l.note) +
        '"></label>' +
        b("note", "Save note") +
        "<h3>Transactions</h3>" +
        l.ledger.map((k) => "<p>" + esc(k) + "</p>").join("");
  dialog(esc(a.name), body);
  el("#lifeTabs").dataset.page = page;
}
