import type { prefs } from "./panels";
export class Sound {
  ctx?: AudioContext;
  noise?: GainNode;
  filter?: BiquadFilterNode;
  last = 0;
  note = 0;
  constructor(public g: typeof prefs) {}
  start() {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext());
      const buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate),
        a = buf.getChannelData(0);
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
      const source = c.createBufferSource();
      source.buffer = buf;
      source.loop = true;
      this.filter = c.createBiquadFilter();
      this.noise = c.createGain();
      this.noise.gain.value = 0;
      source.connect(this.filter).connect(this.noise).connect(c.destination);
      source.start();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    this.tone(650, 0.1, 0.00065);
  }
  tone(hz: number, len: number, vol: number, music = false, end = hz) {
    if (!this.ctx || this.g.mute) return;
    const c = this.ctx,
      n = c.currentTime,
      osc = c.createOscillator(),
      gain = c.createGain();
    osc.frequency.value = hz;
    osc.frequency.exponentialRampToValueAtTime(end, n + len);
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(
      vol * (music ? this.g.music : this.g.effects),
      n + len * 0.08,
    );
    gain.gain.exponentialRampToValueAtTime(0.00001, n + len);
    osc.connect(gain).connect(c.destination);
    osc.start();
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.stop(n + len);
  }
  dispose() {
    if (this.ctx && this.ctx.state !== "closed") void this.ctx.close();
    this.ctx = this.noise = this.filter = undefined;
  }
  update(
    t: number,
    biome: number,
    weather: string,
    z: number,
    building: boolean,
  ) {
    if (!this.ctx || t - this.last < 1400) return;
    this.last = t;
    const rain = ["Thunderstorm", "Rain"].includes(weather);
    this.noise!.gain.setTargetAtTime(
      this.g.mute
        ? 0
        : this.g.ambient *
            (rain ? 0.002 : biome < 5 ? 0.0024 : 0.001) *
            Math.min(1, z / 28),
      this.ctx.currentTime,
      0.3,
    );
    this.filter!.frequency.value = rain
      ? 2900
      : biome < 5
        ? 430 + Math.sin(t / 2200) * 120
        : biome === 15
          ? 170
          : 650;
    const f = [261.63, 329.63, 392, 493.88, 440, 392, 329.63, 293.66][
      this.note++ % 8
    ];
    this.tone(f * (rain ? 0.75 : 1), 3, 0.0012, true);
    this.tone(f / 2, 4, 0.0009, true);
    if (biome === 7) this.tone(1490, 0.34, 0.00034, false, 2400);
    if (weather === "Thunderstorm") this.tone(105, 1.3, 0.003, false, 30);
    if (building) this.tone(210, 0.22, 0.001, false, 70);
  }
}
