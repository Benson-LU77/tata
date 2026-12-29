/**
 * Hum — the entire sound of the city, on three buses.
 *   ambience — space has no wind: a few long tones that rise and sink by
 *              turns, now and then a far note, and a signal from further
 *              still. Rain and snow each lay their own over it; follows the
 *              hum toggle, crossfades in ~1.5 s
 *   ui       — tiny procedural ticks: panel click, purchase, level-up
 *   world    — the settle chime, and greeting blips whose pitch belongs to
 *              each neighbour (seeded) — everyone has their own voice
 * Everything is synthesized; there are no audio assets to load.
 */

const RAMP = 0.08;
const PURR_PEAK = 0.26;

/** the long tones: pitch, how loud beside the others, breaths a second. A
 *  phone plays next to nothing under 300 Hz, so most of them stand above it */
const LONG_TONES = [
  [98, 0.9, 0.043],
  [293.66, 0.55, 0.037],
  [392, 1, 0.029],
  [440, 0.45, 0.061],
  [587.33, 0.5, 0.047],
  [880, 0.16, 0.071],
];

/** what each sky leaves of them, and what it adds */
type Sky = { tones: number; cut: number; hiss: number; far: number[]; peak: number; signal: boolean };
const CLEAR: Sky = {
  tones: 0.0115,
  cut: 1400,
  hiss: 0,
  far: [440, 587.33, 659.26, 783.99, 880],
  peak: 0.012,
  signal: true,
};
const SKIES: Record<string, Sky> = {
  rain: { tones: 0.006, cut: 1400, hiss: 0.028, far: [], peak: 0, signal: false },
  snow: { tones: 0.0085, cut: 800, hiss: 0, far: [1174.66, 1318.51, 1567.98, 1760], peak: 0.006, signal: false },
  fog: { ...CLEAR, tones: 0.0085, cut: 800, signal: false },
};
/** the ambience is laid down this far ahead, and looked at this often */
const AHEAD_S = 1.4;
const LOOK_MS = 400;
/** the stretch of a looped noise that is folded over its own beginning */
const SEAM_S = 0.25;
const between = (a: number, b: number) => a + Math.random() * (b - a);

export class Hum {
  private ctx: AudioContext | null = null;
  private humGain: GainNode | null = null;
  private master: GainNode | null = null;
  private air: { tones: GainNode; dark: BiquadFilterNode; hiss: GainNode; echo: GainNode } | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private due = { note: 0, signal: 0, drop: 0 };
  private notesLeft = 5;
  private lastNote = 0;
  private weatherNow = "none";
  private humOn = false;
  private chimeOn = true;
  private purrTill = 0;

  private ensure(): AudioContext {
    if (this.ctx) return this.ctx;
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = 1;
    master.connect(ctx.destination);

    const humGain = ctx.createGain();
    humGain.gain.value = 0;
    humGain.connect(master);

    this.ctx = ctx;
    this.master = master;
    this.humGain = humGain;
    return ctx;
  }

