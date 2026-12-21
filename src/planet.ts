import { clamp, type Options } from "./world";
const tau = Math.PI * 2;
export function skyAt(o: Options, p: number, seconds: number, real: boolean) {
  const lat = (0.5 - (Math.floor(p / o.size) + 0.5) / o.size) * Math.PI;
  const lon = (((p % o.size) + 0.5) / o.size - 0.5) * tau;
  const days = seconds / 86400;
  const dec = (Math.sin((days * tau) / 120) * (o.tilt ?? 23.4) * Math.PI) / 180;
  const turn = real ? days : (days / o.day) * (o.rotation ?? 1) + 0.5;
  const hour = (((turn + lon / tau) % 1) + 1) % 1;
  const hourAngle = (hour - 0.5) * tau;
  const light =
    Math.sin(lat) * Math.sin(dec) +
    Math.cos(lat) * Math.cos(dec) * Math.cos(hourAngle);
  const daylight =
    (24 / Math.PI) * Math.acos(clamp(-Math.tan(lat) * Math.tan(dec), -1, 1));
  const tide = Math.cos(2 * (hourAngle - (tau * days) / 28)) * Math.cos(lat);
  return { lat, lon, hour, daylight, light, tide, dec };
}
export function regional(o: Options) {
  return !!o.beginning || o.tilt !== undefined || o.rotation !== undefined;
}
