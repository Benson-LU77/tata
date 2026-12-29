import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Hum } from "../hum";

/** an audio context that only writes down what was asked of it */
const made: { osc: number[]; noise: number; ctx: FakeContext | null } = { osc: [], noise: 0, ctx: null };
const param = () => ({
  value: 0,
  setValueAtTime() {},
  setTargetAtTime() {},
  linearRampToValueAtTime() {},
  exponentialRampToValueAtTime(v: number) {
    if (!(v > 0)) throw new RangeError("an exponential ramp cannot reach nothing");
  },
});
const node = (extra = {}) => ({ connect: (to: unknown) => to, gain: param(), frequency: param(), Q: param(), delayTime: param(), ...extra });
class FakeContext {
  currentTime = 0;
  sampleRate = 800;
  state = "running";
  destination = node();
  resume = vi.fn(async () => {});
  close = async () => {};
  constructor() {
    made.ctx = this;
  }
  createGain = () => node();
  createBiquadFilter = () => node();
  createDelay = () => node();
  createOscillator = () => node({ start: (at = 0) => made.osc.push(at), stop() {} });
  createBufferSource = () => node({ start: () => (made.noise += 1), stop() {} });
  createBuffer = (_: number, length: number) => ({ getChannelData: () => new Float32Array(length) });
}

/** let the clock on the wall and the clock in the sound run together */
const listen = (seconds: number) => {
  for (let i = 0; i < seconds * 5; i += 1) {
    made.ctx!.currentTime += 0.2;
    vi.advanceTimersByTime(200);
  }
};

describe("the sound of the city", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("AudioContext", FakeContext);
    made.osc = [];
    made.noise = 0;
    made.ctx = null;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("makes no noise at all with the effects turned off", () => {
    const hum = new Hum();
    hum.setChime(false);
    hum.click();
    hum.shutter();
    hum.stamp();
    hum.greet(3);
    expect(made.ctx).toBeNull();
  });

  it("has a sound for the shutter and for a stamp", () => {
    const hum = new Hum();
    hum.shutter();
    expect([made.osc.length, made.noise]).toEqual([2, 2]);
    hum.stamp();
    expect([made.osc.length, made.noise]).toEqual([3, 3]);
  });

  it("builds no ambience for someone who never asked for it", () => {
    const hum = new Hum();
    hum.setWeather("rain");
    expect(made.ctx).toBeNull();
    hum.click();
    hum.setWeather("snow");
    expect(made.osc).toHaveLength(1);
  });

  it("sends a far note now and then, and stops when it is turned off", () => {
    const hum = new Hum();
    hum.setHum(true);
    const still = made.osc.length;
    listen(60);
    const heard = made.osc.length - still;
    expect(heard).toBeGreaterThan(12);
    expect(heard).toBeLessThan(70);
    hum.setHum(false);
    const then = made.osc.length;
    listen(30);
    expect(made.osc.length).toBe(then);
  });

  it("lets drops fall in the rain and nowhere else", () => {
    const hum = new Hum();
    hum.setHum(true);
    hum.setWeather("rain");
    const dry = made.osc.length;
    listen(10);
    expect(made.osc.length - dry).toBeGreaterThan(30);
    hum.setWeather("snow");
    listen(2);
    const snow = made.osc.length;
    listen(10);
    expect(made.osc.length - snow).toBeLessThan(16);
  });

  it("does not catch up on what was due while the phone was asleep", () => {
    const hum = new Hum();
    hum.setHum(true);
    hum.setWeather("rain");
    listen(2);
    const before = made.osc.length;
    made.ctx!.currentTime += 3600;
    listen(1);
    expect(made.osc.length - before).toBeLessThan(40);
  });

  it("comes back by itself after a call has cut it off", () => {
    const hum = new Hum();
    hum.setHum(true);
    made.ctx!.state = "interrupted";
    made.ctx!.resume.mockClear();
    listen(1);
    expect(made.ctx!.resume).toHaveBeenCalled();
  });
});
