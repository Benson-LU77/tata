/**
 * Out in the rain: the same people, with an umbrella up. The arm that hung is
 * bent and its hand is round the stick, so each of them is drawn again whole -
 * from the front, the side and behind, and through the step.
 */
type G = string[][];
const BROLLY_W = 38, BROLLY_H = 39, OX = 11, OY = 15;
/** pictures to a round of drops coming off your umbrella */
export const DRIPS = 6;
/** how many rows the canopy stands above the crown of a hat */
export const LID = 11;
const skin = (c: string) => c === "6" || c === "9";
const amber = (c: string) => (/[0-9]/.test(c) ? String.fromCharCode(97 + Number(c)) : c);
const put = (g: G, x: number, y: number, c: string) => { if (g[y]?.[x] !== undefined) g[y][x] = c; };

/** five panels, lit from the upper left; the ribs draw together at the top.
 *  `cx`: the middle; `cy`: the row its rim is on; `f`: which drop is falling */
function canopy(g: G, cx: number, cy: number, f: number, tone: number) {
  const R = 12, PW = 5, TOP = 8;
  const ink = ["695843", "958442", "584332"][tone], dim = ["984332", "843321", "433221"][tone];
  for (let x = -R; x <= R; x += 1) {
    const top = cy - Math.round(TOP * Math.sqrt(Math.max(0, 1 - (x / (R + 0.6)) ** 2)));
    const m = (x + R) % PW;
    const low = cy + (m === 0 ? 2 : m === 1 || m === 4 ? 1 : 0);
    for (let y = low + 1; y <= cy + 2; y += 1) if (Math.abs(x) < R - 1) put(g, cx + x, y, "1");
    if (Math.abs(x) < R - 1) put(g, cx + x, cy + 3, "0");
    for (let y = top; y <= low; y += 1) {
      const k = Math.max(0.16, Math.sqrt(Math.max(0, 1 - ((cy - y) / (TOP + 0.6)) ** 2)));
      const u = Math.min(R, Math.max(-R, x / k)), n = Math.min(4, Math.floor((u + R) / PW));
      const rib = (u + R) % PW < 0.8 / k && u > -R + 1;
      put(g, cx + x, y, y === top || Math.abs(x) === R || y >= low ? "0" : y === top + 1 && n < 3 && tone === 0 ? "6" : rib ? dim[n] : ink[n]);
    }
  }
  put(g, cx, cy - TOP - 2, "0");
  for (const d of [-1, 1]) put(g, cx + d, cy - TOP - 1, "0");
  put(g, cx, cy - TOP - 1, tone ? "5" : "6");
  if (f < 0) return;
  // the tips let go of a drop in turn, and the rain jumps where it lands
  [-12, -7, 8, 12].forEach((x, j) => { const a = (f + j * 2) % DRIPS; if (a < 4) { put(g, cx + x, cy + 3 + a * 3, "5"); put(g, cx + x, cy + 4 + a * 3, "7"); } });
  [[-8, 6], [-2, 8], [4, 8], [9, 5]].forEach(([x, h], j) => {
    const a = (f + j * 5) % DRIPS;
    if (a === 0) put(g, cx + x, cy - h - 2, "9");
    if (a === 1) for (const d of [-1, 2]) put(g, cx + x + d, cy - h - 3, "5");
    if (a === 2) for (const d of [-2, 3]) put(g, cx + x + d, cy - h - 2, "4");
  });
}

