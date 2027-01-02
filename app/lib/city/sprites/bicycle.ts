/**
 * The bicycle, and you on it. Worked out in the round: every part has a place
 * ahead, to your left and up, so it is the same bicycle from wherever you see
 * it, and it comes round a corner a little at a time. With you on it, it is one
 * drawing: it stays grey and you stay amber, so your inks are written out on
 * the amber ramp and the shader leaves both alone.
 */
type V = [number, number, number]; // ahead, to your left, up; in drawn pixels
/** drawings for the ways it can face, all the way round; the left ones are the
 *  right ones in a mirror */
export const HEADINGS = 32;
/** drawings to one turn of the pedals */
export const PEDALS = 12;
/** how far one turn of them takes you */
const TURN = 3.6;
/** how much higher you sit than you stand */
export const SADDLE = 3;
const DEEP = Math.sin(0.62); // how much of the ground's depth the camera sees
const R = 4.9;
const HUB = 5.4;
const REAR = -6.8;
const FORE = 7;
const W = 30;
const H = 38;
const GROUND = 31;
/** how high you sit, and hold on */
const SEAT = 8.8;
const BARS = 11;
/** in the street the bicycle is a real one (rides.ts) and only you are drawn:
 *  seen level, sat on that saddle, your feet where its pedals are */
const REAL = { SEAT: 9.6, CRANK: 5.6, PEDAL: 1.9, GRIP: 11.9 };
export const BEATS = 8;
/** rows below the spot it stands on, for the nearer wheel */
export const RIDE_FOOT = H - GROUND;
export const RIDE_ROWS = GROUND;

export const rideFrame = (way: number, rode: number): string =>
  `ride_${way}_${Math.floor((rode / TURN) * PEDALS + 1e-6) % PEDALS}`;

/** the drawing for a heading, counted from straight towards the camera */
export function headed(rel: number): { way: number; mirror: 0 | 1 } {
  const i = ((Math.round((rel / (Math.PI * 2)) * HEADINGS) % HEADINGS) + HEADINGS) % HEADINGS;
  return i > HEADINGS / 2 ? { way: HEADINGS - i, mirror: 1 } : { way: i, mirror: 0 };
}

/** `n`: 0 towards you, 8 to the right, 16 away; `beat`: how far the pedals are
 *  round; `alone`: you without the bicycle, for the street */
