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
