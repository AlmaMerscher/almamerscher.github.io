// Makes the portraits for versions F–I from the transparent original.
//   node scripts/make-version-images.mjs
// Rerun it if a paper, backdrop or ink colour below changes in the stylesheets.
import sharp from "sharp";

const SRC = "public/images/alma-hero-840.webp"; // 840 × 2286, transparent
const OUT = "public/images/";

const raw = async (img) => {
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { d: data, w: info.width, h: info.height };
};
const save = (d, w, h, name, opts = { quality: 84 }) =>
  sharp(d, { raw: { width: w, height: h, channels: 4 } }).webp(opts).toFile(OUT + name);
const lum = (d, i) => (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/* F — two risograph separations. Real halftone: a rotated grid, one dot per cell,
   dot area from the tone. Blue carries the drawing, red the mid-tones. */
async function riso() {
  const W = 840;
  const src = await raw(sharp(SRC).extract({ left: 0, top: 0, width: 840, height: 1130 }).resize(W));
  const { d, w, h } = src;
  const soft = await raw(sharp(d, { raw: { width: w, height: h, channels: 4 } }).blur(2.2));
  const plate = async (ink, cell, deg, tone, name) => {
    const out = Buffer.alloc(w * h * 4);
    const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const u = (x * c + y * s) / cell, v = (-x * s + y * c) / cell;
        const cu = Math.floor(u) + 0.5, cv = Math.floor(v) + 0.5;
        const sx = Math.round((cu * c - cv * s) * cell), sy = Math.round((cu * s + cv * c) * cell);
        const i = (y * w + x) * 4;
        if (d[i + 3] < 110) continue;
        const cx = Math.min(w - 1, Math.max(0, sx)), cy = Math.min(h - 1, Math.max(0, sy));
        const j = (cy * w + cx) * 4;
        const t = soft.d[j + 3] < 60 ? tone(lum(soft.d, i)) : tone(lum(soft.d, j));
        const r = Math.sqrt(t) * 0.74; // > .5 lets dots join up in the shadows
        const dist = Math.hypot(u - cu, v - cv);
        const cov = clamp((r - dist) * cell + 0.5);
        out[i] = ink[0]; out[i + 1] = ink[1]; out[i + 2] = ink[2];
        out[i + 3] = Math.round(cov * 255);
      }
    await save(out, w, h, name, { quality: 70, alphaQuality: 80 });
  };
  await plate([28, 42, 143], 8, 45, (l) => clamp(0.96 - l * 1.62), "alma-f-blue.webp");
  await plate([255, 75, 51], 9.5, 15, (l) => clamp(0.44 - Math.abs(l - 0.45) * 0.85), "alma-f-red.webp");
}

/* G — instant photos: three crops of the same picture, a plain backdrop, the hard
   offset shadow of a flash, lifted blacks and a warm cast. */
async function polaroid(name, crop, W, bg) {
  const { air = 0, ...box } = crop; // air: empty backdrop above the head
  const cutout = await sharp(SRC).extract(box).extend({ top: air, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const cut = await sharp(cutout).resize(W).png().toBuffer();
  const m = await sharp(cut).metadata();
  const s = await raw(sharp(cut).blur(14));
  for (let i = 0; i < s.d.length; i += 4) {
    s.d[i] = bg[0] * 0.42; s.d[i + 1] = bg[1] * 0.42; s.d[i + 2] = bg[2] * 0.42;
    s.d[i + 3] *= 0.5;
  }
  const dx = Math.round(W * 0.045), dy = Math.round(W * 0.03);
  const shadow = await sharp(s.d, { raw: { width: m.width, height: m.height, channels: 4 } })
    .extract({ left: 0, top: 0, width: m.width - dx, height: m.height - dy }).png().toBuffer();
  const flat = await sharp({
    create: { width: m.width, height: m.height, channels: 3, background: { r: bg[0], g: bg[1], b: bg[2] } },
  }).composite([{ input: shadow, left: dx, top: dy }, { input: cut }]).png().toBuffer();
  const p = await raw(sharp(flat));
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const i = (y * p.w + x) * 4;
      const r = Math.hypot(x / p.w - 0.5, y / p.h - 0.45);
      const v = 1.06 - r * r * 0.62, g = rnd() * 9;
      p.d[i] = clamp(((p.d[i] / 255) * 0.9 + 0.085) * v) * 255 + g;
      p.d[i + 1] = clamp(((p.d[i + 1] / 255) * 0.89 + 0.07) * v) * 255 + g;
      p.d[i + 2] = clamp(((p.d[i + 2] / 255) * 0.8 + 0.105) * v) * 255 + g;
    }
  await save(p.d, p.w, p.h, name, { quality: 82 });
}

/* H — transferware: the portrait as a cobalt print under the glaze of a plate. */
async function porcelain() {
  const { d, w, h } = await raw(
    sharp(SRC).extract({ left: 0, top: 0, width: 840, height: 900 }).resize(760).sharpen({ sigma: 1.2 })
  );
  for (let i = 0; i < d.length; i += 4) {
    const t = clamp((lum(d, i) - 0.08) * 1.32) ** 0.86;
    d[i] = 24 + (250 - 24) * t; d[i + 1] = 52 + (251 - 52) * t; d[i + 2] = 150 + (255 - 150) * t;
  }
  await save(d, w, h, "alma-h.webp", { quality: 82, alphaQuality: 90 });
}

/* I — full colour, to stand on moving colour: the light fringe of the cutout is
   choked off so nothing haloes on orange. */
async function choked() {
  const { d, w, h } = await raw(sharp(SRC).extract({ left: 0, top: 0, width: 840, height: 1500 }));
  for (let i = 3; i < d.length; i += 4) d[i] = clamp((d[i] / 255 - 0.42) / 0.5) * 255;
  const png = await sharp(d, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
  await sharp(png).webp({ quality: 84 }).toFile(OUT + "alma-i-840.webp");
  await sharp(png).resize(480).webp({ quality: 82 }).toFile(OUT + "alma-i-480.webp");
}

/* F — paper-coloured specks: invisible on the paper, missing ink on the ink. */
async function specks() {
  const n = 420, d = Buffer.alloc(n * n * 4);
  let seed = 41;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 2600; k++) {
    const x = Math.floor(rnd() * n), y = Math.floor(rnd() * n), big = rnd() < 0.12;
    for (const [a, b] of big ? [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1]] : [[0, 0]]) {
      const i = (((y + b) % n) * n + ((x + a) % n)) * 4;
      d[i] = 255; d[i + 1] = 201; d[i + 2] = 214; d[i + 3] = 120 + rnd() * 135;
    }
  }
  await sharp(d, { raw: { width: n, height: n, channels: 4 } }).webp({ lossless: true }).toFile(OUT + "specks-f.webp");
}

await riso();
await specks();
await polaroid("alma-g-face.webp", { left: 20, top: 0, width: 800, height: 720, air: 80 }, 640, [246, 205, 92]);
await polaroid("alma-g-hands.webp", { left: 150, top: 1400, width: 480, height: 480 }, 400, [242, 168, 178]);
await polaroid("alma-g-half.webp", { left: 0, top: 0, width: 840, height: 1080, air: 60 }, 440, [150, 190, 226]);
await porcelain();
await choked();