export function drawRide(n: number, beat: number, you: Record<string, string[]> | null, alone = false): string[] {
  const by = (n / HEADINGS) * Math.PI * 2;
  const [s, c] = [Math.sin(by), Math.cos(by)];
  const ink = Array.from({ length: H }, () => Array<string>(W).fill("."));
  const near = Array.from({ length: H }, () => Array<number>(W).fill(-1e9));
  const at = ([a, b, z]: V) => {
    const [x, d] = [a * s + b * c, a * c - b * s];
    return { x: W / 2 - 0.5 + x, y: GROUND - 0.5 + (alone ? 0 : d * DEEP) - z, t: d + z * 0.05 };
  };
  const dot = (x: number, y: number, t: number, ch: string) => {
    const [i, j] = [Math.round(x), Math.round(y)];
    if (ch === "." || i < 0 || j < 0 || i >= W || j >= H || t < near[j][i]) return;
    ink[j][i] = ch;
    near[j][i] = t;
  };
  const line = (p: V, q: V, ch: string, over = 0) => {
    const [a, b] = [at(p), at(q)];
    const k = Math.max(1, Math.ceil(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))));
    for (let i = 0; i <= k; i += 1) {
      const f = i / k;
      dot(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.t + (b.t - a.t) * f + over, ch);
    }
  };
  const GRIP = 4.2;
  const hollow: [number, number][] = [];
  const turn = (beat / PEDALS) * Math.PI * 2;
  /** where the real one is in front of your far leg */
  const TUBE = "#";
  if (alone) {
    for (const [p, q] of [[[-3, 0, 9.6], [0, 0, 5.6]], [[0, 0, 5.6], [4, 0, 10]], [[-7, 0, 4.9], [0, 0, 5.6]], [[-7, 0, 6], [0, 0, 6.4]]] as [V, V][]) if (Math.abs(s) > 0.5) line(p, q, TUBE);
  } else {
    for (const hub of [REAR, FORE]) {
      // seen from an angle a tyre is a line; from the end you see it has a width
      const wide = Math.abs(s) < 0.45 ? [0.5, -0.5] : [0];
      for (const b of wide) {
        for (let i = 0; i < 64; i += 1) {
          const a = (i / 64) * Math.PI * 2;
          const p = at([hub + Math.cos(a) * R, b, HUB + Math.sin(a) * R]);
          const lug = wide.length > 1 && (((i / 8 - turn * 4 / Math.PI) % 2) + 2) % 2 < 0.6;
          dot(p.x, p.y, p.t, lug ? "4" : Math.sin(a) > -0.2 ? "9" : "8");
        }
      }
      if (wide.length === 1) {
        for (const a of [turn, turn + Math.PI / 2]) {
          const [i, j] = [Math.cos(a) * (R - 1), Math.sin(a) * (R - 1)];
          line([hub - i, 0, HUB - j], [hub + i, 0, HUB + j], "4", -0.2);
        }
        for (let r = 0; r < R; r += 0.8) for (let i = 0; i < 28; i += 1) {
          const a = (i / 28) * Math.PI * 2;
          const p = at([hub + Math.cos(a) * r, 0, HUB + Math.sin(a) * r]);
          hollow.push([Math.round(p.x), Math.round(p.y)]);
        }
      }
      line([hub, 0, HUB], [hub, 0, HUB], "7", 0.2);
    }
    const [crank, seat, head]: V[] = [[0, 0, 5.4], [-3, 0, 9.2], [4.6, 0, 10]];
    line([REAR, 0, HUB], crank, "6");
    line([REAR, 0, HUB], seat, "6");
    line(seat, crank, "6");
    line(crank, head, "6");
    line([-2.7, 0, 8.8], head, "7");
    line([FORE, 0, HUB], [4.2, 0, BARS], "7");
    line([4.2, GRIP, BARS], [4.2, -GRIP, BARS], "7", 0.1);
    // a lamp on the front, and a light on the back
    for (const z of [10, 11]) line([6, 0.5, z], [6, -0.5, z], z > 10 ? "7" : "9", 0.6);
    line([-9.6, 0, 9.6], [-9.6, 0, 8.6], "7", 0.4);
    line([REAR - 2, 0, 10.6], [-9.6, 0, 9.6], "5");
  }

  if (you) {
    const amber = (ch: string) => (/[0-9]/.test(ch) ? "abcdefghij"[Number(ch)] : ch);
    const away = Math.abs(by > Math.PI ? 2 * Math.PI - by : by);
    const kind = away < 1.2 ? "S" : away < 1.95 ? "E" : "N";
    const slant = kind === "S" && away > 0.35;
    const rows = you[`you_${kind}_i`].slice(0, 19).map((r, j) => {
      let q = [...r];
      if (slant && (j === 10 || j === 11)) q = [...q.slice(0, 3), q[11], ...q.slice(3, 11), ...q.slice(12)];
      // your arms are on the bars
      if (kind !== "E" && j > 13) q = q.map((ch, i) => (i < 3 || i > 12 ? "." : (i === 3 || i === 12) && ch !== "." ? "0" : ch));
      return q;
    });
    const dip = Math.sin(turn * 2) > 0 ? 1 : 0;
    const hip = at([-2.6, 0, alone ? REAL.SEAT : SEAT]);
    const [x0, y0] = [Math.round(hip.x - 7.5), Math.round(hip.y) - 18 + dip];
    rows.forEach((r, j) => r.forEach((ch, i) => dot(x0 + i, y0 + j, hip.t, amber(ch))));
    const [sleeve, hand] = [amber(you.you_S_i[16][4]), amber("6")];
    /** your trousers, a step below your coat */
    const darker = (ch: string) => ({ d: "c", e: "d", i: "d", f: "i", j: "e", g: "f", h: "g" })[ch] ?? ch;
    /** an arm or a leg: strokes, with a dark edge, so it shows against your coat */
    const floor = alone ? H : Math.round(hip.y) + 4; // and no lower than on your feet
    const limb = (over: number, ...strokes: [V, V, string][]) => {
      const done: [number, number, number, string][] = [];
      for (const [p, q, ch] of strokes) {
        const [m, n2] = [at(p), at(q)];
        const k = Math.max(1, Math.ceil(Math.max(Math.abs(m.x - n2.x), Math.abs(m.y - n2.y))));
        for (let i = 0; i <= k; i += 1) done.push([Math.round(m.x + ((n2.x - m.x) * i) / k), Math.min(floor, Math.round(m.y + ((n2.y - m.y) * i) / k)), m.t + ((n2.t - m.t) * i) / k + over, ch]);
      }
      const own = new Set(done.map(([x, y]) => `${x} ${y}`));
      for (const [x, y, t] of done) for (const [i, k] of [[1, 0], [-1, 0], [0, 1]]) if (!own.has(`${x + i} ${y + k}`) && ink[y + k]?.[x + i] !== ".") dot(x + i, y + k, t - 0.4, "a");
      for (const [x, y, t, ch] of done) dot(x, y, t, ch);
    };
    for (const side of [1, -1]) {
      const far = side * s > 0.3; // the side turned away
      const a = turn + (side > 0 ? Math.PI : 0);
      // short legs: high pedals
      const pedal: V = alone ? [Math.cos(a) * REAL.PEDAL, side * 2.6, REAL.CRANK + 0.9 - Math.sin(a) * REAL.PEDAL] : [Math.cos(a) * 1.5, side * 2.4, 6.2 - Math.sin(a) * 0.8];
      const top: V = alone ? [-1.4, side * 2.2, 9] : [-1.2, side * 2.2, 7.4];
      const cloth = far ? "c" : darker(amber(you.you_S_i[20][5]));
      const shoe = far ? "d" : amber(you.you_S_i[22][5]);
      const wider = (p: V, i: number): V => [p[0] + i * Math.abs(s), p[1] + i * c * side * Math.sign(c || 1), p[2]];
      limb(0.8, ...[0, 1].flatMap((i): [V, V, string][] => [[wider(top, i), wider(pedal, i), cloth]]),
        ...[0, 1, 2].map((i): [V, V, string] => { const p = wider(pedal, i - 0.4); return [[p[0], p[1], p[2] - 1], [p[0], p[1], p[2] - 1], shoe]; }));
      if (side * s > 0.75) continue; // behind you, that arm
      const shoulder: V = [-2, side * 4.4, (alone ? 12.8 : 11.8) - dip];
      const grip: V = alone ? [2.8, side * 4.5, REAL.GRIP] : [3.6, side * GRIP, BARS + 0.4];
      limb(1, [shoulder, grip, sleeve], [[shoulder[0], shoulder[1], shoulder[2] - 1], [grip[0] - 1, grip[1], grip[2] - 1], sleeve], [grip, grip, hand]);
    }
  }
  // dark through the wheels where there is nothing behind them, and all round
  const out = ink.map((r) => [...r]);
  const drawn = (x: number, y: number) => {
    const ch = ink[y]?.[x];
    return ch !== undefined && ch !== "." && ch !== "a" && ch !== TUBE;
  };
  for (const [i, j] of hollow) if (ink[j]?.[i] === ".") out[j][i] = "0";
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1)
    if (ink[y][x] === "." && (drawn(x + 1, y) || drawn(x - 1, y) || drawn(x, y + 1) || drawn(x, y - 1))) out[y][x] = "0";
  if (alone) return out.slice(1, 30).map((r) => r.slice(3, 27).join("").replaceAll(TUBE, "."));
  return out.map((r) => r.join(""));
}

