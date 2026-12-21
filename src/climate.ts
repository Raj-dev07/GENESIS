import { regional, skyAt } from "./planet";
import type { Sim } from "./sim";
import { clamp, hash } from "./world";
export function climate(n: number) {
  const side = Math.min(32, n / 8);
  return Array.from({ length: side ** 2 }, (_, i) => ({
    ...({} as { strain?: number; current?: number; ocean?: number }),
    temp: 16,
    water: 55,
    humidity: 35 + hash(i) * 40,
    pressure: 1013,
    wind: 0,
    rain: 0,
    snow: 0,
    flow: 0,
    smog: 0,
  }));
}
export function cell(s: Sim, p: number) {
  const n = s.o.size,
    m = Math.min(32, n / 8);
  return s.air[
    Math.floor(((p % n) * m) / n) + Math.floor((p * m) / (n * n)) * m
  ];
}
export function cycle(s: Sim) {
  const n = s.o.size,
    m = Math.min(32, n / 8),
    l = s.land,
    phase = Math.sin((s.tick * Math.PI) / 600);
  for (const t of s.towns) {
    const c = cell(s, t.p);
    c.smog = clamp(c.smog + t.pollution * 0.05, 0, 100);
  }
  for (const [i, c] of s.air.entries()) {
    const x = i % m,
      y = Math.floor(i / m),
      p = Math.floor(((x + 0.5) * n) / m) + n * Math.floor(((y + 0.5) * n) / m);
    const peer = s.air[x ? i - 1 : i + 1],
      sea = l.tiles[p] < 5;
    const sky = regional(s.o)
      ? skyAt(s.o, p, s.tick * 8640, s.clock.real)
      : null;
    c.temp = clamp(
      (sky
        ? 29 -
          40 * Math.pow(Math.sin(sky.lat), 2) +
          (sky.daylight - 12) * 1.5 * s.o.seasonality
        : -3 + (38 * y) / m + phase * 10 * s.o.seasonality) +
        s.o.climate +
        s.warming -
        l.height[p] * 0.045,
      -55,
      75,
    );
    if (sky && sea) {
      const next =
        x > 0 && x < m - 1 ? (Math.cos(sky.lat * 4) > 0 ? -1 : 1) : 0;
      const current = clamp(
        0.75 * (c.current ?? 0) +
          0.25 * (next * 0.5 + sky.tide * 0.25 + c.wind * 0.2),
        -1,
        1,
      );
      const step = current > 0 ? -1 : 1;
      const upstream =
        next && l.tiles[p + (step * n) / m] < 5
          ? s.air[i + step].ocean
          : undefined;
      const water = c.ocean ?? c.temp;
      c.current = current;
      c.ocean =
        water +
        0.15 * (c.temp - water) +
        Math.abs(current) * 0.35 * ((upstream ?? water) - water);
      c.temp = 0.45 * c.temp + 0.55 * c.ocean;
    } else c.current = 0;
    c.pressure = (1018 - c.temp * 0.42 - c.humidity * 0.1) * s.o.density;
    c.wind = clamp((peer.pressure - c.pressure) * 0.08 * s.o.wind, -1, 1);
    const evap = (Math.max(0, c.temp) * 0.09) / Math.max(0.25, s.o.density);
    c.humidity = clamp(
      c.humidity +
        (sea
          ? 5 + (sky?.tide ?? 0) + (peer.humidity - c.humidity) * 0.04
          : evap * 0.4) +
        0.1 * (peer.humidity - c.humidity) -
        c.rain * 0.5,
      0,
      100,
    );
    c.rain =
      s.weather === "Drought"
        ? 0
        : ["Rain", "Thunderstorm", "Snow"].includes(s.weather)
          ? 9
          : Math.max(0, (c.humidity - 62) * 0.22);
    c.rain *= s.o.rainfall;
    const melt = c.temp > 0 ? Math.min(c.snow, evap) : 0;
    c.snow = clamp(
      c.snow + (c.temp < 0 || s.weather === "Snow" ? c.rain : 0) - melt,
      0,
      100,
    );
    c.water = clamp(
      c.water +
        (c.temp > 0 ? c.rain : 0) +
        melt -
        evap +
        (sea ? 5 : 0) -
        c.flow,
      0,
      100,
    );
    c.flow = Math.max(0, (c.water - 75) * 0.32);
    const downhill = [i - m, i + m, i - 1, i + 1].find(
      (k) =>
        s.air[k] &&
        Math.abs((k % m) - x) <= 1 &&
        l.height[
          p + ((k - i === 1 ? 1 : k - i === -1 ? -1 : k > i ? n : -n) * n) / m
        ] < l.height[p],
    );
    if (downhill !== undefined)
      s.air[downhill].water = clamp(s.air[downhill].water + c.flow, 0, 100);
    c.smog = clamp(0.86 * c.smog + 0.1 * peer.smog, 0, 100);
    const k = p + Math.floor((hash(i + s.tick) * n) / m - (n / m) * 0.5);
    if (l.tiles[k] === 6 && c.water < 3 && c.temp > 32) s.edit(k, 10);
    else if (l.tiles[k] === 10 && c.water > 76 && c.temp < 27) s.edit(k, 6);
    if (c.flow > 4 && l.soil[k] > 5) {
      l.soil[k]--;
      if (sky && downhill !== undefined) {
        const q =
          k +
          ((downhill - i === 1
            ? 1
            : downhill - i === -1
              ? -1
              : downhill > i
                ? n
                : -n) *
            n) /
            m;
        if (l.soil[q] < 255) l.soil[q]++;
      }
    }
  }
}
