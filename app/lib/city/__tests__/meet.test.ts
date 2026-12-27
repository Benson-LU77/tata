import { describe, expect, it } from "vitest";
import { MEET_CLOSE, MEET_SIDE, across, behind, meetSpot } from "../meet";

const them = { x: 10, z: -4 };
const turns = Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12);

describe("where you stand to talk", () => {
  it("never puts one of you behind the other, however the city is turned", () => {
    for (const yaw of turns) {
      for (const from of turns) {
        const you = { x: them.x + Math.sin(from) * 6, z: them.z + Math.cos(from) * 6 };
        const p = meetSpot(them, you, yaw);
        expect(across(p, them, yaw)).toBeCloseTo(MEET_SIDE, 6);
        expect(Math.hypot(p.x - them.x, p.z - them.z)).toBeLessThan(2.1);
      }
    }
    expect(MEET_CLOSE).toBeLessThan(MEET_SIDE);
  });

  it("stops on the side you came from", () => {
    for (const yaw of turns) {
      const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
      const you = { x: them.x + right.x * 7, z: them.z + right.z * 7 };
      const p = meetSpot(them, you, yaw);
      expect((p.x - them.x) * right.x + (p.z - them.z) * right.z).toBeGreaterThan(0);
    }
  });

  it("goes round to the other side rather than stand in a wall", () => {
    const you = { x: them.x + 7, z: them.z };
    const p = meetSpot(them, you, 0, (q) => (q.x > them.x ? 50 : 0));
    expect(p.x).toBeLessThan(them.x);
  });

  it("does not hang on the side of a rocket: the clear side, from any corner", () => {
    for (const yaw of turns) {
      const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
      const near = { x: Math.sin(yaw), z: Math.cos(yaw) };
      // it stands nearer to you than they do, a step to their right
      const tall = { x: them.x + right.x * 1.6 + near.x * 2, z: them.z + right.z * 1.6 + near.z * 2 };
      const you = { x: them.x + right.x * 7, z: them.z + right.z * 7 };
      expect(behind(meetSpot(them, you, yaw), tall, yaw)).toBe(true);
      expect(behind(meetSpot(them, you, yaw, (q) => (behind(q, tall, yaw) ? 12 : 0)), tall, yaw)).toBe(false);
      // in front of it is fine
      expect(behind({ x: tall.x + near.x, z: tall.z + near.z }, tall, yaw)).toBe(false);
    }
  });
});
