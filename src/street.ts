import { atlas } from "./art";
import type { Scene, View } from "./render";
import { clamp, hash, palette } from "./world";

const colors = palette.map((s) => parseInt(s.slice(1), 16));
// A short perspective frustum over the simulation's tile field. Depth sorted
// atlas billboards share their asset IDs with the top-down renderer.
export class Street {
  readonly canvas = document.createElement("canvas");
  private g = this.canvas.getContext("2d", { alpha: false })!;
  private image?: ImageData;
  private sheet = atlas();
  private theta = -Math.PI / 2;
  private lastX = 0;
  private eyeX = NaN;
  private eyeY = NaN;
  private last = 0;
  constructor(readonly third: boolean) {
    this.canvas.id = "street";
    document.querySelector("#world")!.after(this.canvas);
    this.canvas.onpointerdown = (e) => {
      this.lastX = e.clientX;
      this.canvas.setPointerCapture(e.pointerId);
    };
    this.canvas.onpointermove = (e) => {
      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.theta -= ((e.clientX - this.lastX) * Math.PI) / innerWidth;
        this.lastX = e.clientX;
      }
    };
  }
  rotate(amount: number) {
    this.theta += amount;
  }
  direction(dx: number, dy: number) {
    const c = Math.cos(this.theta),
      s = Math.sin(this.theta),
      x = -dy * c - dx * s,
      y = -dy * s + dx * c;
    return Math.abs(x) > Math.abs(y)
      ? { dx: Math.sign(x), dy: 0 }
      : { dx: 0, dy: Math.sign(y) };
  }
  close() {
    this.canvas.remove();
    this.canvas.width = this.canvas.height = 0;
  }
  frame(view: View, scene: Scene, t: number, p: number, id: number) {
    if (t - this.last < 32) return;
    const n = view.cam.n,
      g = this.g,
      land = view.land;
    const w = Math.round(
        (view.detail ? 364 : 240) * Math.min(1, innerWidth / innerHeight),
      ),
      h = Math.round((w * innerHeight) / innerWidth);
    if (this.image?.width !== w || this.image.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      g.imageSmoothingEnabled = false;
      this.image = g.createImageData(w, h);
    }
    const x = (p % n) + 0.5,
      y = Math.floor(p / n) + 0.5;
    const ease = 1 - Math.exp(-(t - this.last) / 62);
    this.last = t;
    if (!(Math.hypot(this.eyeX - x, this.eyeY - y) < 3)) {
      this.eyeX = x;
      this.eyeY = y;
    }
    this.eyeX += (x - this.eyeX) * ease;
    this.eyeY += (y - this.eyeY) * ease;
    const c = Math.cos(this.theta),
      s = Math.sin(this.theta),
      back = this.third ? 2.8 : 0,
      ox = this.eyeX - back * c,
      oy = this.eyeY - back * s,
      f = Math.sqrt(w * h) * 0.8,
      eye = this.third ? 1.34 : 0.68,
      horizon = Math.floor(h * (this.third ? 0.32 : 0.43)),
      light = clamp(0.38 + scene.light * 0.68, 0.17, 1),
      buf = this.image.data;
    for (let j = 0; j < h; j++) {
      const d = (eye * f) / (j - horizon || 0.1),
        fog = clamp((d - 6) / 14);
      for (let i = 0; i < w; i++) {
        const k = (i + j * w) * 4;
        let red = 68 + (136 * j) / horizon,
          green = 156 + (74 * j) / horizon,
          blue = 209 + (33 * j) / horizon;
        if (j > horizon) {
          const right = ((i - w * 0.5) * d) / f,
            xx = ox + d * c - right * s,
            yy = oy + d * s + right * c;
          const q = Math.floor(xx) + n * Math.floor(yy),
            b = xx < 0 || xx >= n || yy < 0 || yy >= n ? 0 : land.tiles[q];
          const color = colors[b],
            grain = hash(Math.floor(xx * 8) + 8191 * Math.floor(yy * 8));
          const shade =
            0.85 +
            grain * 0.13 +
            (b < 5 ? 0.14 * Math.sin(t * 0.002 + yy * 9 + xx) : hash(q) * 0.11);
          red = (color >> 16) * shade * (1 - fog) + 202 * fog;
          green = ((color >> 8) & 255) * shade * (1 - fog) + 226 * fog;
          blue = (color & 255) * shade * (1 - fog) + 245 * fog;
        }
        buf[k] = red * light;
        buf[k + 1] = green * light;
        buf[k + 2] = blue * light + 25 * (1 - light);
        buf[k + 3] = 255;
      }
    }
    g.putImageData(this.image, 0, 0);
    const cloud = this.sheet.ids.cloud;
    for (let k = 0; k < 6; k++) {
      const span = w * 1.75,
        x =
          (((hash(k + 1) * span + t * 0.0015 + (this.theta * span) / Math.PI) %
            span) +
            span) %
          span;
      g.globalAlpha = 0.23 * light;
      g.drawImage(
        this.sheet.image,
        (cloud % 16) * 32,
        (cloud >> 4) * 32,
        32,
        32,
        x - w * 0.55,
        h * (0.02 + hash(k) * 0.26),
        w * 0.52,
        h * 0.14,
      );
    }
    g.globalAlpha = 1;
    const queue: {
      hero: boolean;
      z: number;
      x: number;
      y: number;
      w: number;
      h: number;
      key: string;
    }[] = [];
    const add = (
      x: number,
      y: number,
      key: string,
      size: number,
      scale = 1,
      hero = false,
    ) => {
      const a = x - ox,
        b = y - oy,
        z = c * a + s * b;
      if (z < 0.37 || z > 18 || (this.third && z < back - 0.48)) return;
      const center = w * 0.5 + (f * (b * c - a * s)) / z,
        d = (size * f) / z;
      if (center + d * 0.5 < 0 || center - d * 0.5 > w) return;
      queue.push({
        hero,
        key,
        x: center - d * 0.5,
        y: horizon + (eye * f) / z - d * scale,
        w: d,
        h: d * scale,
        z,
      });
    };
    for (
      let j = Math.max(0, Math.floor(oy) - 18);
      j <= Math.min(n - 1, oy + 18);
      j++
    )
      for (
        let i = Math.max(0, Math.floor(ox) - 18);
        i <= Math.min(n - 1, ox + 18);
        i++
      ) {
        const q = j * n + i,
          tile = land.tiles[q];
        if (tile === 7)
          add(
            i + 0.5,
            j + 0.5,
            "tree" + (scene.season > 1 ? scene.season : q % 2),
            1.4 + hash(q),
          );
        else if ([11, 12, 13].includes(tile))
          add(
            i + 0.5,
            j + 0.5,
            "peak" + (tile === 11 ? 0 : tile === 13 ? 1 : 2),
            2 + land.height[q] / 100,
          );
        else if (tile === 6 && hash(q) < 0.3)
          add(i + 0.5, j + 0.5, "grass", 0.32);
        if ((scene.fires?.[q >> 3] ?? 0) & (1 << (q & 7)))
          add(i + 0.48, j + 0.48, "fire", 0.85 + 0.12 * Math.sin(t * 0.01 + q));
      }
    for (let j = 0; j < scene.builds.length; j += 4) {
      const q = scene.builds[j],
        type = scene.builds[j + 1];
      add(
        (q % n) + 0.5,
        Math.floor(q / n) + 0.5,
        type >= 10
          ? "facility" + type
          : "house" + scene.builds[j + 2] + "-" + type,
        1.8,
        scene.builds[j + 3],
      );
    }
    for (let j = 0; j < scene.rides.length; j += 2) {
      const q = scene.rides[j];
      add(
        (q % n) + 0.5,
        Math.floor(q / n) + 0.5,
        "ride" + scene.rides[j + 1],
        1.25,
      );
    }
    const a = scene.actors;
    for (let j = 0; j < a.length; j += 8) {
      const uid = a[j + 2],
        me = uid === id;
      if (me && !this.third) continue;
      add(
        me ? this.eyeX : a[j] + (hash(uid) - 0.5) * 0.64,
        me ? this.eyeY : a[j + 1] - 0.42 + (hash(42 + uid) - 0.5) * 0.64,
        uid < 0
          ? "animal" + a[j + 3]
          : "person" +
              a[j + 3] +
              "-" +
              (a[j + 4] ? Math.floor(t / 160) % 2 : 0),
        uid < 0 ? 0.58 : 0.81 * a[j + 5],
        1,
        me,
      );
    }
    queue.sort((a, b) => Number(a.hero) - Number(b.hero) || b.z - a.z);
    for (const item of queue) {
      const idx = this.sheet.ids[item.key];
      if (idx === undefined) continue;
      g.globalAlpha = clamp((18 - item.z) / 11);
      if (item.key !== "fire") {
        const shade = this.sheet.ids.shade;
        g.drawImage(
          this.sheet.image,
          (shade % 16) * 32,
          (shade >> 4) * 32,
          32,
          32,
          item.x,
          item.y + item.h * 0.84,
          item.w,
          item.h * 0.26,
        );
      }
      g.drawImage(
        this.sheet.image,
        (idx % 16) * 32,
        (idx >> 4) * 32,
        32,
        32,
        item.x,
        item.y,
        item.w,
        item.h,
      );
    }
    const hero = queue.at(-1);
    if (hero?.hero) {
      const marker = this.sheet.ids.pointer;
      g.drawImage(
        this.sheet.image,
        (marker % 16) * 32,
        (marker >> 4) * 32,
        32,
        32,
        hero.x + hero.w * 0.32,
        hero.y - hero.w * 0.32,
        hero.w * 0.36,
        hero.w * 0.36,
      );
    }
    g.globalAlpha = 1 - light;
    g.fillStyle = "#03093599";
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 1;
  }
}
