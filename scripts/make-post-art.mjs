/**
 * Poster-sized renders of the city's cast, straight from the sprite
 * source — no redrawing, no tracing. Whatever data.ts says the cat looks
 * like tonight is what comes out, blown up on an integer scale so every
 * pixel stays a square.
 *
 * Output: ~/Claude/Tata-post/*.png
 *
 *   node scripts/make-post-art.mjs
 */

import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/* the eight greys the whole city is painted with */
const PAL = ["#06070a", "#0d0f13", "#171a20", "#2a2e36", "#4a4f59", "#8b9099", "#c9ccd2", "#f2f3f5"];

/* ---------- read the sprites from the source of truth ---------------- */

const src = readFileSync(join(ROOT, "app/lib/city/sprites/data.ts"), "utf8");
const SPRITES = {};
for (const m of src.matchAll(/(\w+):\s*\[([\s\S]*?)\]/g)) {
  const rows = [...m[2].matchAll(/"([^"]*)"/g)].map((r) => r[1]);
  if (rows.length) SPRITES[m[1]] = rows;
}

function sprite(name) {
  const s = SPRITES[name];
  if (!s) throw new Error(`sprite not found: ${name}`);
  return s;
}

/* ---------- canvas --------------------------------------------------- */

function canvas(w, h) {
  return { w, h, px: new Uint8Array(w * h * 4) };
}

function hex(c) {
  return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
}

function fill(c, colour) {
  const [r, g, b] = hex(colour);
  for (let i = 0; i < c.w * c.h; i += 1) {
    c.px[i * 4] = r;
    c.px[i * 4 + 1] = g;
    c.px[i * 4 + 2] = b;
    c.px[i * 4 + 3] = 255;
  }
}

function dot(c, x, y, colour, alpha = 255) {
  if (x < 0 || y < 0 || x >= c.w || y >= c.h) return;
  const [r, g, b] = hex(colour);
  const o = (y * c.w + x) * 4;
  c.px[o] = r;
  c.px[o + 1] = g;
  c.px[o + 2] = b;
  c.px[o + 3] = alpha;
}

/** stamp a sprite at an integer scale — squares stay squares */
function stamp(c, rows, ox, oy, scale) {
  for (let y = 0; y < rows.length; y += 1) {
    for (let x = 0; x < rows[y].length; x += 1) {
      const ch = rows[y][x];
      if (ch === "." || ch === undefined) continue;
      const colour = PAL[ch.charCodeAt(0) - 48] ?? PAL[4];
      for (let dy = 0; dy < scale; dy += 1) {
        for (let dx = 0; dx < scale; dx += 1) {
          dot(c, ox + x * scale + dx, oy + y * scale + dy, colour);
        }
      }
    }
  }
}

/** the night sky, sparse — the same seed draws the same stars twice */
function stars(c, seed, count) {
  let a = seed >>> 0;
  const rnd = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const CELL = 6;
  for (let i = 0; i < count; i += 1) {
    const gx = Math.floor(rnd() * (c.w / CELL));
    const gy = Math.floor(rnd() * (c.h / CELL));
    const k = rnd();
    const colour = k < 0.1 ? PAL[7] : k < 0.35 ? PAL[6] : k < 0.72 ? PAL[5] : PAL[3];
    for (let dy = 0; dy < CELL; dy += 1) {
      for (let dx = 0; dx < CELL; dx += 1) {
        dot(c, gx * CELL + dx, gy * CELL + dy, colour);
      }
    }
  }
}

