// Makes the engraved portrait for version X.
//   node scripts/make-wz-images.mjs
// Rerun it if --plate, --light or --ink changes in v-x.css: the three are printed into the file.
import sharp from "sharp";

const SRC = "public/images/alma-hero-840.webp"; // transparent original, 840 wide
const OUT = process.argv[2] ?? "public/images/";
const INK = [13, 31, 24];
const LIGHT = [226, 247, 216];

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Worked out at twice the final size, then scaled down, so the cut lines stay clean.
const W = 2200;
const H = Math.round((W * 800) / 840);
const base = sharp(SRC).extract({ left: 0, top: 0, width: 840, height: 800 }).resize(W, H, { kernel: "lanczos3" }).ensureAlpha();
const read = async (img) => (await img.raw().toBuffer({ resolveWithObject: true })).data;
const flat = await base.clone().png().toBuffer();
const px = await read(sharp(flat));
// one copy just calm enough to cut from, one very soft: its hills and valleys bend the lines
const fine = await read(sharp(flat).flatten({ background: "#8a8a8a" }).greyscale().blur(3));
const local = await read(sharp(flat).flatten({ background: "#8a8a8a" }).greyscale().blur(70));
const form = await read(sharp(flat).flatten({ background: "#9a9a9a" }).greyscale().blur(26));

const out = Buffer.alloc(W * H * 4);
const PITCH = 15.5; // distance between two cuts, at double size
const cut = (pos, width, soft) => {
  const f = Math.abs(pos - Math.floor(pos) - 0.5) * 2; // 1 at the middle of a line
  return smooth(1 - width - soft, 1 - width + soft, f);
};
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const a = px[i * 4 + 3] / 255;
    if (a < 0.02) continue;
    const g = fine[i] / 255;
    const l = local[i] / 255;
    // lift the drawing out of the photograph: what is darker than its surroundings gets darker
    const tone = clamp(1 - g + (l - g) * 1.15);
    const relief = (form[i] / 255 - 0.5) * 7.5;
    const main = (y * 0.94 + x * 0.34) / PITCH + relief;
    // never quite closed, so hair stays hair and does not fill in
    const w1 = smooth(0.2, 1.02, tone) * 0.93;
    let ink = w1 < 0.045 ? 0 : cut(main, w1, 0.11);
    // a second set of cuts crosses the first in the shadows, as an engraver would do it
    const w2 = smooth(0.7, 1.12, tone) * 0.72;
    if (w2 > 0.09) ink = Math.max(ink, cut((x * 0.93 - y * 0.42) / PITCH - relief * 0.8, w2, 0.11));
    const o = i * 4;
    for (let c = 0; c < 3; c++) out[o + c] = Math.round(LIGHT[c] + (INK[c] - LIGHT[c]) * ink);
    out[o + 3] = Math.round(smooth(0.35, 0.7, a) * 255);
  }
}
const plate = await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
for (const w of [1100, 700]) {
  const info = await sharp(plate).resize(w).webp({ quality: 74, alphaQuality: 90, effort: 6 }).toFile(`${OUT}alma-x-cut-${w}.webp`);
  console.log(info.width, info.height, Math.round(info.size / 1024) + " kB");
}
