import { dialog, esc, el, num, row } from "./panels";
import { button } from "./icons";
import { base, width, type surface } from "./surface";
import { hash } from "./world";

export function expedition(
  data: ReturnType<typeof surface>,
  walk: (tile: number) => void,
) {
  const { world: w, id, p, crew, home, port, terrain, heights, ore } = data;
  const action = (name: string, label: string) =>
    button("surface:" + id + " " + name, label);
  const used = new Set(w.expedition?.sampled ?? []);
  const deposit = ore[p] && !used.has(p) && w.ore > 0;
  const site =
    p === port && w.native.people
      ? w.native.name
      : p === base
        ? "Landing site"
        : deposit
          ? "Iron deposit"
          : "Open terrain";
  dialog(
    esc(w.name) + " · Surface",
    '<div class="survey">' +
      row(esc(site), (p % width) + ", " + Math.floor(p / width)) +
      '<canvas id="expedition" width="320" height="320" aria-label="Surface map showing landing pad, iron and crew"></canvas>' +
      "<p>White flag · base &nbsp; Copper · iron &nbsp; Mint · settlement</p>" +
      (crew
        ? row(esc(crew), esc(home ?? "")) +
          row("Stores / iron", num(w.stores) + " / " + num(w.ore)) +
          "<p>Tap open ground or choose a destination. Travel uses food and grid power.</p>" +
          '<div class="grid">' +
          action("survey", "Survey") +
          (deposit
            ? action("mine", "Ship ore")
            : data.nearest >= 0
              ? action("walk " + data.nearest, "Nearest iron")
              : "") +
          (w.native.people
            ? p !== port
              ? action("walk " + port, "Visit settlement")
              : w.expedition?.treaty
                ? ""
                : action("treaty", "Sign pact")
            : "") +
          (p !== base ? action("walk " + base, "Return to base") : "") +
          "</div>" +
          (w.native.people ? row("Relations", num(w.native.relations)) : "")
        : "<p>Orbital survey only. A working space agency must establish an outpost before you can direct a crew.</p>") +
      button("solar", "Back to orbits") +
      "</div>",
  );
  const canvas = el("#expedition") as HTMLCanvasElement;
  const g = canvas.getContext("2d")!;
  const colors = [
    "#2f7283",
    "#79778b",
    "#517b67",
    "#a0543c",
    "#91afce",
    "#4c475d",
  ];
  for (let i = 0; i < terrain.length; i++) {
    const x = (i % width) * 10,
      y = Math.floor(i / width) * 10,
      kind = terrain[i];
    g.fillStyle = colors[kind];
    g.fillRect(x, y, 10, 10);
    const delta = (heights[i] - 128) / 350;
    g.fillStyle = delta > 0 ? "#fff2c4" : "#0b142b";
    g.globalAlpha = Math.abs(delta);
    g.fillRect(x, y, 10, 10);
    g.globalAlpha = 1;
    if (kind === 5 || kind === 0) {
      g.fillStyle = kind ? "#bab5ba" : "#53b2c2";
      g.fillRect(x + 3, y + 2, 5, 2);
      if (kind) {
        g.fillRect(x + 2, y + 4, 2, 2);
        g.fillRect(x + 1, y + 6, 2, 2);
      }
    } else {
      g.fillStyle = "#22244044";
      g.fillRect(x + Math.floor(hash(i + w.seed) * 7), y + 6, 3, 2);
    }
    if (ore[i] && !used.has(i) && w.ore) {
      g.fillStyle = "#713c33";
      g.fillRect(x + 1, y + 4, 8, 5);
      g.fillStyle = "#ff9d5d";
      g.fillRect(x + 2, y + 3, 6, 4);
      g.fillStyle = "#ffdb91";
      g.fillRect(x + 3, y + 2, 3, 2);
    }
  }
  function pixel(
    tile: number,
    x: number,
    y: number,
    a: number,
    b: number,
    color: string,
  ) {
    g.fillStyle = color;
    g.fillRect(
      (tile % width) * 10 + x,
      Math.floor(tile / width) * 10 + y,
      a,
      b,
    );
  }
  pixel(base, 0, 6, 11, 4, "#262440");
  pixel(base, 1, -5, 2, 13, "#f6e6d0");
  pixel(base, 3, -5, 8, 5, "#fff");
  if (w.native.people)
    for (const shift of [-8, 0, 7]) {
      pixel(port, shift, -1, 6, 10, "#163e46");
      pixel(port, shift - 1, -3, 8, 4, "#50edbc");
      pixel(port, shift + 1, 2, 3, 3, "#fbefb0");
    }
  if (crew) {
    pixel(p, 2, 1, 8, 10, "#302944");
    pixel(p, 1, -2, 8, 8, "#fbfaf5");
    pixel(p, 2, 0, 6, 4, "#215576");
    pixel(p, 3, 6, 4, 4, "#ffbf43");
  }
  if (crew)
    canvas.onclick = (e) => {
      const r = canvas.getBoundingClientRect();
      const x = Math.floor(((e.clientX - r.left) * width) / r.width),
        y = Math.floor(((e.clientY - r.top) * width) / r.height);
      if (x >= 0 && x < width && y >= 0 && y < width) walk(y * width + x);
    };
}
