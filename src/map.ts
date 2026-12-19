import { palette } from "./world";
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
  for (let j = 0; j < 384; j++)
    for (let i = 0; i < 384; i++) {
      g.fillStyle =
        palette[view.land.tiles[Math.floor(j / k) * n + Math.floor(i / k)]];
      g.fillRect(i, j, 1, 1);
    }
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
      Math.floor((n * (e.clientX - r.left)) / r.width) +
        n * Math.floor((n * (e.clientY - r.top)) / r.height),
    );
  };
}
