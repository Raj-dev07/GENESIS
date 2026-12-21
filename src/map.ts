import { palette, clamp } from "./world";
import { dialog, el } from "./panels";
import type { View } from "./render";
import type { Town } from "./sim";
export function atlasMap(view: View, towns: Town[], go: (p: number) => void) {
  dialog(
    "World atlas",
    '<canvas id="atlas"></canvas><p>Tap anywhere to travel. Gold markers show settlement centers.</p>',
  );
  const c = el("#atlas") as HTMLCanvasElement,
    { n, z, x, y } = view.cam;
  c.width = c.height = 384;
  const g = c.getContext("2d")!,
    k = 384 / n;
  const image = g.createImageData(384, 384);
  const colors = palette.map((hex) => parseInt(hex.slice(1), 16));
  for (let j = 0; j < 384; j++)
    for (let i = 0; i < 384; i++) {
      const rgb =
          colors[view.land.tiles[Math.floor(j / k) * n + Math.floor(i / k)]],
        off = 4 * (384 * j + i);
      image.data[off] = rgb >> 16;
      image.data[off + 1] = (rgb >> 8) & 255;
      image.data[off + 2] = rgb & 255;
      image.data[off + 3] = 255;
    }
  g.putImageData(image, 0, 0);
  for (const t of towns) {
    const u = (t.p % n) * k,
      v = Math.floor(t.p / n) * k;
    g.fillStyle = "#25182b";
    g.fillRect(u - 5, v - 5, 10, 10);
    g.fillStyle = "#ffce52";
    g.fillRect(u - 3, v - 3, 6, 6);
  }
  g.strokeStyle = "white";
  g.lineWidth = 2;
  g.strokeRect(
    k * (x - innerWidth / z / 2),
    k * (y - innerHeight / z / 2),
    (k * innerWidth) / z,
    (k * innerHeight) / z,
  );
  c.onclick = (e) => {
    const r = c.getBoundingClientRect();
    go(
      clamp(Math.floor((n * (e.clientX - r.left)) / r.width), 0, n - 1) +
        n * clamp(Math.floor((n * (e.clientY - r.top)) / r.height), 0, n - 1),
    );
  };
}

import { skyAt } from "./planet";
import { hash, type Options } from "./world";
import type { Cause } from "./culture";
import { esc } from "./panels";
import { button } from "./icons";

export function consequences(records: Cause[], why = 0) {
  let chain: Cause[] = [],
    missing = 0;
  if (why) {
    const byId = new Map(records.map((e) => [e.id, e]));
    for (let i = why; i && chain.length < records.length;) {
      const e = byId.get(i);
      if (!e) {
        missing = i;
        break;
      }
      chain.push(e);
      i = e.source;
    }
  } else chain = records.slice().reverse();
  dialog(
    why ? "Why did this happen?" : "Cause and effect",
    (why
      ? button("effects", "All events", "Activity") +
        "<p>Follow each contributing event back in time. Tap an entry to visit the location.</p>"
      : "<p>Choose an event to trace its recorded dependencies. A link shows a contribution, without predicting an alternate past.</p>") +
      (chain
        .map(
          (e) =>
            '<button class="article" data-do="' +
            (why ? "go:" + Number(e.p) : "why:" + Number(e.id)) +
            '"><small>#' +
            Number(e.id) +
            " · Year " +
            (Math.floor(e.tick / 1200) + 1) +
            (e.source ? " · From #" + Number(e.source) : "") +
            "</small>" +
            esc(e.text) +
            "</button>",
        )
        .join("") || "<p>No causal records yet.</p>") +
      (missing
        ? "<p>Earlier record #" +
          Number(missing) +
          " has left the 160-event history.</p>"
        : ""),
  );
}

