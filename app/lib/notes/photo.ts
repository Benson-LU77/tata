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

/** how light each dot is (0–255) → which grey it gets. A dim photo and a
 *  washed-out one both use the whole range, and the steps between two greys
 *  are woven instead of banded */
export function greyDots(light: ArrayLike<number>, w: number): Uint8Array {
  const n = light.length;
  const sorted = Float32Array.from(light).sort();
  const lo = sorted[Math.floor((n - 1) * 0.015)];
  const hi = sorted[Math.ceil((n - 1) * 0.985)];
  // a photo of one flat thing stays flat: stretching it would only show noise
  const span = Math.max(hi - lo, 48);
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

async function decode(photo: Blob): Promise<HTMLImageElement> {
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

function sheet(w: number, h: number) {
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

/** the photo as the page shows it, as an image address */
export async function pixelated(photo: Blob): Promise<string> {
  const img = await decode(photo);
  const from = cropFor(img.naturalWidth, img.naturalHeight);
  const FINE = 4; // drawn four times finer, then averaged: thin things survive
  const big = sheet(DOTS_W * FINE, DOTS_H * FINE);
  big.ctx.drawImage(img, from.x, from.y, from.w, from.h, 0, 0, big.canvas.width, big.canvas.height);
  const px = big.ctx.getImageData(0, 0, big.canvas.width, big.canvas.height).data;
  const light = new Float32Array(DOTS_W * DOTS_H);
  for (let y = 0; y < big.canvas.height; y += 1) {
    for (let x = 0; x < big.canvas.width; x += 1) {
      const i = (y * big.canvas.width + x) * 4;
      light[Math.floor(y / FINE) * DOTS_W + Math.floor(x / FINE)] +=
        (px[i] * 0.3 + px[i + 1] * 0.55 + px[i + 2] * 0.15) / (FINE * FINE);
    }
  }
  const dots = greyDots(light, DOTS_W);
  const small = sheet(DOTS_W, DOTS_H);
  const data = small.ctx.createImageData(DOTS_W, DOTS_H);
  dots.forEach((g, i) => {
    data.data.set([GREYS[g] >> 16, (GREYS[g] >> 8) & 255, GREYS[g] & 255, 255], i * 4);
  });
  small.ctx.putImageData(data, 0, 0);
  return small.canvas.toDataURL("image/png");
}
