// Z — who stands where. Reads the page as it is laid out and answers with one place per
// person: { x, y, face, size, red, kind } in page pixels. Nothing here draws or moves.
import { people as countAuthors } from "../components/wz/people.js";

export const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const TAU = Math.PI * 2;
const pageRect = (el) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
};
const shown = (el) => el && el.getClientRects().length > 0;

// ALMA as strokes of even thickness, so every limb is the same number of people wide
const letters = (box, rows) => {
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(box.w);
  cv.height = Math.ceil(box.h);
  const c = cv.getContext("2d", { willReadFrequently: true });
  const WIDE = { A: 1.06, L: 0.74, M: 1.24 };
  const gap = 0.13;
  const rowGap = rows.length > 1 ? 0.07 * box.h : 0;
  const h = (box.h - rowGap * (rows.length - 1)) / rows.length;
  const units = Math.max(...rows.map((r) => [...r].reduce((s, l) => s + WIDE[l], gap * (r.length - 1))));
  const u = box.w / units;
  const t = Math.min(u * 0.29, h * 0.26);
  c.lineWidth = t;
  c.lineJoin = "miter";
  c.miterLimit = 20;
  rows.forEach((row, ri) => {
    const top = ri * (h + rowGap);
    const own = [...row].reduce((s, l) => s + WIDE[l], gap * (row.length - 1));
    const k = units / own; // both rows run to the full measure
    let x = 0;
    for (const l of row) {
      const w = WIDE[l] * u * k;
      c.save();
      c.beginPath();
      c.rect(x, top, w, h);
      c.clip();
      c.beginPath();
      if (l === "A") {
        const lean = t * 0.56;
        c.moveTo(x + lean, top + h);
        c.lineTo(x + w / 2 - t * 0.12, top);
        c.moveTo(x + w - lean, top + h);
        c.lineTo(x + w / 2 + t * 0.12, top);
        c.moveTo(x + w * 0.24, top + h * 0.71);
        c.lineTo(x + w * 0.76, top + h * 0.71);
      } else if (l === "L") {
        c.moveTo(x + t / 2, top);
        c.lineTo(x + t / 2, top + h - t / 2);
        c.lineTo(x + w, top + h - t / 2);
      } else {
        c.moveTo(x + t / 2, top + h);
        c.lineTo(x + t / 2, top);
        c.moveTo(x + w - t / 2, top + h);
        c.lineTo(x + w - t / 2, top);
        c.moveTo(x + t * 0.45, top - t * 0.1);
        c.lineTo(x + w / 2, top + h * 0.72);
        c.lineTo(x + w - t * 0.45, top - t * 0.1);
      }
      c.stroke();
      c.restore();
      x += w + gap * u * k;
    }
  });
  return { data: c.getImageData(0, 0, cv.width, cv.height).data, w: cv.width, h: cv.height, t };
};

const word = (out, el, rand) => {
  const box = pageRect(el);
  if (box.w < 60 || box.h < 60) return;
  const upright = box.w / box.h < 1.5;
  const ink = letters(box, upright ? ["AL", "MA"] : ["ALMA"]);
  const step = ink.t / 4.7;
  const size = step * 0.8;
  const places = [];
  for (let row = 0, y = step / 2; y < ink.h; y += step * 0.88, row++) {
    for (let x = step / 2 + (row % 2) * step * 0.5; x < ink.w; x += step) {
      if (ink.data[((y | 0) * ink.w + (x | 0)) * 4 + 3] < 128) continue;
      places.push({
        x: box.x + x + (rand() - 0.5) * step * 0.34,
        y: box.y + y + (rand() - 0.5) * step * 0.34,
        face: rand() * TAU,
        size: size * (0.93 + rand() * 0.16),
        kind: "word",
      });
    }
  }
  // she is in there once, in red like everywhere else
  const at = places.findIndex((p) => p.x > box.x + ink.w * 0.51 && p.y > box.y + ink.h * 0.4);
  if (at >= 0) places[at].red = true;
  out.push(...places);
};

// n people talking: one ring, or two when it gets crowded; everyone faces the middle
const circle = (out, cx, cy, n, size, rand, redAt = 0) => {
  if (n === 1) return out.push({ x: cx, y: cy, face: 0.9, size, red: true, kind: "group" });
  const outer = n > 9 ? Math.ceil(n * 0.66) : n;
  let k = 0;
  for (const [count, tight] of [[outer, 1], [n - outer, 0.5]]) {
    if (!count) continue;
    const base = Math.max(size * 0.78, (outer * size * 1.32) / TAU);
    const r = base * tight;
    const spin = n === 2 ? Math.PI * 0.94 : rand() * TAU;
    for (let i = 0; i < count; i++, k++) {
      const a = spin + (i / count) * TAU + (rand() - 0.5) * 0.12;
      const rr = r * (1 + (rand() - 0.5) * 0.1);
      out.push({
        x: cx + Math.cos(a) * rr,
        y: cy + Math.sin(a) * rr,
        face: a + Math.PI + (rand() - 0.5) * 0.3,
        size,
        red: k === redAt,
        kind: "group",
      });
    }
  }
};

