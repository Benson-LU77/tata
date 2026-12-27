import { describe, expect, it } from "vitest";
import { STRINGS } from "../../i18n";
import { CITIZENS } from "../npc";
import { composeYou, DEFAULT_LOOK, wholeLook, type YouLook } from "../sprites/compose";
import { OUTFIT_IDS, OUTFITS } from "../sprites/outfits";
import { FIGURE_H, FIGURE_W, HAIR_INK_IDS, PARTS } from "../sprites/parts";

const ids = (slot: string) => PARTS.filter((p) => p.slot === slot).map((p) => p.id);
const BARE: YouLook = { ...DEFAULT_LOOK, hat: "hat.none" };

/** what is wrong with one frame: a bad ink, a ragged row, a stray pixel */
function faults(rows: string[]): string[] {
  const out: string[] = [];
  if (rows.length !== FIGURE_H || rows.some((r) => r.length !== FIGURE_W)) out.push("size");
  if (rows.some((r) => /[^.0-9]/.test(r))) out.push("ink");
  const left = new Set<number>();
  rows.forEach((r, y) => [...r].forEach((ch, x) => ch !== "." && left.add(y * FIGURE_W + x)));
  const todo = [...left].slice(0, 1);
  left.delete(todo[0]);
  while (todo.length) {
    const p = todo.pop()!;
    for (const dy of [-1, 0, 1]) {
      for (const dx of [-1, 0, 1]) {
        const x = (p % FIGURE_W) + dx;
        const q = (Math.floor(p / FIGURE_W) + dy) * FIGURE_W + x;
        if (x >= 0 && x < FIGURE_W && left.delete(q)) todo.push(q);
      }
    }
  }
  if (left.size) out.push("floating");
  return out;
}

const check = (look: YouLook) =>
  Object.entries(composeYou(look)).flatMap(([name, rows]) =>
    faults(rows).map((f) => `${look.outfit} ${look.hat} ${look.hair} ${look.acc} ${name}: ${f}`),
  );

describe("the wardrobe", () => {
  it("draws every outfit with every extra in one piece", () => {
    const bad = OUTFIT_IDS.flatMap((outfit) => ids("acc").flatMap((acc) => check({ ...BARE, outfit, acc })));
    expect(bad).toEqual([]);
  });

  it("draws every hat on every head in one piece, eyes showing", () => {
    const bad: string[] = [];
    for (const hat of ids("hat")) {
      for (const hair of ids("hair")) {
        const look = { ...BARE, hat, hair };
        bad.push(...check(look));
        const you = composeYou(look);
        if (you.you_S_i[11][5] !== "1" || you.you_S_i[11][10] !== "1" || you.you_E_i[11][10] !== "1") {
          bad.push(`${hat} ${hair}: eyes`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it("dresses an old save exactly as the coat it was wearing", () => {
    const old: YouLook = { hat: "hat.beanie", hair: "hair.long", acc: "acc.scarf", tone: 3 };
    expect(wholeLook(old)).toEqual({ ...old, outfit: "coat", hairInk: "dark", hatTone: 3 });
    expect(composeYou(old)).toEqual(composeYou({ ...old, outfit: "coat", hairInk: "dark", hatTone: 3 }));
  });

  it("dyes the hat and the clothes apart", () => {
    const split = composeYou({ ...DEFAULT_LOOK, tone: 0, hatTone: 4 }).you_S_i;
    expect(split.slice(0, 5)).toEqual(composeYou({ ...DEFAULT_LOOK, tone: 4 }).you_S_i.slice(0, 5));
    expect(split.slice(15)).toEqual(composeYou({ ...DEFAULT_LOOK, tone: 0 }).you_S_i.slice(15));
  });

  it("still draws someone when a save names things this version lacks", () => {
    const odd = { hat: "hat.x", hair: "hair.x", acc: "acc.x", tone: 9, outfit: "x", hairInk: "x" } as unknown as YouLook;
    expect(check(odd)).toEqual([]);
  });

  it("has a plain name and a line for everything, in both languages", () => {
    const keys = [
      ...PARTS.map((p) => p.id),
      ...OUTFIT_IDS.map((id) => "outfit." + id),
    ].flatMap((id) => [`part.${id}.name`, `part.${id}.line`]);
    keys.push(...HAIR_INK_IDS.map((id) => "mirror.hair." + id));
    for (const lang of ["en", "zh"] as const) expect(keys.filter((k) => !STRINGS[lang][k])).toEqual([]);
  });

  it("starts you with something in every drawer, and prices the rest in a night or two", () => {
    expect(OUTFITS.coat.cost).toBe(0);
    for (const slot of ["hat", "hair", "acc"]) expect(PARTS.some((p) => p.slot === slot && p.cost === 0)).toBe(true);
    const costs = [...PARTS, ...Object.values(OUTFITS)].map((p) => p.cost).filter((c) => c > 0);
    expect(Math.min(...costs)).toBeGreaterThanOrEqual(30);
    expect(Math.max(...costs)).toBeLessThanOrEqual(90);
  });

  it("knows every part the citizens wear", () => {
    const all = new Set(PARTS.map((p) => p.id));
    expect(CITIZENS.flatMap((c) => [c.hat, c.hair, c.acc]).filter((id) => !all.has(id))).toEqual([]);
  });
});
