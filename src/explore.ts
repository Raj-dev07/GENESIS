import {
  BoxGeometry,
  Color,
  ConeGeometry,
  DirectionalLight,
  Fog,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
  type BufferGeometry,
} from "three";
import { clamp, hash, palette } from "./world";
import type { Scene as Snapshot, View } from "./render";

// Refill a bounded local mesh stream. Everything is in simulation tile units,
// with positive Z pointing south. No geometry from distant towns is retained.
class Batch {
  mesh: InstancedMesh;
  m = new Matrix4();
  color = new Color();
  constructor(
    scene: Scene,
    geometry: BufferGeometry,
    material: MeshLambertMaterial,
    private limit: number,
  ) {
    this.mesh = new InstancedMesh(geometry, material, limit);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }
  put(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: number,
    shade = 1,
  ) {
    const i = this.mesh.count;
    if (i >= this.limit) return;
    this.mesh.setMatrixAt(
      i,
      this.m.makeScale(w, h, d).setPosition(x, y + h * 0.5, z),
    );
    this.mesh.setColorAt(i, this.color.setHex(tint).multiplyScalar(shade));
    this.mesh.count++;
  }
  flush() {
    const m = this.mesh;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
const ground = palette.map((s) => parseInt(s.slice(1), 16));
const roof = [0xb54e3d, 0x367380, 0x505178, 0xb56a3b, 0x3b617d];
const shirts = [0xe96c50, 0x37b6ad, 0xfab642, 0xa88ce3, 0xf6edcf, 0x417a61];
const skin = [0xd4945a, 0x915437, 0xf0ba87, 0x693e32];
const hair = [0x252438, 0x6b3924, 0xca903b, 0x9c999f];
export class Explore {
  private renderer = new WebGLRenderer({
    alpha: false,
    antialias: false,
    preserveDrawingBuffer: true,
  });
  canvas = this.renderer.domElement;
  private scene = new Scene();
  private camera = new PerspectiveCamera(62, 1, 0.035, 35);
  private sky = new Color();
  private sun = new DirectionalLight(0xffefd0, 1.7);
  private fill = new HemisphereLight(0xd3ecff, 0xb0a689, 1.6);
  private material = new MeshLambertMaterial({ flatShading: true });
  private box = new Batch(this.scene, new BoxGeometry(), this.material, 12500);
  private cone = new Batch(
    this.scene,
    new ConeGeometry(0.705, 1, 4, 1, false, Math.PI / 4),
    this.material,
    3000,
  );
  private theta = -Math.PI / 2;
  private pitch = 0;
  private x = NaN;
  private z = NaN;
  private last = 0;
  constructor(readonly third: boolean) {
    this.canvas.id = "street";
    this.canvas.dataset.renderer = "mesh";
    document.querySelector("#world")!.after(this.canvas);
    this.scene.background = this.sky;
    this.scene.fog = new Fog(0xb2dbed, 6, 17);
    this.scene.add(this.sun, this.fill);
    let x = 0,
      y = 0;
    this.canvas.onpointerdown = (e) => {
      x = e.clientX;
      y = e.clientY;
      this.canvas.setPointerCapture(e.pointerId);
    };
    this.canvas.onpointermove = (e) => {
      if (!this.canvas.hasPointerCapture(e.pointerId)) return;
      this.theta -= ((e.clientX - x) * Math.PI) / innerWidth;
      this.pitch = clamp(
        this.pitch + ((e.clientY - y) * 2) / innerHeight,
        -0.6,
        0.45,
      );
      x = e.clientX;
      y = e.clientY;
    };
  }
  rotate(amount: number) {
    this.theta += amount;
  }
  direction(dx: number, dy: number) {
    const c = Math.cos(this.theta),
      s = Math.sin(this.theta),
      x = -dy * c - dx * s,
      z = -dy * s + dx * c;
    return Math.abs(x) > Math.abs(z)
      ? { dx: Math.sign(x), dy: 0 }
      : { dx: 0, dy: Math.sign(z) };
  }
  stats() {
    return (
      "3D · " +
      (this.box.mesh.count + this.cone.mesh.count) +
      " instances · " +
      this.renderer.info.render.calls +
      " draws"
    );
  }
  close() {
    this.box.dispose();
    this.cone.dispose();
    this.material.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
  frame(view: View, state: Snapshot, ms: number, p: number, id: number) {
    const ease = 1 - Math.exp(-(ms - this.last) / 85);
    this.last = ms;
    const n = view.cam.n,
      land = view.land,
      a = state.actors,
      detail = view.detail,
      radius = [7, 9, 11, 13, 15][detail] ?? 12,
      r = Math.min(
        1,
        (310 + 105 * detail) / Math.max(1, Math.min(innerWidth, innerHeight)),
      );
    if (
      this.canvas.width !== Math.floor(innerWidth * r) ||
      this.canvas.height !== Math.floor(innerHeight * r)
    ) {
      this.renderer.setSize(innerWidth * r, innerHeight * r, false);
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.fov = this.camera.aspect < 0.75 ? 78 : 60;
      this.camera.updateProjectionMatrix();
    }
    const ix = p % n,
      iz = Math.floor(p / n),
      tx = ix + 0.5,
      tz = iz + 0.5;
    if (!(Math.hypot(this.x - tx, this.z - tz) < 3)) {
      this.x = tx;
      this.z = tz;
    }
    this.x += (tx - this.x) * ease;
    this.z += (tz - this.z) * ease;
    const c = Math.cos(this.theta),
      s = Math.sin(this.theta),
      back = this.third ? 2.05 : 0;
    const level = (q: number) =>
      land.tiles[q] < 5
        ? -0.13
        : land.tiles[q] === 16
          ? 0
          : Math.round((land.height[q] - 100) / 10) * 0.047;
    const base = level(p),
      ey = this.third ? 1.45 : 0.56;
    this.camera.position.set(this.x - back * c, base + ey, this.z - back * s);
    this.camera.lookAt(
      this.x + c,
      base + (this.third ? 0.32 : 0.51) + this.pitch * (back + 1),
      this.z + s,
    );
    const light = clamp(0.27 + state.light * 0.82, 0.1, 1),
      night = light < 0.42,
      wet = state.weather === "Rain" || state.weather === "Thunderstorm";
    this.sky.setHex(wet ? 0x90a4b8 : 0x96d9fc).multiplyScalar(light);
    const fog = this.scene.fog as Fog;
    fog.color.copy(this.sky);
    fog.near = radius * (wet ? 0.15 : 0.43);
    fog.far = radius * 0.97;
    this.sun.position.set(Math.cos(state.time * 0.03) * 7, 8, 4);
    this.sun.intensity = light * (wet ? 0.65 : 1.82);
    this.fill.intensity = 0.61 + light * 1.15;
    this.box.mesh.count = this.cone.mesh.count = 0;
    const box = this.box.put.bind(this.box),
      cone = this.cone.put.bind(this.cone);
    const visible = (x: number, z: number) => {
      const u = x - this.x,
        v = z - this.z;
      return u * u + v * v < radius * radius && u * c + v * s > -back - 1;
    };
    for (
      let j = Math.max(0, iz - radius);
      j <= Math.min(n - 1, iz + radius);
      j++
    )
      for (
        let i = Math.max(0, ix - radius);
        i <= Math.min(n - 1, ix + radius);
        i++
      ) {
        const x = i + 0.5,
          z = j + 0.5;
        if (!visible(x, z)) continue;
        const q = j * n + i,
          k = land.tiles[q],
          rand = hash(q),
          y = level(q);
        const near = Math.abs(x - tx) + Math.abs(z - tz) < radius * 0.75;
        const col =
          state.season === 3 && [6, 7, 8].includes(k) ? 0xcadfdd : ground[k];
        box(x, -1, z, 1, 1 + y, 1, col, 0.82 + rand * 0.24);
        if (k < 5) {
          box(
            x,
            y + 0.005,
            z + 0.27 * Math.sin(ms * 0.001 + q),
            0.2 + rand * 0.26,
            0.008,
            0.032,
            0x99ebed,
          );
        } else if (k === 16) {
          const vertical =
            land.tiles[q - 1] !== 16 &&
            land.tiles[q + 1] !== 16 &&
            land.tiles[q - 1] < 5;
          for (const side of [-0.43, 0.43]) {
            box(
              x + (vertical ? side : 0),
              y,
              z + (vertical ? 0 : side),
              0.07,
              0.28,
              0.07,
              0x543528,
            );
            box(
              x + (vertical ? side : 0),
              y + 0.2,
              z + (vertical ? 0 : side),
              vertical ? 0.06 : 1,
              0.06,
              vertical ? 1 : 0.06,
              0xc08a53,
            );
          }
        } else if (k === 15 && near) {
          for (let l = 0; l < 4; l++)
            box(
              x + ((l % 2) - 0.5) * 0.48,
              y,
              z + (Math.floor(l / 2) - 0.5) * 0.48,
              0.46,
              0.009,
              0.455,
              0xcdab7e,
              0.8 + 0.25 * hash(q + l),
            );
        } else if (k === 7 && q !== p) {
          if (
            this.third &&
            Math.hypot(x - this.camera.position.x, z - this.camera.position.z) <
              1.25
          )
            continue;
          const h = 0.85 + rand * 0.7;
          box(x, y, z, 0.83, 0.012, 0.8, 0x497d49);
          box(x, y, z, 0.17, 0.47, 0.17, 0x714431);
          const top =
            state.season === 2
              ? 0xde8236
              : state.season === 3
                ? 0xd7eee9
                : 0x68b457;
          cone(x, y + 0.24, z, 0.96, h * 0.72, 0.96, 0x1d6450);
          cone(x, y + 0.45, z, 0.81, h * 0.66, 0.81, 0x31865b);
          cone(
            x + 0.025 * Math.sin(ms * 0.002 + q),
            y + 0.72,
            z,
            0.57,
            h * 0.52,
            0.57,
            top,
          );
        } else if ([11, 12, 13].includes(k) && p !== q) {
          cone(x, y, z, 1.3, 1.6 + rand, 1.3, 0x77717a);
          cone(
            x,
            y + 1 + rand * 0.7,
            z,
            0.52,
            0.62 + rand * 0.3,
            0.52,
            k === 13 ? 0xef5a32 : 0xf3f0e1,
          );
        } else if (k === 8) {
          for (let m = -1; m <= 1; m++)
            box(x + m * 0.29, y, z, 0.16, 0.16, 0.9, 0xe2b94a);
        } else if (near && detail && k === 6) {
          for (let l = 0; l < 3; l++)
            box(
              x + hash(q + l) * 0.8 - 0.4,
              y,
              z + rand * 0.8 - 0.4,
              0.032,
              0.05 + 0.067 * rand,
              0.035,
              l || rand > 0.22 ? 0x65a639 : 0xffe696,
            );
        }
        if (k === 15 && near && q % 7 === 0) {
          box(x - 0.41, y, z - 0.36, 0.045, 0.81, 0.045, 0x40454d);
          box(
            x - 0.41,
            y + 0.8,
            z - 0.36,
            0.14,
            0.16,
            0.14,
            0xffce68,
            night ? 4 : 1.2,
          );
          cone(x - 0.41, y + 0.96, z - 0.36, 0.22, 0.1, 0.22, 0x394055);
        }
        if ((state.fires?.[q >> 3] ?? 0) & (1 << (q & 7)))
          cone(
            x,
            y,
            z,
            0.63,
            0.9 + 0.2 * Math.sin(q + ms * 0.012),
            0.56,
            0xff7c28,
            2,
          );
      }
    if (detail > 0) {
      for (let j = 0; j < 12; j++) {
        const x = this.x + radius * 0.71 * Math.cos(j * 2.4 + ms * 0.000012),
          z = this.z + radius * 0.71 * Math.sin(j * 2.4 + ms * 0.000012);
        const y = 2.25 + 2 * hash(j);
        for (let k = 0; k < 5; k++)
          box(
            x + 0.53 * k,
            y,
            z,
            0.85,
            0.18 + 0.46 * hash(j * 7 + k),
            0.89,
            wet ? 0xabb4bf : 0xfffcf0,
            1.25,
          );
      }
      if (wet || state.weather === "Snow")
        for (let j = 0; j < 120 * detail; j++) {
          const d = wet ? 0.012 : 0.03;
          box(
            this.x + hash(j) * 8 - 4,
            base + 3 - ((ms * (wet ? 0.006 : 0.001) + hash(j + 21) * 3) % 3),
            this.z + hash(1213 + j) * 8 - 4,
            d,
            wet ? 0.13 : d,
            d,
            0xddf5ff,
          );
        }
    }
    const builds = state.builds;
    for (let i = 0; i < builds.length; i += 4) {
      const q = builds[i],
        x = (q % n) + 0.5,
        z = Math.floor(q / n) + 0.5;
      if (!visible(x, z) || p === q) continue;
      const u = (x - tx) * c + (z - tz) * s;
      if (
        this.third &&
        u < 0 &&
        u > -back - 0.6 &&
        Math.abs((x - tx) * s - (z - tz) * c) < 0.72
      )
        continue;
      const kind = builds[i + 1],
        era = builds[i + 2],
        tower = kind === 8 || kind === 18,
        floors = tower
          ? 4 + Math.floor(hash(q) * 4)
          : era > 4 && kind !== 1
            ? 2
            : 1,
        step = 0.77 * builds[i + 3],
        h = floors * step,
        y = level(q),
        wall = [0xffe1ac, 0xe6bf90, 0xffefcf, 0xcbdade][q % 4],
        trim = tower ? 0x344f69 : 0x765044,
        top = roof[(q + era) % roof.length],
        glass = night ? 0xffcb62 : tower ? 0x4487ac : 0x495b74;
      box(x, y, z, 1, 0.03, 1, 0x574b45);
      box(x, y + 0.02, z, 0.89, h, 0.89, tower ? trim : wall);
      for (let j = 0; j < floors; j++) {
        box(x, y + j * step, z, 0.94, 0.064, 0.94, trim);
        for (let f = -1; f <= 1; f += 2) {
          for (let side = -1; side <= 1; side += 2) {
            box(
              x + side * 0.26,
              y + (j + 0.39) * step,
              z + f * 0.45,
              0.19,
              step * 0.34,
              0.035,
              glass,
              night ? 3 : 1,
            );
            box(
              x + f * 0.45,
              y + (j + 0.39) * step,
              z + side * 0.24,
              0.035,
              step * 0.34,
              0.19,
              glass,
              night ? 3 : 1,
            );
          }
          if (detail > 0 && Math.hypot(x - tx, z - tz) < 7) {
            box(
              x,
              y + (j + 0.33) * step,
              z + f * 0.462,
              0.85,
              0.026,
              0.06,
              trim,
            );
            for (const sign of [-0.26, 0.26]) {
              box(
                x + sign,
                y + (j + 0.38) * step,
                z + f * 0.473,
                0.015,
                0.35 * step,
                0.015,
                trim,
              );
              box(
                x + sign,
                y + (j + 0.55) * step,
                z + f * 0.474,
                0.2,
                0.015,
                0.015,
                trim,
              );
            }
          }
          if (j === 0) {
            box(x, y, z + 0.449 * f, 0.215, step * 0.62, 0.049, 0x604238);
            box(x, y + step * 0.63, z + 0.48 * f, 0.32, 0.04, 0.12, top);
            box(
              x + 0.067,
              y + step * 0.26,
              z + 0.48 * f,
              0.03,
              0.03,
              0.02,
              0xeeb957,
            );
          }
        }
      }
      box(x, y + h, z, 1.05, 0.07, 1.05, top);
      if (!tower && detail && Math.hypot(x - tx, z - tz) < 6) {
        for (const sign of [-1, 1])
          box(x + sign * 0.42, y, z, 0.07, h, 0.921, trim);
        if (kind === 0)
          for (const sign of [-1, 1])
            box(x + sign * 0.31, y, z + 0.47, 0.24, 0.14, 0.16, 0x55824c);
      }
      if (!tower) {
        cone(x, y + h + 0.06, z, 1.12, 0.44, 1.12, top, 1.18);
        box(x + 0.27, y + h + 0.1, z - 0.23, 0.13, 0.32, 0.12, trim);
      } else box(x, y + h, z, 0.62, 0.18, 0.47, 0x869eac);
      if (kind === 4) {
        box(x, y + h + 0.24, z + 0.43, 0.1, 0.32, 0.05, 0xc32e45);
        box(x, y + h + 0.35, z + 0.43, 0.32, 0.1, 0.05, 0xc32e45);
      }
    }
    for (let i = 0; i < state.rides.length; i += 2) {
      const q = state.rides[i],
        x = (q % n) + 0.5,
        z = Math.floor(q / n) + 0.5,
        y = level(q);
      if (!visible(x, z)) continue;
      box(x, y + 0.08, z, 0.8, 0.2, 0.39, shirts[q % 6]);
      box(x, y + 0.28, z, 0.46, 0.16, 0.36, 0x376383);
      for (const d of [-0.24, 0.24])
        box(x + d, y, z, 0.15, 0.15, 0.45, 0x222435);
      box(x + 0.4, y + 0.14, z, 0.04, 0.07, 0.28, 0xffedac, night ? 4 : 1);
    }
    for (let i = 0; i < a.length; i += 8) {
      const uid = a[i + 2],
        hero = uid === id;
      if (!uid || (hero && !this.third)) continue;
      const x = hero ? this.x : a[i] + 0.52 * (hash(uid) - 0.5),
        z = hero ? this.z : a[i + 1] - 0.42 + 0.52 * (hash(uid + 3) - 0.5);
      if (
        !visible(x, z) ||
        (!hero && Math.hypot(x - this.x, z - this.z) < 0.37)
      )
        continue;
      const q = Math.floor(x) + n * Math.floor(z),
        y = level(q);
      if (uid < 0) {
        box(x, y + 0.07, z, 0.31, 0.155, 0.14, 0xae7044);
        box(x + 0.13, y + 0.2, z, 0.115, 0.13, 0.13, 0x865331);
        continue;
      }
      const h = a[i + 5],
        profile = state.profiles[uid],
        shirt = shirts[profile?.shirt ?? a[i + 3] % 6],
        walk = a[i + 4] ? 0.06 * Math.sin(ms * 0.021) : 0;
      box(x, y + 0.01, z, 0.35, 0.012, 0.25, 0x46534b, 0.67);
      for (const d of [-1, 1]) {
        box(x + d * 0.052, y, z + walk * d, 0.087, 0.2 * h, 0.09, 0x303555);
        box(
          x + d * 0.127,
          y + 0.24 * h,
          z - walk * d,
          0.05,
          0.14 * h,
          0.08,
          shirt,
        );
      }
      box(x, y + 0.18 * h, z, 0.2, 0.23 * h, 0.14, shirt);
      box(
        x,
        y + 0.41 * h,
        z,
        0.211,
        0.187 * h,
        0.19,
        skin[profile?.skin ?? uid % 4],
      );
      if (!hero) {
        for (const side of [-1, 1])
          box(
            x + 0.046 * side,
            y + 0.495 * h,
            z + 0.097,
            0.025,
            0.031,
            0.012,
            0x272236,
          );
        box(
          x,
          y + 0.425 * h,
          z - 0.09,
          0.2,
          0.139 * h,
          0.021,
          hair[profile?.hair ?? uid % 4],
        );
      } else box(x, y + 0.213 * h, z + 0.093, 0.16, 0.175 * h, 0.079, 0x895630);
      box(
        x,
        y + 0.555 * h,
        z,
        0.226,
        0.082 * h,
        0.205,
        hair[profile?.hair ?? uid % 4],
      );
    }
    this.box.flush();
    this.cone.flush();
    this.renderer.render(this.scene, this.camera);
  }
}
