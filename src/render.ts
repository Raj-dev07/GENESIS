// Pixi ships a no-code-generation fallback for strict script-src policies.
import "pixi.js/unsafe-eval";
import { GpuTimer } from "./diagnostics";
import { Application, Sprite, Texture, Rectangle } from "pixi.js";
import { atlas, chunk } from "./art";
import { brushDistance, hash, clamp, type Land } from "./world";
import { Camera } from "./camera";
export interface Scene {
  profiles: Record<number, import("./human").Profile>;
  plots: number[];
  spans: import("./bridges").Span[];
  sky: Uint8Array;
  speech?: [number, string][];
  time: number;
  season: number;
  weather: string;
  light: number;
  rides: number[];
  actors: Float32Array;
  builds: number[];
  fires?: Uint8Array;
  heat?: Uint8Array;
  zones?: number[];
}
export class View {
  app = new Application();
  cam: Camera;
  land!: Land;
  cache = new Map<number, Texture>();
  sprites: Sprite[] = [];
  textures: Record<string, Texture> = {};
  previous = new Map<number, { x: number; y: number; at: number }>();
  drawCalls: number | undefined;
  gpu?: GpuTimer;
  timing = false;
  private render = () => this.app.render();
  count = 0;
  visible = 0;
  season = -1;
  shake = 0;
  radius = 1;
  shape = 0;
  selected = -1;
  jumpAt = -Infinity;
  jumpGravity = 1;
  detail = 2;
  constructor(public canvas: HTMLCanvasElement) {
    this.cam = new Camera(canvas);
  }
  async init() {
    await this.app.init({
      canvas: this.canvas,
      preference: "webgl",
      autoStart: false,
      background: 0x195480,
      antialias: false,
      roundPixels: true,
    });
    // Count actual WebGL submissions when the browser permits instrumentation.
    const gl = (this.app.renderer as any).gl;
    if (gl) {
      if (gl.createQuery) this.gpu = new GpuTimer(gl);
      try {
        for (const name of [
          "drawElements",
          "drawArrays",
          "drawElementsInstanced",
          "drawArraysInstanced",
        ]) {
          const draw = gl[name]?.bind(gl);
          if (draw)
            gl[name] = (...args: unknown[]) => {
              this.drawCalls = (this.drawCalls ?? 0) + 1;
              return draw(...args);
            };
        }
        this.drawCalls = 0;
      } catch {
        this.drawCalls = undefined;
      }
    }
    const { image, ids } = atlas(),
      source = Texture.from(image).source;
    source.scaleMode = "nearest";
    for (const [name, i] of Object.entries(ids))
      this.textures[name] = new Texture({
        source,
        frame: new Rectangle((i % 16) * 32, (i >> 4) * 32, 32, 32),
      });
  }
  clear() {
    for (const t of this.cache.values()) t.destroy(true);
    this.cache.clear();
  }
  dirty(p: number) {
    let k = ((p % this.cam.n) >> 4) + 64 * ((p / this.cam.n) >> 4);
    this.cache.get(k)?.destroy(true);
    this.cache.delete(k);
  }
  draw(
    id: string | Texture,
    x: number,
    y: number,
    w: number,
    h = w,
    a = 1,
    tint = 0xffffff,
  ) {
    let s = this.sprites[this.count++];
    if (!s) {
      s = new Sprite();
      this.sprites.push(s);
      this.app.stage.addChild(s);
    }
    s.visible = true;
    s.texture = typeof id === "string" ? this.textures[id] : id;
    s.position.set(x, y);
    s.width = w;
    s.height = h;
    s.alpha = a;
    s.tint = tint;
  }
  frame(scene: Scene, t: number, dt: number, res: number) {
    const W = innerWidth,
      H = innerHeight,
      { cam, app, land } = this;
    cam.frame(dt);
    if (
      app.screen.width !== W ||
      app.screen.height !== H ||
      Math.abs(app.renderer.resolution - res) > 0.01
    )
      app.renderer.resize(W, H, res);
    if (this.season !== scene.season) {
      this.clear();
      this.season = scene.season;
    }
    const { n, z } = cam,
      ox = Math.round(W / 2 - cam.x * z + this.shake * Math.sin(t * 0.09)),
      oy = Math.round(H / 2 - cam.y * z + this.shake * Math.cos(t * 0.14));
    this.shake *= 0.9;
    const x0 = Math.max(0, Math.floor(-ox / z) - 2),
      x1 = Math.min(n, Math.ceil((W - ox) / z) + 2),
      y0 = Math.max(0, Math.floor(-oy / z) - 2),
      y1 = Math.min(n, Math.ceil((H - oy) / z) + 2);
    this.count = this.visible = 0;
    for (let y = y0 >> 4; y * 16 < y1; y++)
      for (let x = x0 >> 4; x * 16 < x1; x++) {
        const k = x + 64 * y;
        let tex = this.cache.get(k);
        if (!tex) {
          tex = Texture.from(chunk(land, n, x * 16, y * 16, this.season));
          tex.source.scaleMode = "nearest";
        } else this.cache.delete(k);
        this.cache.set(k, tex);
        this.visible++;
        this.draw(tex, ox + x * 16 * z, oy + y * 16 * z, 16 * z + 0.65);
      }
    while (this.cache.size > this.visible + 48) {
      const k = this.cache.keys().next().value!;
      this.cache.get(k)!.destroy(true);
      this.cache.delete(k);
    }
    const skySize = Math.sqrt(scene.sky.length),
      cells = skySize / n;
    const night = clamp(-scene.light),
      sun = scene.light * z * 0.23;
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const p = x + y * n,
          b = land.tiles[p],
          r = hash(p),
          X = ox + x * z,
          Y = oy + y * z,
          wave = Math.sin(t * 0.003 + 2 * x + y);
        if (z >= 7) {
          const atmosphere =
            scene.sky[Math.floor(y * cells) * skySize + Math.floor(x * cells)];
          const snow = atmosphere >> 4;
          if (snow && b >= 5 && b !== 13 && b !== 16 && r < snow / 13) {
            this.draw(
              "white",
              X,
              Y,
              z + 1,
              z + 1,
              0.26 + snow * 0.024,
              0xe8f6ff,
            );
          }
          if (b === 15 && night && p % 5 === 0) {
            this.draw("white", X, Y, 2, z * 0.58, 1, 0x513333);
            this.draw("glow", X - z, Y - z, z * 2, z * 2, night);
          }
          if (b < 5 && this.detail > 0) {
            if (r < 0.09)
              this.draw(
                "wave",
                X,
                Y + 0.22 * z,
                z,
                z * 0.34,
                0.36 + 0.32 * wave,
                0xffeeaa,
              );
            if (b === 4 && Math.abs(land.height[p + n] - land.height[p]) > 7)
              for (let l = 0; l < 3; l++)
                this.draw(
                  "wave",
                  X,
                  Y + (z * ((l + t / 420) % 3)) / 4,
                  z,
                  z * 0.47,
                  0.77,
                );
          }
          if (b < 5 && r < 0.19)
            this.draw(
              "wave",
              X + wave * z * 0.16,
              Y,
              z * 0.75,
              z * 0.5,
              0.39 + 0.29 * wave,
            );
          if (
            b === 7 ||
            b === 11 ||
            b === 13 ||
            (b === 12 && land.height[p] > 146)
          ) {
            if (b !== 7 && r < 0.48) continue;
            const w = z * (b === 7 ? 1 + r * 0.48 : 1.1 + hash(p + 313) * 1.25);
            this.draw("shade", X + sun, Y + 0.45 * z, z, z * 0.65);
            this.draw(
              b === 7
                ? r < 0.32
                  ? "pine" + Math.max(0, this.season - 1)
                  : "tree" + (this.season >= 2 ? this.season : r > 0.5 ? 1 : 0)
                : "peak" + (b === 11 ? 0 : b === 13 ? 1 : 2),
              X + wave * 0.6 + (r - 0.5) * z * 0.46,
              Y + z - w + (hash(p + 333) - 0.5) * z * 0.4,
              w,
              w,
            );
          } else if (
            (b === 6 || b === 9) &&
            r < 0.3 &&
            z > 14 &&
            this.detail > 0
          )
            this.draw("grass", X + wave, Y, z * 0.74);
        }
        if (scene.heat && (z >= 6 || !(x % 2 || y % 2))) {
          const q = scene.heat[p];
          if (q)
            this.draw(
              "white",
              X,
              Y,
              (z < 6 ? 2 : 1) * z + 1,
              (z < 6 ? 2 : 1) * z + 1,
              scene.zones?.length ? 0.28 : q / 360,
              scene.zones?.[q - 1] ?? 0xff5124,
            );
        }
        if (
          cam.painting &&
          brushDistance(
            x - (cam.hover % n),
            y - Math.floor(cam.hover / n),
            this.shape,
          ) <= this.radius
        )
          this.draw("white", X, Y, z, z, 0.4, 0x54ffff);
      }
    for (let i = 0; i < scene.plots.length; i += 2) {
      const p = scene.plots[i],
        x = p % n,
        y = Math.floor(p / n);
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1)
        this.draw(
          "plot" + scene.plots[i + 1],
          ox + x * z - z * 0.25,
          oy + y * z - z * 0.5,
          z * 1.5,
        );
    }
    for (const span of scene.spans) {
      for (const [i, p] of span.deck.entries()) {
        const vertical = Math.abs((span.deck[i + 1] ?? span.b) - p) > 1;
        const x = p % n,
          y = Math.floor(p / n);
        if (x < x0 || x > x1 || y < y0 || y > y1) continue;
        const X = ox + x * z,
          Y = oy + y * z;
        if (span.kind === "Ferry" && span.open) {
          if (
            i ===
            Math.floor((0.5 + 0.499 * Math.sin(t / 3000)) * span.deck.length)
          )
            this.draw("ride7", X, Y - z * 0.4, z * 1.3);
          continue;
        }
        const type = /Wood|Rope/.test(span.kind)
          ? 0
          : /Steel|Highway|Rail/.test(span.kind)
            ? 2
            : 1;
        if (i < span.progress * span.deck.length)
          this.draw("deck" + type + Number(vertical), X, Y, z, z);
        if (!span.open)
          this.draw("works", X, Y - z * 0.2 + Math.sin(t / 220) * 2, z, z);
      }
    }
    for (let j = 0; j < scene.builds.length; j += 4) {
      const p = scene.builds[j],
        x = p % n,
        y = (p / n) | 0;
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      const X = ox + x * z,
        Y = oy + y * z,
        i = scene.builds[j + 1],
        h = z * 1.7 * scene.builds[j + 3];
      this.draw("shade", X + sun - 0.3 * z, Y + 0.45 * z, 1.65 * z, z * 0.72);
      const variety = i === 0 && hash(p) < 0.44 ? 10 + (p % 2) : i;
      this.draw(
        i >= 10
          ? "facility" + i
          : "house" + scene.builds[j + 2] + "-" + variety,
        X - 0.35 * z,
        Y + z - h,
        z * 1.7,
        h,
      );
      if (night && i !== 1)
        this.draw("window", X - 0.35 * z, Y + z - h, z * 1.7, h, night);
      if ((i === 5 || i === 7) && this.detail)
        this.draw(
          "cloud",
          X + 0.54 * z,
          Y - z * (1.45 + (t % 2000) / 2000),
          z,
          z,
          0.48 * (1 - (t % 2000) / 2000),
          0x5b4861,
        );
    }
    if (this.previous.size > 2100)
      for (const [id, pos] of this.previous)
        if (t - pos.at > 2000) this.previous.delete(id);
    let markerX = 0,
      markerY = -100;
    const a = scene.actors;
    for (let j = 0; j < a.length; j += 8) {
      let x = a[j],
        y = a[j + 1],
        id = a[j + 2],
        k = a[j + 3];
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      let prior = this.previous.get(id);
      if (!prior) {
        prior = { x, y, at: t };
        this.previous.set(id, prior);
      }
      const ease =
        t - prior.at > 300 || Math.abs(x - prior.x) + Math.abs(y - prior.y) > 3
          ? 1
          : 1 - Math.exp(-dt / 54);
      prior.x += ease * (x - prior.x);
      prior.y += ease * (y - prior.y);
      prior.at = t;
      let X = ox + (prior.x + (hash(id) - 0.5) * 0.57) * z,
        Y = oy + (prior.y - hash(id + 13) * 0.26) * z,
        f = a[j + 4] ? Math.floor(t / 160 + id) % 2 : 0,
        w = z * (id < 0 ? 0.64 + f * 0.025 : 0.71 * a[j + 5]);
      if (z > 10) this.draw("shade", X - w / 2, Y - w * 0.24, w, w * 0.45);
      if (id === this.selected && t >= this.jumpAt) {
        const f = ((t - this.jumpAt) * Math.sqrt(this.jumpGravity)) / 420;
        if (f < 1) Y -= (z * 1.9 * f * (1 - f)) / this.jumpGravity;
      }
      this.draw(
        id < 0 ? "animal" + k : "person" + k + "-" + f,
        X - w / 2,
        Y - w - f,
        w,
        w,
      );
      const profile = scene.profiles[id];
      if (profile) {
        const color = [0x30213b, 0x854627, 0xffc654, 0xf2e4c6][profile.hair];
        const px = (x: number, y: number, b: number, h: number, c: number) =>
          this.draw(
            "white",
            X + ((x - 16) * w) / 32,
            Y + ((y - 32) * w) / 32 - f,
            (b * w) / 32,
            (h * w) / 32,
            1,
            c,
          );
        px(
          11,
          8,
          10,
          8,
          [0xefae69, 0x935437, 0xffd097, 0x673835][profile.skin],
        );
        px(10, 4, 12, 6, color);
        px(11, 5, 8, 1, 0xffe1ad);
        if (profile.style === 1) {
          px(9, 6, 3, 10, color);
          px(20, 6, 3, 10, color);
        }
        if (profile.style === 2) px(13, 0, 6, 5, color);
        px(13, 11, 2, 2, 0x21152d);
        px(18, 11, 2, 2, 0x21152d);
        px(14, 18, 4, 1, 0xfdf1dc);
        px(11, 22, 10, 2, 0x50374a);
        px(15, 22, 2, 2, 0xffbc62);
      }
      if (!profile && id > 0 && z > 33) {
        const hair = a[j + 6],
          eyes = a[j + 7];
        this.draw(
          "white",
          X - w * 0.18,
          Y - w * 0.87 - f,
          w * 0.36,
          w * 0.16,
          1,
          hair < 0.3 ? 0x30213b : hair < 0.7 ? 0x854627 : 0xffc654,
        );
        for (let side = 0; side < 2; side++)
          this.draw(
            "white",
            X + w * (-0.09 + side * 0.19),
            Y - w * 0.66 - f,
            w * 0.066,
            w * 0.069,
            1,
            eyes < 0.5 ? 0x203053 : 0x126153,
          );
      }
      if (this.selected === id) {
        markerX = X;
        markerY = Y - w - 25 + Math.sin(t / 190) * 2;
      }
    }
    for (let j = 0; j < scene.rides.length; j += 2) {
      const p = scene.rides[j],
        x = p % n,
        y = Math.floor(p / n);
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      if (night && this.detail && scene.rides[j + 1] > 1)
        this.draw(
          "glow",
          ox + (x + 0.55) * z,
          oy + (y - 0.35) * z,
          1.35 * z,
          1.25 * z,
          night * 0.87,
        );
      this.draw(
        "ride" + scene.rides[j + 1],
        ox + x * z,
        oy + y * z - z * 0.25,
        z * 1.24,
      );
    }
    if (markerY > -50) this.draw("pointer", markerX - 13, markerY, 26);
    const fire = scene.fires;
    if (fire?.length)
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const p = x + y * n;
          if (!(fire[p >> 3] & (1 << (p & 7)))) continue;
          const seed = hash(p + 377);
          if (z < 5 && seed > 0.38) continue;
          const X = ox + (x + 0.18 + hash(p + 7) * 0.65) * z,
            Y = oy + (y + 0.57 + hash(p + 35) * 0.38) * z;
          const w = z * (0.32 + 0.6 * seed),
            phase = t * 0.0017 + seed * 31;
          const h =
            w *
            (1.25 + 0.23 * Math.sin(phase * 9) + 0.14 * Math.sin(phase * 17));
          if (this.detail && z > 9)
            this.draw("glow", X - w, Y - w * 1.5, w * 2, w * 2, 0.64, 0xff953d);
          this.draw("fire", X - w * 0.5, Y - h, w, h);
          if (this.detail && z > 12 && seed > 0.55)
            this.draw("fire", X + w * 0.15, Y - h * 0.67, w * 0.52, h * 0.74);
          const puff = phase % 1;
          if (z >= 5 && seed > 0.24)
            this.draw(
              "cloud",
              X + z * (puff * 0.64 - 0.35),
              Y - h * 0.76 - z * puff * 1.72,
              w * (1 + puff),
              w * (1 + puff),
              0.52 * (1 - puff),
              0x514554,
            );
        }
    const fog =
      scene.sky[
        Math.min(skySize - 1, Math.floor(cam.y * cells)) * skySize +
          Math.min(skySize - 1, Math.floor(cam.x * cells))
      ] & 15;
    if (fog && this.detail)
      this.draw("white", 0, 0, W, H, fog * 0.018, 0xbac9d5);
    if (night) this.draw("white", 0, 0, W, H, night * 0.47, 0x101451);
    if (Math.abs(scene.light) < 0.27)
      this.draw(
        "white",
        0,
        0,
        W,
        H,
        (0.27 - Math.abs(scene.light)) * 0.6,
        0xff7722,
      );
    if (this.detail && Math.abs(scene.light) < 0.38) {
      for (let i = 0; i < 12; i++)
        this.draw(
          "white",
          0,
          (i * H) / 12,
          W,
          H / 12 + 1,
          ((0.38 - Math.abs(scene.light)) * (12 - i)) / 24,
          0xff9579,
        );
    }
    if (this.detail)
      for (let j = 0; j < this.detail * 3; j++) {
        const x =
            ((hash(j) * W + t / 65 - 2 * cam.x + 20000) % (W + 300)) - 300,
          y = hash(j + 11) * H;
        this.draw("cloud", x + 32, y + 80, 250, 130, 0.085, 0x101337);
        this.draw("cloud", x, y, 250, 130, 0.15);
        this.draw("cloud", x + 32, y - 9, 162, 117, 0.1);
        if (scene.weather === "Rain")
          this.draw("cloud", x - 70, y, 430, 190, 0.18, 0xd2deef);
      }
    if (["Rain", "Snow", "Thunderstorm"].includes(scene.weather)) {
      const snow = scene.weather === "Snow";
      for (let j = 0; j < (this.detail + 1) * 55; j++)
        this.draw(
          "white",
          (hash(j) * W + t / 24) % W,
          (hash(201 + j) * H + t / (snow ? 14 : 2)) % H,
          2,
          snow ? 2 : 11,
          0.55,
        );
      if (!snow)
        for (let j = 0; j < this.detail * 10; j++)
          this.draw(
            "wave",
            hash(j) * W,
            hash(j + 100) * H,
            12,
            7,
            0.32 + 0.31 * Math.sin(t / 95 + j),
          );
      if (scene.weather === "Thunderstorm" && t % 3200 < 95)
        this.draw("white", 0, 0, W, H, 0.34);
    }
    for (
      let j = this.count;
      j < this.sprites.length && this.sprites[j].visible;
      j++
    )
      this.sprites[j].visible = false;
    // Reclaim peak-only sprites gradually to avoid a long frame after zooming.
    const floor = Math.max(2048, this.count * 2);
    for (let j = 0; j < 64 && this.sprites.length > floor; j++)
      this.sprites.pop()!.destroy();
    if (this.drawCalls !== undefined) this.drawCalls = 0;
    if (this.gpu) this.gpu.draw(t, this.timing, this.render);
    else this.render();
  }
}
