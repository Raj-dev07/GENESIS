// Local reverse fields expand only up to the next requesting citizen.
// Store offsets, not absolute tile IDs, so field cost is independent of world size.
const span = 81,
  origin = 3280;
class Field {
  next = new Int16Array(span * span);
  queue = new Uint16Array(span * span);
  head = 0;
  tail = 1;
  reset() {
    this.head = 0;
    this.tail = 1;
    this.queue[0] = origin;
    this.next.fill(0);
    this.next[origin] = 1;
    return this;
  }
}
export class Navigation {
  fields = new Map<number, Field>();
  expanded = 0;
  constructor(
    public n: number,
    public tiles: Uint8Array,
  ) {}
  step(from: number, to: number) {
    if (from === to) return from;
    const { n, tiles } = this,
      x = to % n,
      y = Math.floor(to / n),
      dx = (from % n) - x,
      dy = Math.floor(from / n) - y;
    if (
      Math.max(Math.abs(dx), Math.abs(dy)) > 40 ||
      tiles[to] < 5 ||
      tiles[to] === 13
    )
      return from;
    let f = this.fields.get(to);
    if (!f) {
      if (this.fields.size >= 48) {
        const first = this.fields.keys().next().value!;
        f = this.fields.get(first);
        this.fields.delete(first);
      }
      f = (f ?? new Field()).reset();
      this.fields.set(to, f);
    }
    const idx = origin + dx + dy * span;
    while (!f.next[idx] && f.head < f.tail) {
      const j = f.queue[f.head++],
        u = j % span,
        v = Math.floor(j / span),
        a = x + u - 40,
        b = y + v - 40,
        p = a + b * n;
      this.expanded++;
      for (let d = 0; d < 4; d++) {
        if (
          (d === 0 && (!v || !b)) ||
          (d === 1 && (u === 80 || a === n - 1)) ||
          (d === 2 && (v === 80 || b === n - 1)) ||
          (d === 3 && (!u || !a))
        )
          continue;
        const k = j + (d === 0 ? -span : d === 1 ? 1 : d === 2 ? span : -1),
          delta = d === 0 ? -n : d === 1 ? 1 : d === 2 ? n : -1;
        if (!f.next[k] && tiles[p + delta] >= 5 && tiles[p + delta] !== 13) {
          f.next[k] = -delta;
          f.queue[f.tail++] = k;
        }
      }
    }
    return from + f.next[idx];
  }
}
