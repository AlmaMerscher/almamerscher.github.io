// Z — the crowd. Every person has a place on every page (z-places.js); going to another
// page means the same people walk to their next place, on the same canvas, which Astro
// carries over. Three more things move them: the pointer (they make room for it), the two
// large links (they line up under the one you point at) and the scroll through "What pulls
// people apart", which drives twelve of them. When nobody walks, nothing is drawn.
import { createRenderer } from "./z-render.js";
import { places, rng } from "./z-places.js";

const COLOURS = { ground: "#ffc21c", shade: "#e08c00", paper: "#2f55f0" };
const RED = [0.9, 0.1, 0.09];
const HAIR_RED = [0.27, 0.15, 0.1];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
// nobody else wears red
const CLOTHES = [
  "#16203f", "#16203f", "#1d1512", "#1d1512", "#24408f", "#2f55f0", "#fff7ec", "#fff7ec",
  "#fff7ec", "#ff7fb6", "#0c8a80", "#0f5c4c", "#7fc6ee", "#6b1238", "#3c4a63", "#b9dfd0",
].map(rgb);
const HAIR = ["#1a1210", "#1a1210", "#2e1c12", "#4a2c18", "#7a4a22", "#d9a441", "#8f8a86", "#a4431c"].map(rgb);
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = (t) => t * t * (3 - 2 * t);

// Survives page changes: the canvas is persisted, so the people on it are too.
const S = { host: null, canvas: null, r: null, crowd: [], buf: null, ties: new Float32Array(64 * 6), top: 0, w: 0, h: 0, carry: false };
const chance = rng(5);

const person = (red) => ({
  on: false, red, cloth: red ? RED : CLOTHES[(chance() * CLOTHES.length) | 0],
  hair: red ? HAIR_RED : HAIR[(chance() * HAIR.length) | 0], long: red || chance() < 0.42 ? 1 : 0,
  x: 0, y: 0, a: 0, s: 13, fx: 0, fy: 0, tx: 0, ty: 0, fs: 13, ts: 13, face: 0, t0: 0, d: 0,
  bend: 0, walk: false, phase: chance() * TAU, amp: 0, ox: 0, oy: 0, home: null, then: null,
});

const mount = () => {
  const host = document.querySelector(".z-square");
  if (!host) return false;
  if (S.r && S.host === host) return true;
  host.replaceChildren();
  const canvas = document.createElement("canvas");
  let r = null;
  try {
    r = createRenderer(canvas, COLOURS);
  } catch (e) {
    console.warn("Square: drawing without the crowd.", e);
  }
  if (!r) {
    host.dataset.flat = "";
    return false;
  }
  delete host.dataset.flat;
  host.appendChild(canvas);
  Object.assign(S, { host, canvas, r, crowd: [], w: 0, h: 0, carry: false });
  const img = new Image();
  img.onload = () => {
    r.setPhoto(img);
    S.wake?.();
  };
  img.src = "/images/alma-y.webp";
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    host.dataset.flat = "";
    S.r = null;
  });
  canvas.addEventListener("webglcontextrestored", () => S.restart?.());
  return true;
};

// A new page is in and scrolled to its top before the page-load event: keep the picture
// under the visitor's eyes where it was.
document.addEventListener("astro:after-swap", () => {
  if (!S.carry || !S.canvas) return;
  const by = scrollY - S.carryY;
  S.top += by;
  S.canvas.style.transform = `translate3d(0, ${S.top}px, 0)`;
  for (const p of S.crowd) (p.y += by), (p.fy += by), (p.ty += by);
  S.carryY = scrollY;
});