// how the thing took place: a conversation, a talk to a room, or a panel in front of one
const occasion = (out, box, format, size, rand) => {
  const cx = box.x + box.w * 0.44;
  const cy = box.y + box.h / 2;
  const f = format.toLowerCase();
  if (/press|radio|podcast|interview/.test(f)) return circle(out, cx, cy, 2, size * 1.15, rand);
  const panel = /panel/.test(f);
  const gap = size * 1.36;
  const front = cx - size * 3.1;
  const host = panel ? 4 : 1;
  for (let i = 0; i < host; i++) {
    out.push({
      x: front, y: cy + (i - (host - 1) / 2) * gap, face: (rand() - 0.5) * 0.3, size,
      red: i === (panel ? 1 : 0), kind: "group",
    });
  }
  const rows = panel ? 3 : 4;
  const seats = 5;
  for (let r = 0; r < rows; r++) {
    for (let s = 0; s < seats; s++) {
      out.push({
        x: front + size * 2.5 + r * gap * 1.02 + (rand() - 0.5) * size * 0.16,
        y: cy + (s - (seats - 1) / 2) * gap + (rand() - 0.5) * size * 0.16,
        face: Math.PI + (rand() - 0.5) * 0.3, size, kind: "group",
      });
    }
  }
};

// everybody else: pairs, small groups and single people wherever nothing is written
const strollers = (out, size, rand) => {
  const keep = [];
  const range = document.createRange();
  const reach = size * 3.3;
  const text =
    "main :is(h1, h2, h3, p, button, .k, .list a, .year, .chip, .outlet, .title, .role, .org, .right, .connect-card), .site-nav a, .vswitch";
  document.querySelectorAll(text).forEach((el) => {
    if (!shown(el)) return;
    range.selectNodeContents(el);
    for (const r of range.getClientRects()) {
      if (r.width < 2) continue;
      // shadows fall to the lower right, so more room is kept to the upper left of a line
      keep.push([r.left + scrollX - reach - 12, r.top + scrollY - reach * 0.62 - 12, r.right + scrollX + 20, r.bottom + scrollY + 16]);
    }
  });
  document.querySelectorAll(".hero-fx, .hero-figure, .stage, .site-foot, .signpost").forEach((el) => {
    if (!shown(el)) return;
    const b = pageRect(el);
    keep.push([b.x - 34, b.y - 30, b.x + b.w + 26, b.y + b.h + 20]);
  });
  // next to a paper or a talk only the people who belong to it may stand, or the count is
  // wrong; and nobody waits inside the interest group's ring
  document.querySelectorAll(".pubs li, .rows li, .wip li, .page:has(.prose h2) > h1").forEach((el) => {
    if (!shown(el)) return;
    const b = pageRect(el);
    const slot = el.querySelector(".year, .chip");
    keep.push([b.x - 30, b.y - 30, b.x + (slot ? slot.offsetWidth : b.w) + 10, b.y + b.h + 20]);
  });
  for (const p of out) {
    const m = Math.max(46, p.size * 1.3);
    keep.push([p.x - m, p.y - m, p.x + Math.max(46, p.size * 3.6), p.y + Math.max(46, p.size * 2.6)]);
  }
  const free = (x, y) => keep.every(([l, t, r, b]) => x < l || x > r || y < t || y > b);

  const W = document.documentElement.clientWidth;
  const H = document.documentElement.scrollHeight;
  const cell = Math.max(118, size * 9.5);
  for (let gy = 0; gy * cell < H; gy++) {
    for (let gx = 0; gx * cell < W; gx++) {
      const roll = rand(), px = rand(), py = rand(), many = rand();
      if (roll < 0.34) continue;
      const x = (gx + 0.12 + px * 0.76) * cell;
      const y = (gy + 0.12 + py * 0.76) * cell;
      if (x < 16 || x > W - 16 || y < 10 || y > H - 10 || !free(x, y)) continue;
      if (many < 0.52) {
        out.push({ x, y, face: rand() * TAU, size, kind: "stroll" });
      } else {
        const n = many < 0.8 ? 2 : many < 0.94 ? 3 : 5;
        const from = out.length;
        circle(out, x, y, n, size, rand, -1);
        for (let i = out.length - 1; i >= from; i--) {
          out[i].kind = "stroll";
          if (!free(out[i].x, out[i].y)) out.splice(i, 1);
        }
      }
    }
  }
};

