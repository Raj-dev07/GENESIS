import { clamp } from "./world";
export class Camera {
  x = 64;
  y = 64;
  z = 28;
  target = 28;
  n = 128;
  vx = 0;
  vy = 0;
  tap = (p: number, long = false) => {};
  paint = (p: number) => {};
  painting = false;
  drag = () => {};
  point(x: number, y: number) {
    return (
      Math.floor(clamp(this.x + (x - innerWidth / 2) / this.z, 0, this.n - 1)) +
      this.n *
        Math.floor(
          clamp(this.y + (y - innerHeight / 2) / this.z, 0, this.n - 1),
        )
    );
  }
  zoom(f: number) {
    this.target = clamp(
      this.target * f,
      Math.max(3, (Math.max(innerWidth, innerHeight) / this.n) * 0.82),
      85,
    );
  }
  frame(dt: number) {
    const a = Math.exp(-dt / 140);
    this.z += (this.target - this.z) * (1 - a);
    this.x = clamp(this.x + this.vx * dt, 0, this.n);
    this.y = clamp(this.y + this.vy * dt, 0, this.n);
    this.vx *= a;
    this.vy *= a;
  }
  move(x: number, y: number) {
    this.vx = this.vy = 0;
    this.x = x;
    this.y = y;
  }
  hover = -1;
  constructor(c: HTMLCanvasElement) {
    c.style.cssText =
      "position:fixed;inset:0;width:100%;height:100%;touch-action:none";
    let pts = new Map<number, PointerEvent>(),
      pinched = false,
      moved = false,
      timer = 0,
      origin: PointerEvent;
    function dist() {
      const [a, b] = pts.values();
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    }
    c.oncontextmenu = (e) => e.preventDefault();
    c.onwheel = (e) => {
      e.preventDefault();
      this.zoom(Math.exp(-e.deltaY * 0.0015));
    };
    c.onpointerdown = (e) => {
      try {
        c.setPointerCapture(e.pointerId);
      } catch {
        /* The pointer may already have been released. */
      }
      pts.set(e.pointerId, e);
      this.vx = this.vy = 0;
      origin = e;
      pinched = moved = pts.size > 1;
      clearTimeout(timer);
      this.hover = this.point(e.clientX, e.clientY);
      if (!moved)
        timer = window.setTimeout(() => {
          moved = true;
          this.tap(this.hover, true);
        }, 520);
    };
    c.onpointermove = (e) => {
      let p = pts.get(e.pointerId),
        old = this.hover;
      this.hover = this.point(e.clientX, e.clientY);
      if (!p) return;
      if (pts.size >= 2) {
        let d = dist();
        pts.set(e.pointerId, e);
        if (d > 0) this.zoom(dist() / d);
        return;
      }
      if (pinched) return;
      if (
        !moved &&
        Math.hypot(origin.clientX - e.clientX, origin.clientY - e.clientY) < 6
      )
        return;
      moved = true;
      clearTimeout(timer);
      pts.set(e.pointerId, e);
      if (this.painting) {
        if (old !== this.hover) this.paint(this.hover);
        return;
      }
      this.drag();
      let dx = (p.clientX - e.clientX) / this.z,
        dy = (p.clientY - e.clientY) / this.z,
        t = Math.max(16, e.timeStamp - p.timeStamp);
      this.x += dx;
      this.y += dy;
      this.vx = (dx / t) * 0.45;
      this.vy = (dy / t) * 0.45;
    };
    c.onpointerup = c.onpointercancel = (e) => {
      if (!pts.has(e.pointerId)) return;
      clearTimeout(timer);
      pts.delete(e.pointerId);
      if (!moved && e.type === "pointerup")
        this.tap(this.point(e.clientX, e.clientY));
      if (e.pointerType === "touch") this.hover = -1;
    };
  }
}
export async function fullscreen(lock = true) {
  const d = document.documentElement;
  if (document.fullscreenElement) return document.exitFullscreen();
  if (d.classList.contains("immersive")) {
    d.classList.remove("immersive");
    return;
  }
  try {
    await d.requestFullscreen({ navigationUI: "hide" });
    try {
      if (lock) await (screen.orientation as any).lock("landscape");
    } catch {}
  } catch {
    d.classList.add("immersive");
    window.scrollTo(0, 1);
  }
}
