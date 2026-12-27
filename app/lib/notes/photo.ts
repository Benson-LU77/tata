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
const WORTH = 8;

/** a w×h picture in a window `tall` dots high, `at` 0–1 of the way along it.
 *  An upright one moves the frame, a wide one slides underneath it. Whole
 *  dots only: what the frame shows is then exactly what is kept. The lens,
 *  the photo just taken and the album all go through here */
export function chosen(w: number, h: number, tall: number, at: number) {
  const { k, fw, fh } = lay(w, h);
  const spareY = Math.floor(fh - DOTS_H);
  const spareX = Math.floor(fw - DOTS_W);
  const axis = spareY >= WORTH ? ("y" as const) : spareX >= WORTH ? ("x" as const) : null;
  const seen = Math.min(fh, tall);
  const travel = axis === "y" ? Math.min(spareY, Math.floor(seen - DOTS_H)) : -spareX;
  const rest = Math.floor((tall - seen) / 2);
  const goneX = Math.round((axis === "x" ? at : 0.5) * spareX);
  const goneY = Math.round((axis === "y" ? at : 0.5) * spareY);
  const band = axis === "y" ? rest + Math.round(at * travel) : rest;
  return {
    axis,
    /** dots the finger covers from one end to the other, */
    travel,
    band,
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

/** one part of a picture, as large as it was taken (2048 at most) */
export async function clip(whole: ImageData | HTMLImageElement, crop: Crop): Promise<Blob> {
  let from: CanvasImageSource;
  let { x, y } = crop;
  if (whole instanceof ImageData) {
    const [left, top] = [Math.floor(x), Math.floor(y)];
    const part = sheet(Math.ceil(x + crop.w) - left, Math.ceil(y + crop.h) - top);
    part.ctx.putImageData(whole, -left, -top);
    from = part.canvas;
    x -= left;
    y -= top;
  } else from = whole;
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