  /** the long tones, the rain and the echo: built the first time they are asked for */
  private ambience(ctx: AudioContext) {
    if (this.air) return this.air;
    const out = this.humGain!;
    const dark = ctx.createBiquadFilter();
    dark.type = "lowpass";
    dark.frequency.value = CLEAR.cut;
    dark.Q.value = 0.4;
    const tones = ctx.createGain();
    tones.gain.value = 0;
    dark.connect(tones).connect(out);
    LONG_TONES.forEach(([freq, loud, breath], i) => {
      const g = ctx.createGain();
      g.gain.value = loud * 0.55;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = breath;
      const depth = ctx.createGain();
      depth.gain.value = loud * 0.45;
      lfo.connect(depth).connect(g.gain);
      lfo.start();
      // a second, much softer string a hair above: alive, and never a throb
      for (const [off, part] of [[0, 0.8], [0.09 + i * 0.013, 0.2]]) {
        const osc = ctx.createOscillator();
        osc.frequency.value = freq + off;
        const p = ctx.createGain();
        p.gain.value = part;
        osc.connect(p).connect(g);
        osc.start();
      }
      g.connect(dark);
    });

    const hiss = ctx.createGain();
    hiss.gain.value = 0;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 1100;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 5200;
    const rain = ctx.createBufferSource();
    rain.buffer = this.noise(ctx, 6, true);
    rain.loop = true;
    rain.loopStart = SEAM_S;
    rain.connect(hp).connect(lp).connect(hiss).connect(out);
    rain.start();

    // far things leave a long tail: two echoes that do not fall together
    const echo = ctx.createGain();
    const soft = ctx.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 2200;
    const wet = ctx.createGain();
    wet.gain.value = 0.45;
    echo.connect(out);
    for (const [time, again] of [[0.61, 0.52], [0.89, 0.46]]) {
      const delay = ctx.createDelay(1);
      delay.delayTime.value = time;
      const back = ctx.createGain();
      back.gain.value = again;
      echo.connect(delay).connect(soft);
      delay.connect(back).connect(delay);
    }
    soft.connect(wet).connect(out);

    this.air = { tones, dark, hiss, echo };
    return this.air;
  }

  private noise(ctx: AudioContext, seconds: number, pink = false) {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let a = 0;
    let b = 0;
    let c = 0;
    for (let i = 0; i < data.length; i += 1) {
      const white = Math.random() * 2 - 1;
      if (!pink) {
        data[i] = white;
        continue;
      }
      a = 0.99765 * a + white * 0.099046;
      b = 0.963 * b + white * 0.2965164;
      c = 0.57 * c + white * 1.0526913;
      data[i] = (a + b + c + white * 0.1848) * 0.2;
    }
    // the end runs into the beginning, so a loop from SEAM_S has no tick in it
    const seam = pink ? Math.floor(ctx.sampleRate * SEAM_S) : 0;
    for (let i = 0; i < seam; i += 1) {
      const at = data.length - seam + i;
      data[at] = data[at] * Math.sqrt(1 - i / seam) + data[i] * Math.sqrt(i / seam);
    }
    return buffer;
  }

