import { preference } from "./preferences";
import { face } from "./clock";
import { button as b } from "./icons";
import { el, esc, dialog, num } from "./panels";
import type { Citizen } from "./sim";
import { powers } from "./powers";
export function joystick(send: (type: string, data?: object) => void) {
  el("#pilot").innerHTML =
    '<div id="vitals"></div><div id="stick"><i></i></div><div class="actions">' +
    ["Eat", "Jump", "Buy", "Talk", "Work", "Run"]
      .map((k) => b("act:" + k, k))
      .join("") +
    b("life:Pack", "Pack") +
    b("life:Home", "Home") +
    b("release", "Exit", "X") +
    "</div>";
  const stick = el("#stick");
  function input(e: PointerEvent) {
    const r = stick.getBoundingClientRect(),
      x = e.clientX - r.left - r.width / 2,
      y = e.clientY - r.top - r.height / 2,
      dx = Math.abs(x) > Math.abs(y) ? Math.sign(x) : 0,
      dy = dx ? 0 : Math.sign(y);
    send("move", { dx, dy });
    el("#stick i").style.transform =
      "translate(" + dx * 25 + "px," + dy * 25 + "px)";
  }
  stick.onpointerdown = (e) => {
    try {
      stick.setPointerCapture(e.pointerId);
    } catch {
      /* The pointer may already have been released. */
    }
    input(e);
  };
  stick.onpointermove = (e) => {
    if (stick.hasPointerCapture(e.pointerId)) input(e);
  };
  stick.onlostpointercapture = () => {
    send("move", { dx: 0, dy: 0 });
    el("#stick i").style.transform = "";
  };
}
export function vitals(a: Citizen, seconds: number, thirst: number) {
  el("#vitals").innerHTML =
    "<b>" +
    esc(a.name) +
    "</b> · $" +
    num(a.money) +
    " · Meals " +
    esc(a.food) +
    " · Goods " +
    esc(a.goods) +
    "<br>Health " +
    Math.floor(a.health) +
    " · Hunger " +
    Math.floor(a.hunger) +
    " · Energy " +
    Math.floor(a.energy) +
    "<br>" +
    face(seconds) +
    " · Thirst " +
    Math.floor(thirst);
}
export let shape = 0;
export const brush = { intensity: 1, duration: 350, cooldown: 0 };
const favorites = new Set<string>(preference("favorites", [] as string[]));
export function favorite(name: string) {
  if (favorites.has(name)) favorites.delete(name);
  else favorites.add(name);
  localStorage.setItem("favorites", JSON.stringify([...favorites]));
  library();
}
const effects: Record<string, string> = {
  Bridge: "Commission a crossing between opposite banks using town supplies",
  Species: "Introduce a new locally adapted herbivore lineage",
  Raise: "Lift elevation and expose land",
  Lower: "Lower elevation and flood low ground",
  Winter: "Create a persistent cold zone",
  Oasis: "Create a persistent wet zone",
  Clear: "Remove zones centered in the brush",
  Stasis: "Suspend local citizen turns",
  Haste: "Accelerate local citizen needs and motion",
  Crown: "Appoint the nearest citizen as leader",
  Forget: "Clear local and consolidated memories",
  Flight: "Let individuals cross water in Citizen Mode",
  Rain: "Rain worldwide",
  Snow: "Snow worldwide",
  Drought: "Reduce food yields worldwide",
  Research: "Add research to the nearest town",
  Settlement: "Found a town and add up to 12 residents",
  Meteor: "Destroy buildings and kill exposed mortal residents",
  Restore: "Restore soil and grass, remove local fire and reduce pollution",
  Freeze: "Freeze citizens",
  Thaw: "Release frozen citizens",
  Fertility: "Restore soil fertility",
  Resources: "Place mineral deposits",
  Wealth: "Give residents cash",
  Wildfire: "Ignite tiles and burn residents who stay in or near flames",
  Human: "Add a resident",
  Animal: "Spawn wildlife",
  Forest: "Plant harvestable woodland",
  Mountain: "Replace tiles with mountain terrain",
  Island: "Turn the brush area into fertile grassland",
  River: "Cut a water channel and remove buildings",
  Ocean: "Submerge land and remove buildings",
  Grassland: "Paint grassland suitable for grazing",
  Desert: "Replace vegetation with desert tiles",
  Lightning: "Start a storm, ignite the brush and injure residents",
  Earthquake: "Ruin buildings, injure residents and leave ash",
  Flood: "Flood the brush area with lake water",
  Tsunami: "Inundate the coast with shallow water",
  Tornado: "Uproot trees, damage buildings and scatter residents",
  Volcano: "Create impassable volcanic ground and ignite fires",
  Heal: "Restore full health to nearby individuals",
  Immortality: "Protect nearby citizens from death",
  Intelligence: "Maximize nearby citizens’ intellect",
  Happiness: "Set local happiness to 100 until needs change",
};
export function library() {
  const list = Object.values(powers)
    .flat()
    .sort((a, b) => Number(favorites.has(b)) - Number(favorites.has(a)));
  dialog(
    "Power wheel",
    '<div id="wheel">' +
      Object.keys(powers)
        .map((k, i) =>
          b("wheel:" + k, k, ["Sparkles", "Leaf", "Heart", "Hourglass"][i]),
        )
        .join("") +
      '</div><label>Find power<input id="findPower" type="search"></label>' +
      '<label>Terrain and impact brush<select id="shape"><option>Circle</option><option>Square</option><option>Diamond</option></select></label>' +
      Object.entries(brush)
        .map(
          ([k, v]) =>
            "<label>" +
            k +
            '<input id="' +
            k +
            '" type="number" min="0" max="10000" value="' +
            v +
            '"></label>',
        )
        .join("") +
      "<p>Intensity scales disaster damage, elevation, wealth and research. Duration in ticks applies to weather, haste and stasis. Cooldown in ms applies to painting.</p>" +
      list
        .map(
          (k) =>
            '<div class="powerHit">' +
            b("use:" + k, k) +
            b("fav:" + k, favorites.has(k) ? "Unpin" : "Pin") +
            "<small>" +
            (effects[k] ??
              (powers.Nature.includes(k)
                ? "Damage residents and affect the local terrain"
                : powers.Reality.includes(k)
                  ? "Maximize this trait in the brush"
                  : "Apply " + k + " to the target area")) +
            "</small></div>",
        )
        .join(""),
  );
  const choice = el("#shape") as HTMLSelectElement;
  choice.selectedIndex = shape;
  choice.onchange = () => (shape = choice.selectedIndex);
  el("#findPower").oninput = (e) =>
    document
      .querySelectorAll<HTMLElement>(".powerHit")
      .forEach(
        (v) =>
          (v.hidden =
            !v.innerText
              .toLowerCase()
              .includes((e.target as HTMLInputElement).value.toLowerCase()) &&
            !v
              .textContent!.toLowerCase()
              .includes((e.target as HTMLInputElement).value.toLowerCase())),
      );
  for (const key of Object.keys(brush) as (keyof typeof brush)[])
    el("#" + key).onchange = (e) => {
      const input = e.target as HTMLInputElement;
      if (!Number.isFinite(input.valueAsNumber)) {
        input.value = String(brush[key]);
        return;
      }
      brush[key] = Math.max(
        key === "cooldown" ? 0 : 1,
        Math.min(
          key === "intensity" ? 10 : 10000,
          Number((e.target as HTMLInputElement).value),
        ),
      );
      input.value = String(brush[key]);
    };
}