export function start() {
  if (!mount()) return () => {};
  const { r, canvas, host } = S;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hover = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const stage = document.querySelector("[data-stage]");
  const svg = stage?.querySelector(".stage-svg");
  const pic = document.querySelector(".hero-figure");
  const off = new AbortController();
  const on = (t, e, f, o) => t.addEventListener(e, f, { ...o, signal: off.signal });
  let raf = 0, last = 0, busyUntil = 0, mouse = null, poster = null, stepped = 0, lastK = 0;

  // the twelve on the stage: the first is her
  const twelve = Array.from({ length: 12 }, (_, i) => {
    const p = person(i === 0);
    if (i) p.cloth = CLOTHES[[0, 9, 6, 5, 10, 2, 12, 13, 7, 4, 11][i - 1]];
    return p;
  });

  const go = (p, x, y, face, size, delay, now) => {
    const dist = Math.hypot(x - p.x, y - p.y);
    p.fx = p.x; p.fy = p.y; p.tx = x; p.ty = y; p.fs = p.s; p.ts = size; p.face = face;
    p.t0 = now + delay;
    p.d = clamp(dist / 0.5, 420, 1750) * (0.88 + chance() * 0.24);
    p.bend = (chance() - 0.5) * Math.min(dist * 0.22, 90);
    p.walk = true;
  };
  const put = (p, x, y, face, size) => {
    p.x = p.fx = p.tx = x; p.y = p.fy = p.ty = y; p.a = p.face = face; p.s = p.fs = p.ts = size;
    p.walk = false; p.amp = 0;
  };
  const edge = (x, y, m = 60) => {
    // the nearest way out of the window, for whoever has no place here
    const l = x, rr = innerWidth - x, t = y - scrollY, b = scrollY + innerHeight - y;
    const n = Math.min(l, rr, t, b);
    return n === l ? [-m, y] : n === rr ? [innerWidth + m, y] : n === t ? [x, scrollY - m] : [x, scrollY + innerHeight + m];
  };

  const arrange = (walkIn) => {
    const now = performance.now();
    const all = places();
    const y0 = scrollY - 80, y1 = scrollY + innerHeight + 80;
    const seen = (o) => o.y > y0 && o.y < y1 && o.x > -40 && o.x < innerWidth + 40;
    const order = (a, b) => ((a.x / 70) | 0) - ((b.x / 70) | 0) || a.y - b.y;

    for (const red of [false, true]) {
      const want = all.filter((t) => !!t.red === red);
      const pool = S.crowd.filter((p) => p.red === red);
      while (pool.length < want.length) {
        const p = person(red);
        S.crowd.push(p);
        pool.push(p);
      }
      const here = want.filter(seen).sort(order);
      const there = want.filter((t) => !seen(t));
      const present = pool.filter((p) => p.on && seen(p)).sort(order);
      const absent = pool.filter((p) => !(p.on && seen(p)));
      const walkers = here.filter((t) => t.kind !== "giant");
      // spread the pairing over the whole field, so nobody crosses the entire square
      const used = new Set();
      const step = Math.max(1, present.length / Math.max(1, walkers.length));
      here.forEach((t) => {
        const i = Math.floor(walkers.indexOf(t) * step);
        let p = t.kind === "giant" ? null : present[i];
        if (p && used.has(p)) p = null;
        if (p) used.add(p);
        else {
          p = absent.pop() ?? present.find((q) => !used.has(q));
          used.add(p);
          if (!(p.on && seen(p))) {
            const [ex, ey] = t.kind === "giant" ? [t.x < innerWidth * 0.6 && innerWidth < 1000 ? -t.size : innerWidth + t.size, t.y] : edge(t.x + (chance() - 0.5) * 500, t.y + (chance() - 0.5) * 300);
            put(p, ex, ey, 0, t.size);
          }
        }
        p.on = true;
        p.then = null;
        p.kind = t.kind;
        p.home = t;
        if (still || !walkIn) put(p, t.x, t.y, t.face, t.size);
        else go(p, t.x, t.y, t.face, t.size, chance() * 380, now);
      });
      const rest = pool.filter((p) => !used.has(p));
      rest.forEach((p, i) => {
        const t = there[i] ?? null;
        p.home = t;
        p.kind = t?.kind;
        if (p.on && seen(p) && walkIn && !still) {
          const [ex, ey] = edge(p.x, p.y);
          go(p, ex, ey, 0, p.s, chance() * 200, now);
          p.then = t || "leave";
        } else if (t) {
          put(p, t.x, t.y, t.face, t.size);
          p.on = true;
          p.then = null;
        } else p.on = false;
      });
    }
    const need = (S.crowd.length + 12) * r.floats;
    if (!S.buf || S.buf.length < need) S.buf = new Float32Array(need * 2);
    wake(400);
  };

  const size = () => {
    const w = document.documentElement.clientWidth;
    const h = Math.min(Math.ceil(innerHeight * 1.4), document.documentElement.scrollHeight);
    if (w === S.w && h === S.h) return;
    S.w = w;
    S.h = h;
    r.resize(w, h, Math.min(devicePixelRatio || 1, 2));
  };

  const write = (i, x, y, a, s, p, amp) => {
    const b = S.buf, k = i * r.floats;
    b[k] = x; b[k + 1] = y - S.top; b[k + 2] = a; b[k + 3] = s;
    b.set(p.cloth, k + 4);
    b.set(p.hair, k + 7);
    b[k + 10] = Math.sin(p.phase) * amp;
    b[k + 11] = p.long;
    b[k + 12] = 1;
  };

  const frame = (now) => {
    raf = 0;
    const dt = Math.min(now - last, 50);
    last = now;
    // the canvas travels with the page and is only as tall as it must be; moving it and
    // drawing on it happen in the same frame, so the people never slip against the text
    const docH = document.documentElement.scrollHeight;
    S.top = Math.round(clamp(scrollY - (S.h - innerHeight) / 2, 0, Math.max(0, docH - S.h)));
    canvas.style.transform = `translate3d(0, ${S.top}px, 0)`;

    let alive = now < busyUntil;
    let n = 0;
    const near = S.top - 60, far = S.top + S.h + 60;
    for (const p of S.crowd) {
      if (!p.on) continue;
      let speed = 0;
      if (p.walk) {
        alive = true;
        const t = (now - p.t0) / p.d;
        if (t > 0) {
          const k = clamp(t), e = smooth(k);
          const dx = p.tx - p.fx, dy = p.ty - p.fy, l = Math.hypot(dx, dy) || 1;
          const arc = Math.sin(Math.PI * e) * p.bend;
          const nx = p.fx + dx * e - (dy / l) * arc, ny = p.fy + dy * e + (dx / l) * arc;
          const mx = nx - p.x, my = ny - p.y, m = Math.hypot(mx, my);
          speed = m / Math.max(dt, 1);
          const want = k > 0.9 || m < 0.05 ? p.face : Math.atan2(my, mx);
          const turn = Math.atan2(Math.sin(want - p.a), Math.cos(want - p.a));
          p.a += turn * (1 - Math.exp(-dt * 0.014));
          p.phase += (m / p.s) * 2.3;
          p.x = nx; p.y = ny;
          p.s = p.fs + (p.ts - p.fs) * e;
          if (t >= 1 && Math.abs(turn) < 0.02) {
            p.walk = false;
            if (p.then === "leave") p.on = false;
            else if (p.then) put(p, p.then.x, p.then.y, p.then.face, p.then.size);
            p.then = null;
          }
        }
      }
      if (p.y < near || p.y > far) continue;
      // make room for the pointer, then step back
      let wx = 0, wy = 0;
      if (mouse && p.s < 60) {
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy) || 1, R = 74;
        if (d < R) (wx = (dx / d) * (R - d) * 0.8), (wy = (dy / d) * (R - d) * 0.8);
      }
      const ease = 1 - Math.exp(-dt * 0.011), sx = (wx - p.ox) * ease, sy = (wy - p.oy) * ease;
      if (Math.abs(wx - p.ox) + Math.abs(wy - p.oy) > 0.15) {
        alive = true;
        p.ox += sx; p.oy += sy;
        const m = Math.hypot(sx, sy);
        speed += m / Math.max(dt, 1);
        p.phase += (m / p.s) * 2.3;
      } else (p.ox = wx), (p.oy = wy);
      const amp = clamp((speed / p.s) * 420);
      p.amp += (amp - p.amp) * (1 - Math.exp(-dt * 0.02));
      if (p.amp > 0.01) alive = true;
      else p.amp = 0;
      write(n++, p.x + p.ox, p.y + p.oy, p.a, p.s, p, p.amp);
    }

    // the stage: positions come from the figure Alma's page already computes
    let m = 0;
    if (svg) {
      const box = stage.getBoundingClientRect();
      if (box.bottom > -100 && box.top < innerHeight + 100) {
        const to = svg.getScreenCTM();
        const travel = box.height - innerHeight;
        const k = still || travel <= 0 ? 0 : smooth(clamp((clamp(-box.top / travel) - 0.08) / 0.78));
        stepped += (clamp(Math.abs(k - lastK) * 140) - stepped) * (1 - Math.exp(-dt * 0.012));
        if (stepped > 0.01) alive = true;
        lastK = k;
        const at = (x, y) => [x * to.a + to.e, y * to.d + to.f + scrollY];
        const big = 47 * to.a;
        const [hx, hy] = at(310, 210);
        svg.querySelectorAll("circle").forEach((c, i) => {
          const [x, y] = at(+c.getAttribute("cx"), +c.getAttribute("cy"));
          const p = twelve[i];
          // together they face each other; on the way out they turn away, each to one side
          const inward = i ? Math.atan2(hy - y, hx - x) : 1.1;
          p.phase = k * 38 + i;
          write(n++, x, y, inward + (i ? (i % 2 ? 1 : -1) * Math.PI * smooth(clamp(k * 1.7)) : k * 1.4), big, p, stepped);
        });
        svg.querySelectorAll("line").forEach((l) => {
          const o = +l.getAttribute("stroke-opacity");
          if (o <= 0) return;
          const [x1, y1] = at(+l.getAttribute("x1"), +l.getAttribute("y1"));
          const [x2, y2] = at(+l.getAttribute("x2"), +l.getAttribute("y2"));
          S.ties.set([x1, y1 - S.top, x2, y2 - S.top, Math.max(1.6, 2.1 * to.a), o], m++ * 6);
        });
      }
    }

    r.draw(S.buf, n, S.ties, m, poster && { ...poster, y: poster.y - S.top });
    if (alive) wake();
  };

  const wake = (ms = 0) => {
    const now = performance.now();
    if (ms) busyUntil = Math.max(busyUntil, now + ms);
    if (raf || off.signal.aborted) return;
    if (now - last > 100) last = now - 16;
    raf = requestAnimationFrame(frame);
  };
  S.wake = wake;

  const readPoster = () => {
    if (!pic || !pic.getClientRects().length) return (poster = null);
    const b = pic.getBoundingClientRect();
    poster = {
      x: b.left + b.width / 2, y: b.top + scrollY + b.height / 2, w: pic.offsetWidth, h: pic.offsetHeight,
      a: (parseFloat(getComputedStyle(pic).getPropertyValue("--tilt")) || 0) * (Math.PI / 180),
    };
  };

  let shape = "";
  const measure = (walkIn) => {
    const key = `${document.documentElement.clientWidth}/${document.documentElement.scrollHeight}`;
    if (key === shape) return;
    shape = key;
    size();
    readPoster();
    arrange(walkIn);
  };

  // two links the size of a wall: whoever stands near lines up under the one you point at
  document.querySelectorAll(".signpost").forEach((a) => {
    let line = [];
    const gather = () => {
      if (still || line.length) return;
      const range = document.createRange();
      range.selectNodeContents(a.querySelector("h2"));
      const rows = [...range.getClientRects()];
      const b = rows[rows.length - 1];
      if (!b) return;
      const now = performance.now(), gap = 17;
      const n = Math.floor(b.width / gap);
      const y = b.bottom + scrollY + 12;
      const cx = b.left + b.width / 2;
      line = S.crowd
        .filter((p) => p.on && p.kind === "stroll" && !p.then)
        .map((p) => [Math.hypot((p.x - cx) * 0.6, p.y - y), p])
        .sort((p, q) => p[0] - q[0])
        .slice(0, n)
        .map((e) => e[1])
        .sort((p, q) => p.x - q.x);
      line.forEach((p, i) => go(p, b.left + (i + 0.5) * (b.width / line.length), y, -Math.PI / 2, p.home.size, chance() * 90, now));
      wake();
    };
    const part = () => {
      const now = performance.now();
      line.forEach((p) => p.home && go(p, p.home.x, p.home.y, p.home.face, p.home.size, chance() * 160, now));
      line = [];
      wake();
    };
    if (hover) {
      on(a, "pointerenter", gather);
      on(a, "pointerleave", part);
    }
    on(a, "focus", gather);
    on(a, "blur", part);
  });

  if (hover && !still) {
    on(window, "pointermove", (e) => {
      mouse = { x: e.clientX, y: e.clientY + scrollY, c: e.clientY };
      wake(60);
    }, { passive: true });
    on(document.documentElement, "pointerleave", () => {
      mouse = null;
      wake(60);
    });
  }
  // ScrollField writes its figure in its own frame, so keep reading a little longer
  on(window, "scroll", () => {
    if (mouse) mouse.y = mouse.c + scrollY;
    wake(240);
  }, { passive: true });

  let timer = 0;
  const watch = new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => measure(true), 120);
  });

  const carried = S.carry;
  S.carry = false;
  measure(true);
  if (!carried) wake(100);
  document.fonts.ready.then(() => {
    if (off.signal.aborted) return;
    watch.observe(document.body);
  });
  S.restart = () => {
    S.host = null;
    if (mount()) (shape = ""), measure(false);
  };

  return (why) => {
    off.abort();
    watch.disconnect();
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    S.wake = null;
    if (why === "leave") {
      S.carry = true;
      S.carryY = scrollY;
    } else {
      for (const p of S.crowd) p.on = false;
    }
  };
}