/** you on the real one, to stand a drawn pixel above the ground. The left ones
 *  are the right ones in a mirror, with the other foot down */
export const onRealBike = (rel: number, rode: number): { name: string; mirror: 0 | 1 } => {
  const { way, mirror } = headed(rel);
  const beat = Math.round((rode / TURN) * BEATS) + (mirror ? BEATS / 2 : 0);
  return { name: `hero_pedal_${way}_${((beat % BEATS) + BEATS) % BEATS}`, mirror };
};

/** stood by the street, with nobody on it */
export const parkedBicycle = (): string[] => {
  const rows = drawRide(HEADINGS / 4, 0, null).filter((r) => /[^.]/.test(r));
  const [a, z] = [Math.min(...rows.map((r) => r.search(/[^.]/)).filter((i) => i >= 0)), Math.max(...rows.map((r) => r.replace(/\.+$/, "").length))];
  return rows.map((r) => r.slice(a, z));
};

export function ridePoses(you: Record<string, string[]>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (let way = 0; way <= HEADINGS / 2; way += 1)
    for (let i = 0; i < PEDALS; i += 1) out[`ride_${way}_${i}`] = drawRide(way, i, you);
  return out;
}
/** and the same without the bicycle */
export function pedalPoses(you: Record<string, string[]>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (let way = 0; way <= HEADINGS / 2; way += 1)
    for (let i = 0; i < BEATS; i += 1) out[`hero_pedal_${way}_${i}`] = drawRide(way, (i / BEATS) * PEDALS, you, true);
  return out;
}
