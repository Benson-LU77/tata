/**
 * One photo a page. It lies beside the words as a file of its own and is
 * never mentioned inside them: a page that has a photo reads, counts and
 * syncs exactly like one that has none.
 */

/** "2026-12-27 Today.md" → "photos/2026-12-27 Today.jpg" */
export const photoName = (page: string): string => `photos/${page.replace(/\.md$/i, "")}.jpg`;

/** the drawing on the page, in its own dots: two CSS pixels each */
export const DOTS_W = 156;
export const DOTS_H = 84;

/** the city's greys, night to paper */
const GREYS = [0x0d0f13, 0x2a2e36, 0x4a4f59, 0x6b7079, 0x8b9099, 0xc9ccd2, 0xf2f3f5];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export type Tone = { lo: number; span: number };

/** where a picture's own dark and light lie */
export function toneOf(light: ArrayLike<number>): Tone {
  const n = light.length;
  const sorted = Float32Array.from(light).sort();
  const lo = sorted[Math.floor((n - 1) * 0.015)];
  const hi = sorted[Math.ceil((n - 1) * 0.985)];
  // a photo of one flat thing stays flat: stretching it would only show noise
  return { lo, span: Math.max(hi - lo, 48) };
}

/** how light each dot is (0–255) → which grey it gets. A dim photo and a
 *  washed-out one both use the whole range, and the steps between two greys
 *  are woven instead of banded */
export function greyDots(light: ArrayLike<number>, w: number, { lo, span }: Tone = toneOf(light)): Uint8Array {
  const n = light.length;
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) {
    const v = Math.min(1, Math.max(0, (light[i] - lo) / span)) ** 0.88;
    const weave = BAYER[(Math.floor(i / w) % 4) * 4 + ((i % w) % 4)] / 16 - 0.47;
    out[i] = Math.min(GREYS.length - 1, Math.max(0, Math.round(v * (GREYS.length - 1) + weave * 0.75)));
  }
  return out;
}

/** the part of a w×h photo the page shows: all of its width or all of its
 *  height. An upright one is cut a little above the middle, where faces are */
export function cropFor(w: number, h: number): { x: number; y: number; w: number; h: number } {
  const want = DOTS_W / DOTS_H;
  if (w / h > want) return { x: (w - h * want) / 2, y: 0, w: h * want, h };
  return { x: 0, y: (h - w / want) * 0.42, w, h: w / want };
}

/** a w×h picture laid over the page's 156 dots: as small as still covers them */
const lay = (w: number, h: number) => {
  const k = Math.max(DOTS_W / w, DOTS_H / h);
  return { k, fw: w * k, fh: h * k };
};
export type Crop = { x: number; y: number; w: number; h: number };

/** less than this many dots to spare is not worth a finger */
export const WORTH = 8;

/** gone nearer than the whole picture: how many times, where along the other
 *  way (a picture magnified has room both ways), and where in the window the
 *  frame stays while the picture slides under it */
export type Near = { zoom: number; across: number; hold: number | null };
export const PLAIN: Near = { zoom: 1, across: 0.5, hold: null };

/** a w×h picture in a window `tall` dots high, `at` 0–1 of the way along it.
 *  An upright one moves the frame, a wide one slides underneath it. Whole
 *  dots only: what the frame shows is then exactly what is kept. The lens,
 *  the photo just taken and the album all go through here */