type Snapshot = { o: Options; seconds: number; real: boolean; towns: Town[] };
// Orthographic inverse projection. Both drawing and picking use the same
// lookup, including the far hemisphere after rotating past the date line.
export function globe(
  view: View,
  snapshot: () => Snapshot,
  go: (p: number) => void,
) {
  dialog(
    "Planetary view",
    '<canvas id="orb" width="300" height="300" aria-label="Rotatable planet"></canvas><div id="solarReadout"></div><p>Drag to rotate. Tap the surface to visit. Gold lights mark inhabited settlements.</p>' +
      button("atlas", "Flat atlas", "Globe2"),
  );
  const c = el("#orb") as HTMLCanvasElement,
    g = c.getContext("2d")!,
    image = g.createImageData(300, 300),
    readout = el("#solarReadout");
  const n = view.cam.n,
    tau = 2 * Math.PI,
    colors = palette.map((hex) => parseInt(hex.slice(1), 16));
  let meridian = view.cam.x / n,
    drag = false,
    start = 0,
    before = 0,
    last = -1,
    dirty = true;
  const at = (lon: number, y: number) =>
    Math.min(n - 1, Math.floor(n * y)) * n +
    (Math.floor(((((lon + meridian) % 1) + 1) % 1) * n) % n);
  const sample = (x: number, y: number) =>
    at(
      Math.atan2(x, Math.sqrt(Math.max(0, 1 - x * x - y * y))) / tau,
      0.5 + Math.asin(y) / Math.PI,
    );
  function paint() {
    const current = snapshot();
    if (!current) return;
    const { o, seconds, real, towns } = current;
    if (!o || o.size !== n || !c.isConnected || el("#modal").hidden) return;
    const selected = at(0, 0.5),
      sky = skyAt(o, selected, seconds, real);
    if (last !== seconds || dirty) {
      last = seconds;
      dirty = false;
      const h = sky.hour * tau,
        sy = -Math.sin(sky.dec),
        sx = Math.sin(h) * Math.cos(sky.dec),
        sz = -Math.cos(h) * Math.cos(sky.dec);
      const { tiles, height } = view.land;
      for (let j = 0; j < 300; j++) {
        const y = (j - 150) / 132,
          lat = 0.5 + Math.asin(clamp(y, -1, 1)) / Math.PI;
        for (let i = 0; i < 300; i++) {
          const x = (i - 150) / 132,
            d = x * x + y * y,
            k = 4 * (i + j * 300),
            a = image.data;
          a[k + 3] = 255;
          if (d > 1) {
            const haze = Math.max(0, 1 - 8 * (d - 1)) ** 2,
              star = hash(k) > 0.998 ? 130 : 0;
            a[k] = 6 + 24 * haze + star;
            a[k + 1] = 14 + 110 * haze + star;
            a[k + 2] = 32 + 155 * haze + star;
            continue;
          }
          const z = Math.sqrt(1 - d),
            p = at(Math.atan2(x, z) / tau, lat);
          const lit = Math.max(0, sx * x + sy * y + sz * z),
            haze = (1 - z) ** 3;
          const l =
            0.26 +
            Math.sqrt(lit) * 0.92 +
            clamp((height[p] - height[p - 1] || 0) * 0.006, -0.2, 0.2);
          const rgb = colors[tiles[p]];
          a[k] = (rgb >> 16) * l + 40 * haze;
          a[k + 1] = ((rgb >> 8) & 255) * l + 128 * haze;
          a[k + 2] = (rgb & 255) * l + 180 * haze + 15;
        }
      }
      g.putImageData(image, 0, 0);
      for (const t of towns) {
        if (!t.pop || (t.band && !t.band.village)) continue;
        const lon = (((t.p % n) + 0.5) / n - meridian) * tau,
          lat = ((Math.floor(t.p / n) + 0.5) / n - 0.5) * Math.PI;
        if (Math.cos(lon) < 0) continue;
        const x = 150 + 132 * Math.sin(lon) * Math.cos(lat),
          y = 150 + 132 * Math.sin(lat);
        g.fillStyle = "#322239";
        g.fillRect(x - 3, y - 3, 6, 6);
        g.fillStyle = "#ffdb7d";
        g.fillRect(x - 2, y - 2, 4, 4);
      }
      readout.textContent =
        Math.abs((sky.lon * 360) / tau).toFixed(1) +
        "° " +
        (sky.lon >= 0 ? "E" : "W") +
        " · Solar time " +
        String(Math.floor(sky.hour * 24)).padStart(2, "0") +
        ":" +
        String(Math.floor(sky.hour * 1440) % 60).padStart(2, "0") +
        " · Tilt " +
        (o.tilt ?? 23.4) +
        "°";
    }
    setTimeout(paint, 120);
  }
  c.onpointerdown = (e) => {
    start = e.clientX;
    before = meridian;
    drag = true;
    c.setPointerCapture(e.pointerId);
  };
  c.onpointermove = (e) => {
    if (drag) {
      meridian = before - ((e.clientX - start) / c.clientWidth) * 0.65;
      dirty = true;
    }
  };
  c.onpointercancel = () => (drag = false);
  c.onpointerup = (e) => {
    drag = false;
    if (Math.abs(e.clientX - start) > 5) return;
    const r = c.getBoundingClientRect(),
      x = (((e.clientX - r.left) / r.width) * 300 - 150) / 132,
      y = (((e.clientY - r.top) / r.height) * 300 - 150) / 132;
    if (x * x + y * y <= 1) go(sample(x, y));
  };
  paint();
}
