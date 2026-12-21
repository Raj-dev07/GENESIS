export const traits = [
  "Ambition",
  "Kindness",
  "Greed",
  "Curiosity",
  "Loyalty",
  "Courage",
  "Laziness",
  "Aggression",
];
export const names = [
  "Ocean",
  "Sea",
  "Shoal",
  "Lake",
  "River",
  "Beach",
  "Grassland",
  "Forest",
  "Farmland",
  "Marsh",
  "Desert",
  "Mountain",
  "Snow",
  "Volcano",
  "Ash",
  "Road",
  "Bridge",
];
export const palette = [
  "#195480",
  "#217eaa",
  "#35b7c1",
  "#319bb1",
  "#43b8cf",
  "#f7da94",
  "#94c953",
  "#53974e",
  "#afd75b",
  "#5c9c78",
  "#eeba63",
  "#888184",
  "#e1f3fc",
  "#623f4a",
  "#735b53",
  "#cfac72",
  "#896143",
];
export const eras = [
  "Primitive",
  "Stone",
  "Bronze",
  "Iron",
  "Medieval",
  "Industrial",
  "Modern",
  "Digital",
  "Futuristic",
];
export const modifiers = {
  density: 1,
  rainfall: 1,
  seasonality: 1,
  wind: 1,
  growth: 1,
  breeding: 1,
  energy: 1,
  discovery: 1,
  storms: 1,
};
export const defaults = {
  ...modifiers,
  name: "Eldoria",
  seed: "Eldoria-07",
  size: 128,
  population: 120,
  stock: 2,
  climate: 0,
  terrain: 0,
  era: 4,
  difficulty: 1,
  gravity: 1,
  regen: 1,
  age: 1,
  day: 36,
  limit: 1200,
  weather: 1,
  sea: 0,
};
export type Options = typeof defaults & {
  beginning?: number;
  tilt?: number;
  rotation?: number;
};
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export function hash(n: number) {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function key(s: string) {
  let n = 7;
  for (const c of s) n = (Math.imul(31, n) + c.charCodeAt(0)) | 0;
  return n;
}
function noise(x: number, y: number, s: number) {
  const a = Math.floor(x),
    b = Math.floor(y),
    k = s + a + 7919 * b;
  x -= a;
  y -= b;
  x *= x * (3 - 2 * x);
  y *= y * (3 - 2 * y);
  return (
    ((1 - x) * hash(k) + x * hash(k + 1)) * (1 - y) +
    ((1 - x) * hash(k + 7919) + x * hash(k + 7920)) * y
  );
}
export function generate(o: Options) {
  const n = o.size,
    s = key(o.seed),
    len = n * n,
    tiles = new Uint8Array(len),
    height = new Uint8Array(len),
    soil = new Uint8Array(len),
    ore = new Uint8Array(len);
  const peaks: number[] = [];
  for (let i = 0; i < len; i++) {
    const x = i % n,
      y = (i / n) | 0,
      u = x / n - 0.5,
      v = y / n - 0.5,
      r = Math.hypot(u, v),
      scale = o.terrain === 1 ? 13 : 6;
    const h = clamp(
      0.68 -
        r * 0.94 +
        (0.53 * (noise(u * scale, v * scale, s) - 0.5) +
          0.22 * (noise(x / 10, y / 10, s + 211) - 0.5) +
          0.09 * (noise(x / 3, y / 3, s + 11) - 0.5)) +
        (o.terrain === 2 ? 0.09 : o.terrain === 1 ? -0.09 : 0) +
        0.15 * Math.cos(18 * r) * Math.min(1, 5 * r),
    );
    const wet = noise(x / 13, y / 13, s + 88),
      temp =
        v * 1.1 +
        0.54 +
        o.climate * 0.006 +
        0.3 * (noise(x / 9, y / 9, s + 71) - 0.5);
    height[i] = Math.round(h * 255);
    let t =
      h < 0.19
        ? 0
        : h < 0.253
          ? 1
          : h < 0.296
            ? 2
            : h < 0.33
              ? 5
              : temp < 0.18
                ? 12
                : h > 0.715 && temp > 0.53
                  ? 13
                  : h > 0.61
                    ? h > 0.735
                      ? 12
                      : 11
                    : temp > 0.67 && wet < 0.48
                      ? 10
                      : wet > 0.76 && h < 0.46
                        ? 9
                        : wet > 0.55
                          ? 7
                          : wet < 0.29
                            ? 8
                            : 6;
    if (r < 0.083) t = wet > 0.68 ? 7 : 6;
    tiles[i] = t;
    soil[i] =
      t === 8 ? 240 : t === 6 || t === 7 ? 120 + wet * 110 : t === 9 ? 150 : 35;
    if (t >= 5 && hash(i + s) < (t === 11 ? 0.22 : 0.025))
      ore[i] = 1 + Math.floor(hash(i - s) * 5);
    if (h > 0.48 && t !== 13 && hash(i * s) < 0.04) peaks.push(i);
  }
  // Priority flood resolves depressions and gives each cell a downstream link.
  const next = new Int32Array(len).fill(-1),
    seen = new Uint8Array(len),
    buckets: number[][] = Array.from({ length: 256 }, () => []);
  for (let i = 0; i < len; i++)
    if (tiles[i] < 3) {
      seen[i] = 1;
      buckets[height[i]].push(i);
    }
  for (let h = 0; h < 256; h++) {
    const q = buckets[h];
    for (let j = 0; j < q.length; j++) {
      const i = q[j];
      for (const d of [-n, 1, n, -1]) {
        const k = i + d;
        if (k < 0 || k >= len || seen[k] || Math.abs((k % n) - (i % n)) > 1)
          continue;
        seen[k] = 1;
        next[k] = i;
        buckets[Math.max(h, height[k])].push(k);
        if (height[k] + 11 < h && tiles[k] >= 5) tiles[k] = 3;
      }
    }
  }
  for (let j = 0; j < Math.min(peaks.length, Math.ceil(n / 31)); j++) {
    let p = peaks[Math.floor(hash(s + j) * peaks.length)];
    while (p >= 0 && tiles[p] >= 3 && tiles[p] !== 4) {
      if (tiles[p] !== 3) tiles[p] = 4;
      p = next[p];
    }
  }
  return { tiles, height, soil, ore, routes: new Uint8Array(len) };
}
export type Land = ReturnType<typeof generate>;
export function brushDistance(x: number, y: number, shape = 0) {
  return shape === 1
    ? Math.max(Math.abs(x), Math.abs(y))
    : shape === 2
      ? Math.abs(x) + Math.abs(y)
      : Math.hypot(x, y);
}
