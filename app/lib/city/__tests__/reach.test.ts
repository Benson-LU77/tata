/** one arrow at a time, over the nearest thing you can see */

import { describe, expect, it } from "vitest";
import type { Outing, OutingId } from "../outing";
import { type Play, arrowAt, looks, open, staysDown, nearestPlay } from "../reach";

const YOU = { x: 0, z: 0 };
// yaw 0: the lens is at +z, so ahead of you is -z
const see = (all: Play[], was: ReturnType<typeof nearestPlay> = null, boxes: { x: number; z: number; half: number; tall: number }[] = []) =>
  nearestPlay(YOU, 0, 9, 0.25, all, boxes, was);
const at = (id: OutingId, x: number, z: number): Play => ({ id, x, z });
const bench = (x: number, z: number): Play => ({ id: "bench", x, z, bench: { x, z } });

describe("the arrow", () => {
  it("is small from a way off and big beside it", () => {
    expect(see([at("piano", 0, -6)])).toMatchObject({ near: false });
    expect(see([at("piano", 0, -2)])).toMatchObject({ near: true });
    expect(see([at("piano", 0, -40)])).toBeNull();
  });
  it("is over the nearest only", () => {
    expect(see([at("carousel", 0, -9), at("piano", 0.5, -4)])?.at.id).toBe("piano");
  });
  it("does not flicker between two as near as each other", () => {
    const two = [at("swing", -1, -4), at("slide", 1, -4.1)];
    const first = see(two)!;
    expect(first.at.id).toBe("swing");
    const kept = nearestPlay({ x: 0.3, z: 0 }, 0, 9, 0.25, two, [], first);
    expect(kept?.at.id).toBe("swing");
    expect(nearestPlay({ x: 1, z: -3 }, 0, 9, 0.25, two, [], first)?.at.id).toBe("slide");
  });
  it("does not flicker at the edge of beside it", () => {
    const was = see([at("piano", 0, -2)]);
    expect(see([at("piano", 0, -3)])?.near).toBe(false);
    expect(see([at("piano", 0, -3)], was)?.near).toBe(true);
  });
  it("is not over what is out of the picture, or behind a building", () => {
    expect(see([at("piano", 8, -2)])).toBeNull();
    expect(see([at("piano", 0, 10)])).toBeNull();
    const wall = [{ x: 0, z: -3, half: 1, tall: 4 }];
    expect(see([at("piano", 0, -6)], null, wall)).toBeNull();
    // and then the next one has it
    expect(see([at("piano", 0, -6), at("slide", 3.7, -7)], null, wall)?.at.id).toBe("slide");
  });
  it("leaves a bench alone until you are nearly there, and tells them apart", () => {
    expect(see([bench(0, -8)])).toBeNull();
    const was = see([bench(0, -3)]);
    expect(was?.at.bench).toEqual({ x: 0, z: -3 });
    expect(see([bench(0, -3), bench(0, -1.5)], was)?.at.bench).toEqual({ x: 0, z: -1.5 });
  });
  it("sees past what is low", () => {
    expect(open(YOU, { x: 0, z: -6 }, [{ x: 0, z: -3, half: 1, tall: 1 }])).toBe(true);
    expect(open(YOU, { x: 0, z: -6 }, [{ x: 0, z: -3, half: 1, tall: 3 }])).toBe(false);
    expect(open(YOU, { x: 0, z: -6 }, [{ x: 0, z: -9, half: 1, tall: 3 }])).toBe(true);
  });
});

describe("once you are on it", () => {
  const on = (id: OutingId, more: Partial<Outing> = {}): Outing =>
    ({ id, phase: "there", at: { x: 0, z: 0 }, path: [], speed: 2, since: 0, end: 1, facing: 0, ...more });
  it("only the rocket and the balloon go up to the map", () => {
    const all: OutingId[] = ["cinema", "tram", "fireworks", "carousel", "rocket", "aurora", "ferris", "balloon", "observatory", "bench", "house", "bicycle", "swing", "slide", "piano"];
    expect(all.filter((id) => !staysDown(id))).toEqual(["rocket", "balloon"]);
  });
  it("the lens stays where it is, when it can see you from there", () => {
    for (const yaw of [0, 1, -2.4, Math.PI]) expect(looks(on("bench"), YOU, 0, yaw)[0]).toBeCloseTo(yaw);
    expect(looks(on("piano"), YOU, 0, 0.9)[0]).toBeCloseTo(0.9);
    expect(looks(on("ferris"), YOU, 0, 0.4)[0]).toBeCloseTo(0.4);
    expect(looks(on("ferris"), YOU, 0, 2.9)[0]).toBeCloseTo(2.9);
  });
  it("and comes no further round than it takes", () => {
    expect(looks(on("piano"), YOU, 0, 3)[0]).toBeCloseTo(1);
    expect(looks(on("swing"), YOU, 0, Math.PI / 2)[0]).toBeCloseTo(0.8);
    expect(looks(on("tram"), YOU, 0, 0)[0]).toBeCloseTo(Math.PI / 2 - 1);
  });
  it("with somewhere else to look from, when a wall is behind you there", () => {
    expect(looks(on("carousel", { at: { x: 2, z: 0 } }), YOU, 0, 0)[0]).toBeCloseTo(Math.PI / 2 - 0.6);
    expect(looks(on("carousel", { at: { x: 2, z: 0 } }), YOU, 0, 0)).toHaveLength(4);
    expect(looks(on("bicycle"), YOU, 0, 0)).toEqual([]);
  });
});

describe("behind your back", () => {
  it("nothing has an arrow: it would be right up against the glass", () => {
    expect(see([at("tram", 0, 2)])).toBeNull();
    expect(see([at("tram", 2, 0)])).not.toBeNull();
  });
});

describe("where the arrow hangs", () => {
  const piano = at("piano", 0, -3);
  it("is over the top of it", () => {
    const on = arrowAt(piano, 0, () => true);
    expect(on).toMatchObject({ x: 0, z: -3 });
    expect(on.y).toBeGreaterThan(1.5);
  });
  it("comes down into the picture, on this side of a tall thing", () => {
    const on = arrowAt(at("ferris", 0, -3), 0, (p) => p.y < 2);
    expect(on.y).toBeLessThan(2);
    expect(on.z).toBeGreaterThan(-3);
  });
  it("never goes down to the ground", () => {
    expect(arrowAt(piano, 0, () => false).y).toBeGreaterThan(1.1);
  });
});
