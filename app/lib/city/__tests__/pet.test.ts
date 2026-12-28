import { describe, expect, it } from "vitest";
import { nestHome, petBeside, petStep, PLAY_SECONDS, seatBy, toysNear, type Pet, type PetWorld } from "../pet";
import { planCity } from "../plan";
import { composePet, PET_WEARS } from "../sprites/pet";
import { SPRITES } from "../sprites/data";
import { ALL_INK, inkAt } from "../sprites/ink";
import { buildAtlas } from "../sprites/atlas";

const YAW = Math.PI / 4;
const DT = 1 / 60;
const world = (over: Partial<PetWorld> = {}): PetWorld => ({
  you: { x: 0, z: 0, facing: Math.PI / 2, moving: false }, yaw: YAW, t: 0, dt: DT, close: 1,
  abreast: true, held: false, look: null, front: false, toys: [], cost: () => 0, ...over,
});
const across = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.abs((a.x - b.x) * Math.cos(YAW) - (a.z - b.z) * Math.sin(YAW));
/** walk the four sides of a square, then stand still */
function round(close: PetWorld["close"], see: (p: Pet, w: PetWorld, was: Pet) => void) {
  const side = 14;
  let p = petBeside(world({ close }));
  let t = 0;
  for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    let [x, z] = dx + dz > 0 ? [0, 0] : [side, side];
    if (dz === 1) x = side;
    if (dz === -1) x = 0;
    for (let s = 0; s < side; s += 1.1 * DT) {
      const w = world({ close, t, you: { x: x + dx * s, z: z + dz * s, facing: Math.atan2(dx, dz), moving: true } });
      const was = p;
      p = petStep(p, w);
      see(p, w, was);
      t += DT;
    }
    x += dx * side;
    z += dz * side;
    for (let k = 0; k < 6; k += DT) {
      const w = world({ close, t, you: { x, z, facing: Math.atan2(dx, dz), moving: false } });
      const was = p;
      p = petStep(p, w);
      see(p, w, was);
      t += DT;
    }
  }
}

describe("your cat, following", () => {
  it.each([0, 1, 2, 3] as const)("keeps up, never jumps, and never skates (%i)", (close) => {
    round(close, (p, w, was) => {
      const moved = Math.hypot(p.at.x - was.at.x, p.at.z - was.at.z);
      expect(moved).toBeLessThan(8 * DT);
      expect(p.walked - was.walked).toBeCloseTo(moved, 6);
      if (moved > 0.16 * DT) expect(p.moving).toBe(true);
      expect(Math.hypot(p.at.x - w.you.x, p.at.z - w.you.z)).toBeLessThan(3.4);
    });
  });
  it("is not behind you on the screen once it knows you", () => {
    let near = 0;
    let all = 0;
    round(1, (p, w) => {
      if (!w.you.moving) return;
      all += 1;
      if (across(p.at, w.you) < 0.7) near += 1;
    });
    expect(near / all).toBeLessThan(0.2);
  });
  it("sits closer the better it knows you, and stays put", () => {
    const gaps = ([0, 1, 2] as const).map((close) => {
      let p = petBeside(world({ close, you: { x: 0, z: 0, facing: 0, moving: true } }));
      for (let t = 0; t < 5; t += DT) p = petStep(p, world({ close, t }));
      const at = p.at;
      for (let t = 5; t < 9; t += DT) p = petStep(p, world({ close, t }));
      expect(p.at).toEqual(at);
      expect(p.moving).toBe(false);
      return across(p.at, { x: 0, z: 0 });
    });
    expect(gaps[0]).toBeGreaterThan(gaps[1]);
    expect(gaps[1]).toBeGreaterThan(gaps[2]);
    expect(gaps[2]).toBeGreaterThan(0.9); // beside you, not on you
  });
  it("walks where you walked, not through what you went round", () => {
    let p = petBeside(world({ abreast: false, you: { x: 0, z: 0, facing: Math.PI / 2, moving: true } }));
    const path: [number, number][] = [];
    for (let s = 0; s < 6; s += 0.05) path.push([s, 0]);
    for (let s = 0; s < 6; s += 0.05) path.push([6, s]);
    for (const [x, z] of path) {
      p = petStep(p, world({ abreast: false, dt: 0.02, you: { x, z, facing: 0, moving: true } }));
      expect(Math.min(Math.abs(p.at.z), Math.abs(p.at.x - 6))).toBeLessThan(0.05);
    }
  });
  it("is at your side again when you are suddenly somewhere else", () => {
    const p = petStep(petBeside(world()), world({ you: { x: 90, z: -40, facing: 0, moving: false } }));
    expect(Math.hypot(p.at.x - 90, p.at.z + 40)).toBeLessThan(2);
  });
  it("takes the clear side", () => {
    const p = seatBy({ x: 0, z: 0 }, { x: 1, z: -1 }, YAW, 1.3, (q) => (q.x > 0 ? 50 : 0));
    expect(p.x).toBeLessThan(0);
  });
  it("sits before you on the first evening, if there is room", () => {
    const right = (q: { x: number; z: number }) => q.x * Math.cos(YAW) - q.z * Math.sin(YAW);
    expect(right(petBeside(world({ front: true, close: 0 })).at)).toBeCloseTo(0.95);
    expect(Math.abs(right(petBeside(world({ front: true, close: 0, cost: (q) => (q.x > 1 && q.z > 0 ? 50 : 0) })).at))).toBeGreaterThan(1.5);
  });
  it("stays where it is while you stroke it", () => {
    const a = petBeside(world({ you: { x: 0, z: 0, facing: 0, moving: true } }));
    const b = petStep(a, world({ held: true, you: { x: 0.2, z: 0, facing: 0, moving: true } }));
    expect(b.at).toEqual(a.at);
    expect(b.moving).toBe(false);
  });
});

