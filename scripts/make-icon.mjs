/**
 * The app icon: the one who writes, in the top hat, and the cat beside them.
 * The cat is the city's own (cat_S_i), a step lighter so it still reads as a
 * cat at the size of a notification.
 *
 * One 32×32 drawing, and every size it is written at is a whole multiple of
 * 32, so no edge is ever blurred. All opaque: App Store icons carry no alpha.
 *
 *   node scripts/make-icon.mjs
 */

import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

const COLORS = {
  ".": "#06070a", // the night, and the dark line round everyone
  "t": "#2a2e36", // the tower
  "r": "#4a4f59", // its roof
  "d": "#6b707b", // a dim star; the cat's shaded side
  "g": "#8b9099", // a bright star; the cat
  "l": "#c9ccd2", // a lit window; the cat's ears and cheeks
  "w": "#fbf5e6", // the cat's eyes; the coat's collar
  "a": "#e0a84f", // amber: the hat's lit side, the scarf, one window
  "m": "#c08a45", // the hat
  "s": "#8a6431", // its shaded side
  "b": "#4a3418", // the band
  "h": "#6b4a20", // hair
  "f": "#f2e3c8", // the face
  "u": "#dcbd8e", // the brim's shadow
  "c": "#e6b98a", // cheeks
  "e": "#1f160b", // eyes
};

const ICON = [
  "................................",
  "................................",
  "................................",
  "...g.......................d....",
  "................................",
  ".....aaammmmmmmmmms.............",
  "....aaaammmmmmmmmmss....g.......",
  "....aaaammmmmmmmmmss............",
  ".d..aaaammmmmmmmmmss............",
  "....aaaammmmmmmmmmss............",
  "....aaaammmmmmmmmmss.....rrrrrrr",
  "....bbbbbbbbbbbbbbbb.....ttttttt",
  "....bbbbbbbbbbbbbbbb.....ttttttt",
  "....aaaaaammmmmmssss.....tttaatt",
  "...aaaaaammmmmmmmssss....tttaatt",
  ".aaaammmmmmmmmmmmmmsssss.ttttttt",
  ".aaammmmmmmmmmmmmmmmssss.ttttttt",
  "...huuuuuuuuuuuuuuuub....tttlltt",
  "..hhffffffffffffffffbb...tttlltt",
  "..hffffffffffffffffffb...tt.....",
  "..ffffeeffffffffeeff............",
  "..ffffeeffffffffeef.............",
  "..ffffeeffffffffeef..lg......gl.",
  "..ffffeeffffffffeef..lgg....ggg.",
  "..ffccffffffffffffc..gggggggggg.",
  "...fccffffffffffffc..gggggggggd.",
  "......aaaauuuuaaaa...gw.gggg.wg.",
  "......aaaaauuaaaaa...gw.gggg.wg.",
  ".....awaaaaaaaaaaws..ggglwwlggd.",
  "...aaawwwaaaaaawwss..dggl..lggd.",
  "...aaaswwaaaaaawwsm..dgggllgggd.",
  "..aaaasswwwaawwwssm..dgglwwlgd..",
];

const OUT = [
  ["ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png", 1024],
  ["public/icons/icon-512.png", 512],
  ["public/icons/icon-192.png", 192],
  ["public/favicon.png", 64],
];

/* ---------- writing a PNG by hand ------------------------------------ */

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

const rgb = Object.fromEntries(
  Object.entries(COLORS).map(([ch, c]) => [ch, [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))]),
);

function pngAt(size) {
  const cell = size / ICON.length;
  if (!Number.isInteger(cell)) throw new Error(`${size} is not a multiple of ${ICON.length}`);
  const stride = size * 3 + 1; // each row opens with its filter byte: none
  const raw = Buffer.alloc(size * stride);
  for (let y = 0; y < size; y += 1) {
    const row = ICON[Math.floor(y / cell)];
    for (let x = 0; x < size; x += 1) raw.set(rgb[row[Math.floor(x / cell)]], y * stride + 1 + x * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour, no alpha
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const [path, size] of OUT) {
  const png = pngAt(size);
  writeFileSync(path, png);
  console.log(`${size}  ${path} (${png.length} bytes)`);
}