export function chosen(w: number, h: number, tall: number, at: number, { zoom, across, hold }: Near = PLAIN) {
  const plain = lay(w, h);
  /** the way there is to go without any magnifying: what `at` is about */
  const own = Math.floor(plain.fh - DOTS_H) >= WORTH ? ("y" as const) : Math.floor(plain.fw - DOTS_W) >= WORTH ? ("x" as const) : null;
  const sideways = own === "x";
  const k = plain.k * zoom;
  const fw = w * k;
  const fh = h * k;
  const spareY = Math.floor(fh - DOTS_H);
  const spareX = Math.floor(fw - DOTS_W);
  const axis = own ?? (zoom > 1 && spareY >= WORTH ? ("y" as const) : null);
  const posX = sideways ? at : zoom > 1 ? across : 0.5;
  const posY = sideways ? (zoom > 1 ? across : 0.5) : axis ? at : 0.5;
  const seen = Math.min(fh, tall);
  const travelY = Math.min(spareY, Math.floor(seen - DOTS_H));
  const rest = Math.floor((tall - seen) / 2);
  /** so much of it is out of sight that it is the picture that moves */
  const slides = zoom > 1 && fh - tall >= (tall - DOTS_H) / 2;
  // magnified, it may lie between two dots: from one to the next it would jerk
  const goneX = zoom > 1 ? posX * spareX : Math.round(posX * spareX);
  const goneY = slides ? posY * spareY : Math.round(posY * spareY);
  const free = axis === "y" || zoom > 1;
  let band = free ? rest + Math.round(posY * travelY) : rest;
  if (slides && hold !== null) {
    // it stays, unless the picture would then end inside the window
    const most = Math.floor(Math.min(goneY, tall - DOTS_H));
    band = Math.min(most, Math.max(0, Math.ceil(goneY - (fh - tall)), Math.round(hold * (tall - DOTS_H))));
  }
  return {
    axis,
    sideways,
    slides,
    /** dots the finger covers from one end to the other, */
    travel: axis === "y" ? travelY : -spareX,
    travelY,
    spareX,
    spareY,
    posX,
    posY,
    band,
    /** dots to one of the picture's own, */
    k,
    x: -goneX,
    y: band - goneY,
    crop: { x: goneX / k, y: goneY / k, w: DOTS_W / k, h: DOTS_H / k },
  };
}

/** a whole picture as dots, 156 of them across (or 84 down, a wide one) */
export function dotMap(from: CanvasImageSource, sw: number, sh: number): { light: Float32Array; w: number; h: number } {
  const { fw, fh } = lay(sw, sh);
  const w = Math.max(DOTS_W, Math.round(fw));
  const h = Math.max(DOTS_H, Math.round(fh));
  const fine = w * h > 300_000 ? 1 : 4;
  const { canvas, ctx } = sheet(w * fine, h * fine);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(from, 0, 0, canvas.width, canvas.height);
  const light = lightOf(ctx, w, h, fine);
  canvas.width = 0;
  return { light, w, h };
}

export async function decode(photo: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(photo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function sheet(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  // kept in plain memory, not on the graphics chip: the city lives there, and
  // when a phone resets it mid-photo, what is on it turns to noise unannounced
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("no canvas");
  ctx.imageSmoothingQuality = "high";
  return { canvas, ctx };
}

/** a finished drawing, remembered as plain numbers. A sheet that is drawn
 *  once and looked at for minutes can be emptied under us when a phone resets
 *  its graphics chip; numbers cannot, so it is laid out afresh every time */
export function remembered({ canvas, ctx }: ReturnType<typeof sheet>): () => HTMLCanvasElement {
  const what = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return () => {
    ctx.putImageData(what, 0, 0);
    return canvas;
  };
}

const LONGEST = 2048;

/** what is kept: the photo upright and at most 2048 along its longer side.
 *  Drawing it afresh leaves behind where it was taken and on what */
export async function keepsake(photo: Blob): Promise<Blob> {
  const img = await decode(photo);
  const k = Math.min(1, LONGEST / Math.max(img.naturalWidth, img.naturalHeight));
  const { canvas, ctx } = sheet(
    Math.max(1, Math.round(img.naturalWidth * k)),
    Math.max(1, Math.round(img.naturalHeight * k)),
  );
  ctx.fillStyle = "#fff"; // a see-through picture lies on white, not on black
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const out = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.86));
  canvas.width = 0; // a phone does not give a big canvas back by itself
  if (!out) throw new Error("could not encode");
  return out;
}