describe("its corner", () => {
  const nest = nestHome([{ x: 0, z: 0 }]);
  const corner = { x: 22.5, z: 19.5 };
  it("is near where you stop, and nowhere else", () => {
    expect(toysNear(corner, nest, { yarn: true, post: true }).map((o) => o.what)).toEqual(["yarn", "post", "nest"]);
    expect(toysNear(corner, nest, { yarn: false, post: false }).map((o) => o.what)).toEqual(["nest"]);
    expect(toysNear({ x: -1.5, z: 19.5 }, nest, { yarn: true, post: true })).toEqual([]);
    expect(toysNear(corner, null, { yarn: true, post: true })).toEqual([]);
  });
  it("is on the side of the month with nothing against it, clear of every plot", () => {
    for (let months = 1; months <= 14; months += 1) {
      const metrics = Array.from({ length: months }, (_, i) => {
        const date = new Date(Date.UTC(2025, i, 10)).toISOString().slice(0, 10);
        return { file: `${date}.md`, date, words: 100, mtime: 0 };
      });
      const { blocks } = planCity(metrics, Date.UTC(2025, months - 1, 11));
      const at = nestHome(blocks);
      const here = blocks[blocks.length - 1];
      const stops = [{ x: here.x - 1.5, z: here.z + 19.5 }, { x: here.x + 22.5, z: here.z + 19.5 }];
      expect(stops.some((s) => toysNear(s, at, { yarn: true, post: true }).length === 3), `${months}`).toBe(true);
      for (const b of blocks) expect(Math.max(b.x - at.x, at.x - b.x - 21, b.z - at.z, at.z - b.z - 18), `${months}`).toBeGreaterThan(3);
    }
  });
  it("is played with one thing after another, and left when you go", () => {
    const you = { ...corner, facing: 0, moving: false };
    const toys = toysNear(corner, nest, { yarn: true, post: true });
    let p = petBeside(world({ you }));
    const done: string[] = [];
    for (let t = 0; t < PLAY_SECONDS * 5; t += DT) {
      p = petStep(p, world({ you, toys, t }));
      if (p.play?.since != null && done.at(-1) !== p.play.what) done.push(p.play.what);
    }
    expect(done).toEqual(["yarn", "post", "nest"]);
    p = petStep(p, world({ you: { ...you, x: you.x - 0.1, moving: true }, toys }));
    expect(p.play).toBeNull();
  });
});

describe("how it is drawn", () => {
  it.each(PET_WEARS)("has every frame, with legal pixels and even rows (%s)", (wear) => {
    for (const close of [0, 1]) {
      const all = composePet(wear, close);
      for (const f of ["S_i", "S_f", "S_a", "S_b", "S_p", "E_i", "E_f", "E_a", "E_b", "E_p", "N_i", "N_a", "N_b", "N_p"])
        expect(all[`pet_${f}`], f).toBeTruthy();
      for (const [name, rows] of Object.entries(all))
        for (const row of rows) {
          expect(row.length, name).toBe(rows[0].length);
          expect([...row].every((ch) => ch === "." || ALL_INK[inkAt(ch)] !== undefined), name).toBe(true);
        }
      expect(() => buildAtlas(all)).not.toThrow();
    }
  });
  const amber = (rows: string[]) => rows.join("").replace(/[^a-j]/g, "").length;
  it.each(PET_WEARS)("has its amber bell on, whatever else it wears (%s)", (wear) => {
    const all = composePet(wear, 1);
    for (const f of ["S_i", "S_a", "E_i", "E_a", "S_shut"]) expect(amber(all[`pet_${f}`]), f).toBeGreaterThan(0);
    for (const f of ["pet_curl", "pet_window"]) expect(amber(all[f]), f).toBeGreaterThan(0);
  });
  it("is paler than the strays, who stay as they were and wear nothing", () => {
    const most = (rows: string[]) => {
      const n: Record<string, number> = {};
      for (const ch of rows.join("")) if (ch !== "." && ch !== "0") n[ch] = (n[ch] ?? 0) + 1;
      return Object.entries(n).sort((a, b) => b[1] - a[1])[0][0];
    };
    for (const f of ["S_i", "E_a", "N_b"]) {
      expect(most(composePet()[`pet_${f}`])).toBe("5");
      expect(most(SPRITES[`cat_${f}`])).toBe("4");
      expect(amber(SPRITES[`cat_${f}`])).toBe(0);
    }
  });
  it("puts the bell on the amber ramp in the atlas, and refuses other characters", () => {
    const { data, frames, size } = buildAtlas(composePet());
    const inks = (name: string) => {
      const { x, y, w, h } = frames[name];
      const seen = new Set<number>();
      for (let j = y; j < y + h; j += 1) for (let i = x; i < x + w; i += 1) seen.add(Math.floor((data[(j * size + i) * 4 + 3] / 255) * 32));
      return [...seen].filter((i) => i >= 10 && i < 20).sort();
    };
    expect(inks("pet_S_i")).toEqual([14, 15, 17]); // e, f, h
    expect(inks("cat_S_i")).toEqual([]);
    for (const bad of ["k", ":", "A", " "]) expect(() => buildAtlas({ x: [bad] })).toThrow("bad pixel");
  });
});