export function places() {
  const rand = rng(12);
  const out = [];
  const W = document.documentElement.clientWidth;
  const size = W < 700 ? 11 : 13.5;

  const fx = document.querySelector(".hero-fx");
  if (shown(fx)) word(out, fx, rand);

  // people who stopped to look at the portrait
  const pic = document.querySelector(".hero-figure");
  if (shown(pic)) {
    const b = pageRect(pic);
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const tilt = parseFloat(getComputedStyle(pic).getPropertyValue("--tilt")) * (Math.PI / 180) || 0;
    const w = pic.offsetWidth / 2 + size * 1.3, h = pic.offsetHeight / 2 + size * 1.3;
    const n = Math.round((w + h) / (size * 2.5));
    for (let i = 0; i < n; i++) {
      // round the edge, thinner along the top so the word above stays clear
      const s = rand() * 4;
      const e = rand() * 2 - 1;
      let x, y;
      if (s < 0.45) (x = e * w), (y = -h);
      else if (s < 1.8) (x = -w - rand() * size * 1.6), (y = e * h);
      else if (s < 2.7) (x = w + rand() * size), (y = e * h);
      else (x = e * w), (y = h + rand() * size * 1.8);
      const px = cx + x * Math.cos(tilt) - y * Math.sin(tilt);
      const py = cy + x * Math.sin(tilt) + y * Math.cos(tilt);
      if (px > W - 8 || out.some((p) => p.kind === "look" && Math.hypot(p.x - px, p.y - py) < size * 1.15)) continue;
      out.push({ x: px, y: py, face: Math.atan2(cy - h * 0.35 - py, cx - px), size, kind: "look" });
    }
  }

  // one person per author, as many as actually signed the paper
  document.querySelectorAll(".pubs li").forEach((li) => {
    const slot = li.querySelector(".year");
    if (!shown(slot)) return;
    const b = pageRect(slot);
    circle(out, b.x + b.w * 0.42, b.y + b.h / 2, Number(li.dataset.people) || 1, size * (W < 700 ? 1.42 : 1.9), rand);
  });
  document.querySelectorAll(".wip li").forEach((li) => {
    const slot = li.querySelector("h3");
    if (!shown(slot)) return;
    const b = pageRect(slot);
    circle(out, b.x + size * 2.6, b.y - size * 4.9, countAuthors({ authors: li.querySelector(".authors")?.textContent || "" }), size * 1.42, rand);
  });
  document.querySelectorAll(".rows li a").forEach((a) => {
    const slot = a.querySelector(".chip");
    if (shown(slot)) occasion(out, pageRect(slot), slot.textContent, size * (W < 700 ? 1.2 : 1.55), rand);
  });

  // the interest group: a ring round its own headline, with one place left open
  const ring = document.querySelector(".page:has(.prose h2) > h1");
  if (shown(ring)) {
    const b = pageRect(ring);
    const s = size * (W < 700 ? 1.5 : 2.3);
    const r = Math.min(b.w, b.h) / 2 - s * 0.7;
    const n = Math.floor((TAU * r) / (s * 1.5));
    for (let i = 1; i < n; i++) {
      const a = 0.35 + (i / n) * TAU;
      out.push({
        x: b.x + b.w / 2 + Math.cos(a) * r, y: b.y + b.h / 2 + Math.sin(a) * r,
        face: a + Math.PI, size: s, red: i === n - 3, kind: "group",
      });
    }
  }

  // contact: two people, close enough to talk
  const talk = document.querySelector(".page:has(.legal) > h1");
  if (shown(talk)) {
    const b = pageRect(talk);
    const s = W < 1000 ? Math.min(W * 0.17, 84) : Math.min(W * 0.075, 124);
    const cx = W < 1000 ? W * 0.34 : W * 0.62;
    const cy = W < 1000 ? b.y + b.h - s * 1.75 : b.y + s * 1.1;
    out.push({ x: cx - s * 0.7, y: cy - s * 0.16, face: 0.22, size: s, red: true, kind: "giant" });
    out.push({ x: cx + s * 0.7, y: cy + s * 0.16, face: Math.PI + 0.22, size: s, kind: "giant" });
  }

  strollers(out, size, rand);
  return out;
}
