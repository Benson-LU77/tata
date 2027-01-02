import { describe, expect, it } from "vitest";
import { SPRITES } from "../sprites/data";
import { inkAt } from "../sprites/ink";
import {
  type Strip, BARE, WIDE, cinemaSolid, gantrySolid, houseSolid, laid, nestSolid, observatorySolid, painted, rideSolid, rocketSolid, shaped, tramSolid,
} from "../sprites/solid";
import { THICK, railed, sawn } from "../sprites/thick";

const ALL: [string, () => Strip[]][] = [
  ["house", () => houseSolid("home")],
  ["box", () => nestSolid("orn_petbox")],
  ["cat house", () => nestSolid("orn_pethouse")],
  ...Array.from({ length: 8 }, (_, n): [string, () => Strip[]] => [`cinema ${n}`, () => cinemaSolid(n)]),
  ["tram", tramSolid],
  ["carousel", () => rideSolid(5)],
  ["rocket", () => rocketSolid(0)],
  ["rocket, turned", () => rocketSolid(Math.PI / 4)],
  ["gantry", () => gantrySolid(true)],
  ["gantry, open", () => gantrySolid(false)],
  ...Array.from({ length: 6 }, (_, n): [string, () => Strip[]] => [`observatory ${n}`, () => observatorySolid(n)]),
  ["fence", () => railed(SPRITES.pet_rail_end, true)],
  ...Object.entries(THICK).map(([name, saw]): [string, () => Strip[]] => [name, () => sawn(SPRITES[name], saw)]),
];

describe("the city from the street", () => {
  it.each(ALL)("%s is painted in the city's own inks, each side on its own piece", (_, make) => {
    const strips = make();
    const { at, tall } = laid(strips);
    const taken = new Uint8Array(WIDE * tall);
    strips.forEach(({ w, h }, i) => {
      for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) taken[(at[i][1] + y) * WIDE + at[i][0] + x] += 1;
    });
    expect(taken.every((n) => n < 2)).toBe(true);
    const { data } = painted(strips);
    expect(data.every((v) => v === BARE || (v % 8 === 4 && v < 160))).toBe(true);
    expect(data.some((v) => v !== BARE)).toBe(true);
    const { position, uv, index } = shaped(strips);
    expect([...position, ...uv].every(Number.isFinite)).toBe(true);
    expect(Math.max(...index)).toBe(position.length / 3 - 1);
  });

  it("nothing goes under the ground", () => {
    for (const [name, make] of ALL) {
      const low = Math.min(...make().flatMap((s) => s.posts.flat().map((p) => p[1])));
      // the end of a leaning strut may dip by less than half a drawn pixel
      expect(low, name).toBeGreaterThanOrEqual(-0.5);
    }
  });

  it("keeps every pixel of the drawing on its front", () => {
    for (const [name, saw] of Object.entries(THICK)) {
      const rows = SPRITES[name];
      const fronts = sawn(rows, saw).filter((s) => s.w === rows[0].length && s.h === rows.length && s.posts[0][0][0] < s.posts[1][0][0]);
      rows.forEach((row, y) => [...row].forEach((ch, x) => {
        const seen = fronts.map((f) => f.ink((x + 0.5) / row.length, 1 - (y + 0.5) / rows.length)).filter((c) => c !== null);
        expect(new Set(seen), `${name} ${x},${y}`).toEqual(new Set(ch === "." ? [] : [ch]));
      }));
      expect(rows.join("").replaceAll(".", "").split("").every((c) => inkAt(c) < 20)).toBe(true);
    }
  });

  it("turns the outside of a wall outwards", () => {
    // the south wall of the house faces south, its east wall east
    const out = (s: Strip) => {
      const [[a, b], [c]] = s.posts;
      const [u, v] = [c.map((n, i) => n - a[i]), b.map((n, i) => n - a[i])];
      return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    };
    const [south, east] = houseSolid("shut").map(out);
    expect(south[2]).toBeGreaterThan(0);
    expect(east[0]).toBeGreaterThan(0);
    for (const s of observatorySolid(0).slice(0, 1)) expect(out(s)[2]).toBeGreaterThan(0);
  });
});