/* ---------- PNG ------------------------------------------------------- */

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function write(c, path) {
  const raw = Buffer.alloc(c.h * (c.w * 4 + 1));
  for (let y = 0; y < c.h; y += 1) {
    const rowStart = y * (c.w * 4 + 1);
    raw[rowStart] = 0; // filter: none
    Buffer.from(c.px.buffer, y * c.w * 4, c.w * 4).copy(raw, rowStart + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(c.w, 0);
  ihdr.writeUInt32BE(c.h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6; // truecolour + alpha
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  writeFileSync(path, png);
  return png.length;
}

/* ---------- the pieces ----------------------------------------------- */

const dir = join(homedir(), "Claude", "Tata-post");
mkdirSync(dir, { recursive: true });
const made = [];

/** one cat, sitting, facing you — transparent, drop it anywhere */
{
  const rows = sprite("cat_S_i");
  const S = 150;
  const c = canvas(rows[0].length * S, rows.length * S);
  stamp(c, rows, 0, 0, S);
  made.push(["cat.png", c.w, c.h, write(c, join(dir, "cat.png"))]);
}

/** the same cat, sitting on a street at night — ready to post as-is.
 *  It needs the ground: the sprite's outline is PAL[0], the same black
 *  as the sky, so against bare night the cat loses its edges and reads
 *  as a floating smudge. Pavement is what makes the shape. */
{
  const rows = sprite("cat_S_i");
  const S = 80;
  const c = canvas(1200, 1200);
  // the horizon sits high on purpose: the cat's ears and outline are
  // PAL[0], invisible against sky, so the whole animal has to stand
  // against pavement for its silhouette to survive
  const HORIZON = 250;

  fill(c, PAL[0]);
  stars(c, 5150, 70);

  // pavement, brightening toward the front, with the plaza's seams
  const CELL = 6;
  for (let y = HORIZON; y < c.h; y += CELL) {
    const depth = (y - HORIZON) / (c.h - HORIZON);
    for (let x = 0; x < c.w; x += CELL) {
      const seam = (Math.floor(x / CELL) + Math.floor(y / CELL)) % Math.round(10 + depth * 26) === 0;
      const colour = seam ? PAL[3] : depth < 0.06 ? PAL[3] : PAL[2];
      for (let dy = 0; dy < CELL; dy += 1) {
        for (let dx = 0; dx < CELL; dx += 1) dot(c, x + dx, y + dy, colour);
      }
    }
  }

  // one lamp off to the side, because this city is never wholly cold
  const [ar, ag, ab] = [224, 168, 79];
  for (let y = 300; y < 780; y += CELL) {
    for (let x = 740; x < 1200; x += CELL) {
      const d = Math.hypot(x - 990, y - 540) / 230;
      if (d >= 1) continue;
      const v = (1 - d) ** 2;
      const t = ((Math.floor(x / CELL) * 7 + Math.floor(y / CELL) * 3) % 16) / 16;
      if (v < 0.12 + t * 0.2) continue;
      const k = v > 0.55 ? 1 : v > 0.28 ? 0.55 : 0.28;
      for (let dy = 0; dy < CELL; dy += 1) {
        for (let dx = 0; dx < CELL; dx += 1) {
          const px = x + dx;
          const py = y + dy;
          if (px < 0 || py < 0 || px >= c.w || py >= c.h) continue;
          const o = (py * c.w + px) * 4;
          c.px[o] = Math.round(c.px[o] + (ar - c.px[o]) * k);
          c.px[o + 1] = Math.round(c.px[o + 1] + (ag - c.px[o + 1]) * k);
          c.px[o + 2] = Math.round(c.px[o + 2] + (ab - c.px[o + 2]) * k);
        }
      }
    }
  }

  const cw = rows[0].length * S;
  const chh = rows.length * S;
  const cx = Math.round((1200 - cw) / 2) - 60;
  const cy = 1040 - chh;
  // a contact shadow, so the cat sits on the street instead of over it
  for (let y = 1040; y < 1040 + CELL * 3; y += CELL) {
    const inset = ((y - 1040) / CELL) * CELL * 4;
    for (let x = cx + CELL * 2 + inset; x < cx + cw - CELL * 2 - inset; x += CELL) {
      for (let dy = 0; dy < CELL; dy += 1) {
        for (let dx = 0; dx < CELL; dx += 1) dot(c, x + dx, y + dy, PAL[1]);
      }
    }
  }
  stamp(c, rows, cx, cy, S);
  made.push(["cat-night.png", c.w, c.h, write(c, join(dir, "cat-night.png"))]);
}

/** the walk cycle and every angle, on one transparent sheet */
{
  const names = ["cat_S_i", "cat_S_a", "cat_S_b", "cat_E_i", "cat_E_a", "cat_E_b", "cat_N_i", "cat_N_a"];
  const S = 60;
  const gap = 24;
  const cw = 8 * S;
  const ch = 9 * S;
  const cols = 4;
  const rowsN = Math.ceil(names.length / cols);
  const c = canvas(cols * cw + (cols - 1) * gap, rowsN * ch + (rowsN - 1) * gap);
  names.forEach((n, i) => {
    const gx = (i % cols) * (cw + gap);
    const gy = Math.floor(i / cols) * (ch + gap);
    stamp(c, sprite(n), gx, gy, S);
  });
  made.push(["cat-poses.png", c.w, c.h, write(c, join(dir, "cat-poses.png"))]);
}

for (const [name, w, h, bytes] of made) {
  console.log(`${name.padEnd(18)} ${w}×${h}  ${(bytes / 1024).toFixed(0)} KB`);
}
console.log(`\n→ ${dir}`);
