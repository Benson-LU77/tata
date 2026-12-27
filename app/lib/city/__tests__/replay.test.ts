/** watching the city grow: one month fills the screen while its towers go up,
 *  then the camera steps back until all of it is in */

import { describe, expect, it } from "vitest";
import { demoMetrics } from "../metrics";
import { FLOOR_H, planCity } from "../plan";
import { BLOCK_SPAN_X, BLOCK_SPAN_Z } from "../residents";
import { LENS_LIFT, WHOLE_MS, arrived, frameOn, glide, replayScore, stands, type Cam } from "../replay";

const NOW = new Date(2026, 11, 27, 14, 0).getTime();
const TILT = 0.62;
const PHONE = 390 / 844;
const DESK = 1440 / 900;
const YAWS = [Math.PI / 4, 0, Math.PI / 2, (3 * Math.PI) / 4, -Math.PI / 4];
const TALL = 10;

const pages = demoMetrics(365, NOW);
const plan = planCity(pages, NOW);
/** somebody who wrote every night for this many nights, up to tonight */
const diary = (nights: number) =>
  Array.from({ length: nights }, (_, i) => {
    const date = new Date(NOW - i * 86400000).toISOString().slice(0, 10);
    return { ...pages[0], file: `${date} Today.md`, date };
  });

/** where a point lands on the screen, 0..1 from the top left — the same sum
 *  the city's own camera does */
function seenAt(shot: { x: number; z: number; view: number }, yaw: number, aspect: number, p: { x: number; y: number; z: number }) {
  const dx = p.x - shot.x;
  const dz = p.z - shot.z;
  const right = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const up = -(dx * Math.sin(yaw) + dz * Math.cos(yaw)) * Math.sin(TILT) + p.y * Math.cos(TILT);
  return { x: 0.5 + right / (shot.view * aspect), y: 0.5 + LENS_LIFT - up / shot.view };
}

const corners = (b: { x: number; z: number }) =>
  [0, BLOCK_SPAN_X].flatMap((x) => [0, BLOCK_SPAN_Z].flatMap((z) => [0, TALL].map((y) => ({ x: b.x + x, y, z: b.z + z }))));

describe("the pace", () => {
  it("lays every month's ground first, then puts up every page in order", () => {
    const { beats } = replayScore(pages.map((m) => m.date));
    const dates = beats.map((b) => b.date);
    expect(dates).toEqual([...dates].sort());
    const months = [...new Set(pages.map((m) => m.date.slice(0, 7)))].sort();
    expect(dates.filter((d) => d.endsWith("-00"))).toEqual(months.map((m) => `${m}-00`));
    for (const month of months) {
      const own = pages.filter((m) => m.date.startsWith(month));
      const last = dates.filter((d) => d.startsWith(month)).at(-1)!;
      expect(own.some((m) => stands(m.date, `${month}-00`))).toBe(false); // bare ground
      expect(own.every((m) => stands(m.date, last))).toBe(true); // all of it, before the camera goes on
    }
  });

  it("never runs backwards, and leaves the whole city on show at the end", () => {
    for (const days of [1, 5, 40, 365, 1200]) {
      const { beats, whole, end } = replayScore(diary(days).map((m) => m.date));
      for (let i = 1; i < beats.length; i += 1) expect(beats[i].at).toBeGreaterThan(beats[i - 1].at);
      expect(whole).toBeGreaterThan(beats.at(-1)!.at);
      expect(end - whole).toBe(WHOLE_MS);
    }
  });

  it("gives a month time to be looked at, and a year less than half a minute", () => {
    const year = replayScore(pages.map((m) => m.date));
    const starts = year.beats.filter((b) => b.date.endsWith("-00")).map((b) => b.at);
    for (let i = 1; i < starts.length; i += 1) expect(starts[i] - starts[i - 1]).toBeGreaterThan(1100);
    expect(year.whole).toBeLessThan(30000);
  });

  it("does not wait through months nobody wrote in", () => {
    const { beats } = replayScore(["2024-01-05", "2026-06-02"]);
    expect(beats.map((b) => b.date)).toEqual(["2024-01-00", "2024-01-05", "2026-06-00", "2026-06-02"]);
  });

  it("has nothing to show for a city with no pages", () => {
    expect(replayScore([]).beats).toEqual([]);
  });
});

describe("the frame", () => {
  it("holds a whole month, towers and all, clear of the banner and the compass", () => {
    for (const aspect of [PHONE, DESK])
      for (const yaw of YAWS)
        for (const block of plan.blocks) {
          const shot = frameOn([block], yaw, aspect, TILT, TALL);
          for (const c of corners(block)) {
            const s = seenAt(shot, yaw, aspect, c);
            expect(s.x).toBeGreaterThan(0);
            expect(s.x).toBeLessThan(1);
            expect(s.y).toBeGreaterThan(0.18);
            expect(s.y).toBeLessThan(0.92);
          }
        }
  });

  it("holds the whole city when it steps back, however many years it is", () => {
    for (const days of [20, 365, 1200]) {
      const { blocks } = planCity(diary(days), NOW);
      for (const aspect of [PHONE, DESK]) {
        const shot = frameOn(blocks, Math.PI / 4, aspect, TILT, TALL);
        for (const b of blocks)
          for (const c of corners(b)) {
            const s = seenAt(shot, Math.PI / 4, aspect, c);
            expect(Math.min(s.x, 1 - s.x)).toBeGreaterThan(0);
            expect(s.y).toBeGreaterThan(0.18);
            expect(s.y).toBeLessThan(0.92);
          }
      }
    }
  });

  it("only slides from month to month: the towers keep their size", () => {
    const views = plan.blocks.map((b) => frameOn([b], Math.PI / 4, PHONE, TILT, TALL).view);
    for (const v of views) expect(v).toBeCloseTo(views[0], 6);
    // a storey is still a thing you can see: over two pixels on a phone
    expect((FLOOR_H / views[0]) * 844).toBeGreaterThan(2);
  });
});

describe("the move", () => {
  const still = (x: number, z: number, view: number): Cam => ({ x, z, view, vx: 0, vz: 0, vv: 0 });

  it("gets there without overshooting, at any frame rate", () => {
    for (const dt of [8, 16, 50, 400]) {
      let cam = still(0, 0, 28);
      const goal = { x: 60, z: -30, view: 300 };
      let last = 0;
      for (let t = 0; t < 6000; t += dt) {
        cam = glide(cam, goal, dt, 5);
        expect(cam.x).toBeGreaterThanOrEqual(last - 1e-9);
        expect(cam.x).toBeLessThanOrEqual(goal.x + 1e-9);
        expect(cam.view).toBeLessThanOrEqual(goal.view + 1e-9);
        last = cam.x;
      }
      expect(arrived(cam, goal)).toBe(true);
    }
  });

  it("covers the same ground in the same time whatever the frame rate", () => {
    const run = (dt: number) => {
      let cam = still(0, 0, 28);
      for (let t = 0; t < 480; t += dt) cam = glide(cam, { x: 60, z: 0, view: 300 }, dt, 5);
      return cam;
    };
    expect(run(8).x).toBeCloseTo(run(48).x, 6);
    expect(run(8).view).toBeCloseTo(run(48).view, 4);
  });

  it("starts gently instead of lunging", () => {
    const one = glide(still(0, 0, 80), { x: 60, z: 0, view: 80 }, 16, 5);
    expect(one.x).toBeLessThan(0.5);
    expect(one.view).toBe(80); // same distance: the lens must not breathe
  });
});