/** something that can be drawn from: numbers cannot, so the part that is
 *  wanted is laid out first. `x` and `y` are where that part begins in it */
function laidOut(whole: ImageData | HTMLImageElement, { x, y, w, h }: Crop): { from: CanvasImageSource; x: number; y: number } {
  if (!(whole instanceof ImageData)) return { from: whole, x, y };
  const [left, top] = [Math.floor(x), Math.floor(y)];
  const part = sheet(Math.ceil(x + w) - left, Math.ceil(y + h) - top);
  part.ctx.putImageData(whole, -left, -top);
  return { from: part.canvas, x: x - left, y: y - top };
}

/** one part of a picture, as large as it was taken (2048 at most) */
export async function clip(whole: ImageData | HTMLImageElement, crop: Crop): Promise<Blob> {
  const { from, x, y } = laidOut(whole, crop);
  const k = Math.min(1, LONGEST / crop.w);
  const { canvas, ctx } = sheet(Math.max(1, Math.round(crop.w * k)), Math.max(1, Math.round(crop.h * k)));
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(from, x, y, crop.w, crop.h, 0, 0, canvas.width, canvas.height);
  const out = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.95));
  canvas.width = 0;
  if (!out) throw new Error("could not encode");
  return out;
}

/** a picture as nothing but how light it is, 0–255 */
export type Greys = { light: Uint8Array; w: number; h: number };

/** the same out of a drawing; `into` is used again where it is large enough */
export function greysOf({ data, width: w, height: h }: ImageData, into?: Uint8Array): Greys {
  const light = into && into.length >= w * h ? into : new Uint8Array(w * h);
  for (let i = 0, j = 0; i < w * h; i += 1, j += 4) light[i] = (data[j] * 77 + data[j + 1] * 141 + data[j + 2] * 38) >> 8;
  return { light, w, h };
}

/** a picture to go nearer to, whole and then halved and halved again. Two
 *  fingers ask for it sixty times a second: out of numbers that are there
 *  already it takes a moment, out of the picture itself it took too long */
export function depths(whole: ImageData): Greys[] {
  const all = [greysOf(whole)];
  for (let from = all[0]; from.w >= DOTS_W * 4 && from.h >= 4; from = all[all.length - 1]) {
    const w = from.w >> 1;
    const h = from.h >> 1;
    const light = new Uint8Array(w * h);
    for (let y = 0, i = 0; y < h; y += 1)
      for (let x = 0, j = 2 * y * from.w; x < w; x += 1, i += 1, j += 2)
        light[i] = (from.light[j] + from.light[j + 1] + from.light[j + from.w] + from.light[j + from.w + 1] + 2) >> 2;
    all.push({ light, w, h });
  }
  return all;
}

/** how light a window of 156×`rows` dots is, over greys lying at `x`, `y`
 *  (dots) with `k` dots to each of theirs. Four looks to a dot, each between
 *  the greys around it, so that it can be anywhere and any size. Past the
 *  edge it is black, or with `on` the edge goes on */
export function sampled({ light, w, h }: Greys, x: number, y: number, k: number, rows: number, on = false): Float32Array {
  const out = new Float32Array(DOTS_W * rows);
  const cols = DOTS_W * 2;
  const left = new Int32Array(cols);
  const part = new Float32Array(cols);
  for (let i = 0; i < cols; i += 1) {
    const at = ((i + 0.5) / 2 - x) / k;
    const sx = Math.min(w - 1, Math.max(0, at - 0.5));
    left[i] = !on && (at < 0 || at > w) ? -1 : Math.min(w - 2, Math.floor(sx));
    part[i] = sx - left[i];
  }
  for (let j = 0; j < rows * 2; j += 1) {
    const at = ((j + 0.5) / 2 - y) / k;
    if (!on && (at < 0 || at > h)) continue;
    const sy = Math.min(h - 1, Math.max(0, at - 0.5));
    const top = Math.min(h - 2, Math.floor(sy));
    const low = sy - top;
    const row = (j >> 1) * DOTS_W;
    for (let i = 0; i < cols; i += 1) {
      const l = left[i];
      if (l < 0) continue;
      const a = top * w + l;
      const p = part[i];
      const up = light[a] + (light[a + 1] - light[a]) * p;
      const down = light[a + w] + (light[a + w + 1] - light[a + w]) * p;
      out[row + (i >> 1)] += (up + (down - up) * low) / 4;
    }
  }
  return out;
}