  /** one note: struck, and left to fade */
  private tone(
    out: AudioNode,
    freq: number,
    at: number,
    dur: number,
    peak: number,
    { type = "sine", attack = 0.01, to = freq, slide = dur }: { type?: OscillatorType; attack?: number; to?: number; slide?: number } = {},
  ) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, at + slide);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(out);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  /** a breath of noise: the click in a click, the paper under a stamp */
  private burst(type: BiquadFilterType, freq: number, q: number, at: number, dur: number, peak: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise(ctx, dur + 0.02);
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak, at + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(at);
  }

  /** lay down whatever falls due in the next moment: far notes, a signal, drops */
  private look() {
    const { ctx, air } = this;
    if (!ctx || !air || !this.humOn) return;
    // a call or the lock screen stops the sound: once the page is back, so is it
    if (ctx.state !== "running") {
      if (!document.hidden) void ctx.resume();
      return;
    }
    const sky = SKIES[this.weatherNow] ?? CLEAR;
    const now = ctx.currentTime;
    const due = this.due;
    // whatever came due while nobody was listening is let go, not caught up on
    for (const k of ["note", "signal", "drop"] as const) if (due[k] < now) due[k] = now + 0.05;
    const till = now + AHEAD_S;
    while (sky.far.length && due.note < till) {
      const pick = sky.far.filter((f) => f !== this.lastNote);
      const freq = pick[Math.floor(Math.random() * pick.length)];
      this.lastNote = freq;
      this.tone(air.echo, freq, due.note, 3.6, sky.peak, { attack: 0.03 });
      this.tone(air.echo, freq * 2, due.note, 2, sky.peak * 0.28, { attack: 0.03 });
      // a handful of notes, then quiet: a tune would ask to be followed
      this.notesLeft -= 1;
      if (this.notesLeft > 0) due.note += between(1.8, 4.8);
      else {
        this.notesLeft = 4 + Math.floor(Math.random() * 3);
        due.note += between(8, 14);
      }
    }
    while (sky.signal && due.signal < till) {
      const freq = Math.random() < 0.5 ? 1567.98 : 1318.51;
      [1, 0.75, 0.5].forEach((v, i) => this.tone(air.echo, freq, due.signal + i * 0.17, 0.12, 0.0075 * v, { attack: 0.012 }));
      due.signal += between(10, 18);
    }
    while (sky.hiss && due.drop < till) {
      const freq = between(900, 2400);
      this.tone(this.humGain!, freq, due.drop, 0.07, between(0.012, 0.036), { attack: 0.004, to: freq * 1.35, slide: 0.05 });
      due.drop += between(0.05, 0.31);
    }
  }

  /** crossfade the ambience to tonight's sky (~1.5 s) */
  setWeather(weather: string) {
    this.weatherNow = weather;
    if (!this.humOn) return;
    const ctx = this.ensure();
    const air = this.ambience(ctx);
    const sky = SKIES[weather] ?? CLEAR;
    air.tones.gain.setTargetAtTime(sky.tones, ctx.currentTime, 0.5);
    air.dark.frequency.setTargetAtTime(sky.cut, ctx.currentTime, 0.5);
    air.hiss.gain.setTargetAtTime(sky.hiss, ctx.currentTime, 0.5);
  }

  /** Call from any user gesture so the context can start. */
  unlock() {
    if (this.humOn || this.ctx) void this.ensure().resume();
  }

  setHum(on: boolean) {
    const was = this.humOn;
    this.humOn = on;
    if (this.timer && !on) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (!on && !this.ctx) return;
    const ctx = this.ensure();
    void ctx.resume();
    this.humGain?.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, RAMP * 4);
    if (!on) return;
    this.setWeather(this.weatherNow);
    if (!was) this.due = { note: ctx.currentTime + 3, signal: ctx.currentTime + 6, drop: 0 };
    this.timer ??= setInterval(() => this.look(), LOOK_MS);
  }

  setChime(on: boolean) {
    this.chimeOn = on;
  }

  /** New structure settles: rising fifth + a soft low thud. */
  settle() {
    if (!this.chimeOn) return;
    const ctx = this.ensure();
    void ctx.resume();
    const t0 = ctx.currentTime + 0.02;
    const note = (freq: number, at: number, dur: number, peak: number) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(peak, at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      osc.connect(g).connect(this.master!);
      osc.start(at);
      osc.stop(at + dur + 0.05);
    };
    note(440, t0, 0.24, 0.045);
    note(660, t0 + 0.09, 0.3, 0.038);
    note(110, t0, 0.14, 0.05);
  }

  /** world bus: a key of the piano on the street, so many semitones up from
   *  middle C. Struck, and left to ring: the high part goes first */
  key(semitones: number) {
    if (!this.chimeOn) return;
    const ctx = this.ensure();
    void ctx.resume();
    const t0 = ctx.currentTime + 0.01;
    const freq = 261.63 * 2 ** (semitones / 12);
    for (const [times, peak, dur] of [[1, 0.032, 1.5], [2, 0.012, 0.8], [3, 0.005, 0.4]]) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq * times;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(this.master!);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    }
  }

  /** ready to sound, or not wanted: the moment to start at */
  private begin(): number {
    if (!this.chimeOn) return 0;
    const ctx = this.ensure();
    void ctx.resume();
    return ctx.currentTime + 0.01;
  }

  /** ui bus: one soft 70 ms tick for panels opening and closing */
  click() {
    const t0 = this.begin();
    if (!t0) return;
    this.tone(this.master!, 1180, t0, 0.07, 0.055, { type: "triangle", attack: 0.004 });
    this.burst("bandpass", 2600, 0.8, t0, 0.018, 0.05);
  }

  /** world bus: the picture is taken: the shutter falls, and comes back up */
  shutter() {
    const t0 = this.begin();
    if (!t0) return;
    this.burst("bandpass", 3400, 0.9, t0, 0.035, 0.3);
    this.tone(this.master!, 620, t0, 0.04, 0.05, { type: "triangle", attack: 0.002 });
    this.burst("bandpass", 1900, 0.8, t0 + 0.085, 0.06, 0.34);
    this.tone(this.master!, 390, t0 + 0.085, 0.06, 0.06, { type: "triangle", attack: 0.002 });
  }

  /** world bus: a stamp comes down on the page */
  stamp() {
    const t0 = this.begin();
    if (!t0) return;
    this.tone(this.master!, 520, t0, 0.2, 0.095, { type: "triangle", attack: 0.004, to: 170, slide: 0.09 });
    this.burst("lowpass", 1400, 0.6, t0, 0.04, 0.1);
  }

  /** world bus: your cat, one breath in and one out. A purr is noise beaten
   *  some twenty-five times a second; it sits high enough for a phone to play */
  purr() {
    if (!this.chimeOn) return;
    const ctx = this.ensure();
    void ctx.resume();
    const t0 = ctx.currentTime + 0.02;
    if (t0 < this.purrTill) return; // still at it: a second hand adds nothing
    const breaths = [
      { at: t0, dur: 0.62, beat: 27, tone: 330 },
      { at: t0 + 0.7, dur: 0.8, beat: 23, tone: 260 },
    ];
    const end = t0 + 1.5;
    this.purrTill = end;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 1.6), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    for (const { at, dur, beat, tone } of breaths) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = tone;
      bp.Q.value = 1.1;
      const flutter = ctx.createGain();
      flutter.gain.value = 0.5;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = beat;
      const depth = ctx.createGain();
      depth.gain.value = 0.5;
      lfo.connect(depth).connect(flutter.gain);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(PURR_PEAK, at + dur * 0.4);
      g.gain.linearRampToValueAtTime(0, at + dur);
      src.connect(bp).connect(flutter).connect(g).connect(this.master!);
      src.start(at);
      src.stop(at + dur + 0.05);
      lfo.start(at);
      lfo.stop(at + dur + 0.05);
    }
  }

  /** ui bus: a purchase lands — falling third, quiet and final */
  purchase() {
    if (!this.chimeOn) return;
    const ctx = this.ensure();
    void ctx.resume();
    const t0 = ctx.currentTime + 0.02;
    const note = (freq: number, at: number, dur: number, peak: number) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(peak, at + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      osc.connect(g).connect(this.master!);
      osc.start(at);
      osc.stop(at + dur + 0.05);
    };
    note(523, t0, 0.16, 0.04);
    note(415, t0 + 0.11, 0.28, 0.045);
  }

  /** ui bus: the skyline rises — ascending fifth over a low root */
  levelUp() {
    if (!this.chimeOn) return;
    const ctx = this.ensure();
    void ctx.resume();
    const t0 = ctx.currentTime + 0.02;
    const note = (freq: number, at: number, dur: number, peak: number) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(peak, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      osc.connect(g).connect(this.master!);
      osc.start(at);
      osc.stop(at + dur + 0.05);
    };
    note(87.3, t0, 0.9, 0.05);
    note(349, t0 + 0.05, 0.5, 0.04);
    note(523, t0 + 0.22, 0.7, 0.038);
    note(698, t0 + 0.42, 0.9, 0.03);
  }

  /** world bus: a greeting — every neighbour speaks at their own pitch */
  greet(seed: number) {
    const t0 = this.begin();
    if (!t0) return;
    const base = 392 + (seed % 8) * 49.5; // G4 .. G5-ish, seeded per resident
    this.tone(this.master!, base, t0, 0.11, 0.062, { type: "triangle" });
    this.tone(this.master!, base * 1.25, t0 + 0.08, 0.17, 0.05, { type: "triangle" });
  }

  /** The survey sweep breathes the hum very slightly. */
  sweep(phase: number) {
    if (!this.ctx || !this.humOn || !this.humGain) return;
    const lift = 1 + Math.sin(phase * Math.PI) * 0.08;
    this.humGain.gain.setTargetAtTime(lift, this.ctx.currentTime, 0.4);
  }

  dispose() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    void this.ctx?.close();
    this.ctx = null;
    this.air = null;
  }
}
