// Reverse breadth-first fields shared across agents. Limit cache and search radius.
export class Navigation {
  fields = new Map<number, Map<number, number>>();
  constructor(
    public n: number,
    public tiles: Uint8Array,
  ) {}
  step(from: number, to: number) {
    const { n, tiles } = this;
    if (from === to) return from;
    let field = this.fields.get(to);
    if (!field) {
      field = new Map([[to, to]]);
      const q = [to];
      for (let j = 0; j < q.length && q.length < 2600; j++) {
        const i = q[j];
        for (const k of [i + n, i - n, i + 1, i - 1]) {
          if (
            tiles[k] >= 5 &&
            tiles[k] !== 13 &&
            Math.abs((i % n) - (k % n)) <= 1 &&
            !field.has(k)
          ) {
            field.set(k, i);
            q.push(k);
          }
        }
      }
      if (this.fields.size >= 48)
        this.fields.delete(this.fields.keys().next().value!);
      this.fields.set(to, field);
    }
    return field.get(from) ?? from;
  }
}