/** the same over a whole picture `wide` of its own dots across, from the depth
 *  that has two to four greys for each dot */
export function lightAt(all: Greys[], wide: number, x: number, y: number, k: number, rows: number): Float32Array {
  const dots = wide * k;
  let pick = all[0];
  for (const one of all) if (one.w >= dots * 2) pick = one;
  return sampled(pick, x, y, dots / pick.w, rows);
}

const NEAREST = { w: DOTS_W * 8, h: DOTS_H * 8 };
/** a picture from the album, no larger than going nearer needs it */
export function lighter(img: HTMLImageElement): ImageData {
  const { naturalWidth: w, naturalHeight: h } = img;
  const k = Math.min(1, Math.max(NEAREST.w / w, NEAREST.h / h), Math.sqrt(4_000_000 / (w * h)));
  const { canvas, ctx } = sheet(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const out = ctx.getImageData(0, 0, canvas.width, canvas.height);
  canvas.width = 0;
  return out;
}

/** how light each of w×h dots is, out of a drawing `fine` times finer:
 *  averaged, so that thin things survive */
export function lightOf(ctx: CanvasRenderingContext2D, w: number, h: number, fine: number): Float32Array {
  const px = ctx.getImageData(0, 0, w * fine, h * fine).data;
  const light = new Float32Array(w * h);
  const share = 1 / (fine * fine);
  for (let y = 0, i = 0; y < h * fine; y += 1) {
    const row = Math.floor(y / fine) * w;
    for (let x = 0; x < w * fine; x += 1, i += 4) {
      light[row + Math.floor(x / fine)] += (px[i] * 0.3 + px[i + 1] * 0.55 + px[i + 2] * 0.15) * share;
    }
  }
  return light;
}

/** dots → a drawing; `shade` darkens whole rows, for what is outside a frame */
export function inked(dots: Uint8Array, w: number, shade: (row: number) => number = () => 1) {
  const h = dots.length / w;
  const { canvas, ctx } = sheet(w, h);
  const data = ctx.createImageData(w, h);
  for (let y = 0, i = 0; y < h; y += 1) {
    const s = shade(y);
    for (let x = 0; x < w; x += 1, i += 1) {
      const g = GREYS[dots[i]];
      data.data[i * 4] = (g >> 16) * s;
      data.data[i * 4 + 1] = ((g >> 8) & 255) * s;
      data.data[i * 4 + 2] = (g & 255) * s;
      data.data[i * 4 + 3] = 255;
    }
  }
  ctx.putImageData(data, 0, 0);
  return { canvas, ctx };
}

/** the photo as the page shows it */
export async function drawnDots(photo: Blob): Promise<HTMLCanvasElement> {
  const img = await decode(photo);
  const from = cropFor(img.naturalWidth, img.naturalHeight);
  const FINE = 4;
  const big = sheet(DOTS_W * FINE, DOTS_H * FINE);
  big.ctx.drawImage(img, from.x, from.y, from.w, from.h, 0, 0, big.canvas.width, big.canvas.height);
  return inked(greyDots(lightOf(big.ctx, DOTS_W, DOTS_H, FINE), DOTS_W), DOTS_W).canvas;
}

/** the same, as an image address */
export const pixelated = async (photo: Blob): Promise<string> => (await drawnDots(photo)).toDataURL("image/png");