/** one of them, one way round, at one point of the step */
function under(body: string[], dir: "S" | "E" | "N", beat: string, f: number, tone: number, you: boolean): string[] {
  const dye = you ? amber : (c: string) => c;
  const src = body.map((r) => [...(dir === "N" ? [...r].reverse().join("") : r)]); // behind is the front the other way round
  const dip = beat === "i" ? 0 : 1;
  const sleeve = dir === "E" ? [src[16 + dip][6], src[16 + dip][8]] : [src[15 + dip][4], src[16 + dip][4]];
  const [lit, dark] = [sleeve.find((c) => /[34578]/.test(c)) ?? "4", "3"];
  // the hand that hung there has gone up
  for (let y = 17; y <= 19 + dip; y += 1) for (let x = dir === "E" ? 3 : 2; x <= (dir === "E" ? 11 : 4); x += 1) if (skin(src[y][x])) src[y][x] = dir === "E" ? "4" : lit;
  const g: G = Array.from({ length: BROLLY_H }, () => Array<string>(BROLLY_W).fill("."));
  src.forEach((r, y) => r.forEach((c, x) => { if (c !== ".") put(g, OX + x, OY + y, dye(c)); }));
  const Y = OY + dip;
  const rim = Y - 1; // it comes down to the crown of a hat, and never over a brow
  // where the hand is, and the middle of the canopy over them both
  const [hx, hy] = dir === "E" ? [OX + 15, Y + 15] : [OX - 1, Y + 15];
  const cx = dir === "E" ? OX + 10 : OX + 5;
  // the stick
  for (let y = rim; y < hy + 4; y += 1) {
    for (const d of [-1, 1]) put(g, hx + d, y, "0");
    put(g, hx, y, "6");
  }
  put(g, hx, hy + 4, "0");
  // the forearm, up from the elbow
  const arm = dir === "E" ? [[7, 17], [8, 17], [9, 17], [10, 17], [11, 16], [12, 16], [13, 15]] : [[3, 17], [2, 17], [1, 16]];
  const at = arm.map(([x, y]) => [OX + x, Y + y]);
  for (const [x, y] of at.slice(1)) for (let b = -1; b < 3; b += 1) for (let a = -1; a < 2; a += 1) if (b < 0 || b > 1) put(g, x + (b > 1 ? 0 : a), y + b, dye("0"));
  for (const [x, y] of at) { put(g, x, y, dye(lit)); put(g, x, y + 1, dye(dark)); }
  // and the hand round it
  for (let x = -2; x <= 2; x += 1) for (let y = -2; y <= 2; y += 1) if (Math.abs(x) + Math.abs(y) < 4) put(g, hx + x, hy + y, dye("0"));
  for (let x = -1; x <= 1; x += 1) for (let y = -1; y <= 1; y += 1) put(g, hx + x, hy + y, dye(y === 1 ? "9" : "6"));
  const [jx, jy] = at[at.length - 1]; // where the cuff meets it
  const cuff = dir === "E" ? 1 : -1;
  put(g, jx, jy, dye(lit)); put(g, jx + cuff, jy, dye("6"));
  if (dir === "N") g.forEach((r) => r.reverse());
  canopy(g, dir === "N" ? BROLLY_W - 1 - cx : cx, rim, f, tone); // the light stays where it is
  return g.map((r) => r.join(""));
}

/** the same picture with the umbrella up. `f`: which drop is falling off yours */
export const wetName = (name: string, f: number): string =>
  name.replace(/^(you|npc\d+)_([SEN]_[iab](?:_blink)?)$/, (_, who: string, rest: string) => `${who}_wet_${rest}${who === "you" ? f : ""}`);

/** everybody in the sheet who can walk, under an umbrella */
export function brollies(sheet: Record<string, string[]>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const name of Object.keys(sheet)) {
    const m = /^(you|npc(\d+))_([SEN])_([iab])(_blink)?$/.exec(name);
    if (!m) continue;
    const you = m[1] === "you";
    for (let f = 0; f < (you ? DRIPS : 1); f += 1) {
      out[`${m[1]}_wet_${m[3]}_${m[4]}${m[5] ?? ""}${you ? f : ""}`] = under(sheet[name], m[3] as "S" | "E" | "N", m[4], you ? f : -1, you ? 0 : 1 + (Number(m[2]) % 2), you);
    }
  }
  // a drop comes down: a line, a crown, a ring, and gone
  out.drop_0 = ["...", ".9.", "444"];
  out.drop_1 = ["5...5", ".....", ".454."];
  out.drop_2 = [".444.", "4...4", ".444."];
  out.drop_3 = ["..3.3..", "3.....3", "..3.3.."];
  return out;
}
