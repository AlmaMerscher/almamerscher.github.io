// X — the front page tears along the line break in her own headline. Scrolling pulls the
// two halves apart; ScrollField's twelve people and their ties lie underneath.
const NS = "http://www.w3.org/2000/svg";
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// seeded, so the sheet tears the same way on every visit
const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// A torn edge is rough at every scale: halve the span, halve the jump, repeat.
const tear = (rand, depth, rough) => {
  let pts = [0, 0];
  let jump = rough;
  for (let i = 0; i < depth; i++) {
    const next = [];
    for (let j = 0; j < pts.length - 1; j++) {
      next.push(pts[j], (pts[j] + pts[j + 1]) / 2 + (rand() - 0.5) * jump);
    }
    next.push(pts[pts.length - 1]);
    pts = next;
    jump *= 0.56;
  }
  return pts;
};

export function start() {
  const stage = document.querySelector("[data-stage]");
  const heading = stage?.querySelector(".stage-h");
  if (!stage || !heading) return () => {};
  const inner = stage.querySelector(".stage-inner");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // the two lines of the h2, exactly as written on the page
  const lines = [...heading.childNodes].map((n) => n.textContent.trim()).filter(Boolean);
  const edge = tear(rng(1907), 8, 9);
  const fibre = tear(rng(77), 8, 2.4);

  const sheet = (half, text) => {
    const el = document.createElement("div");
    el.className = "x-sheet";
    el.dataset.half = half;
    el.setAttribute("aria-hidden", "true");
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("preserveAspectRatio", "none");
    const top = half === "top";
    // both halves share one line, at the middle of the stage: 50/56 of a sheet's height
    const line = top ? 89.3 : 10.7;
    const path = (cls, offset) => {
      const p = document.createElementNS(NS, "path");
      p.setAttribute("class", cls);
      const n = edge.length - 1;
      const pts = edge.map((v, i) => `${((i / n) * 100).toFixed(2)},${(line + v + offset(i)).toFixed(2)}`);
      p.setAttribute("d", top ? `M0,-2 L${pts.join(" L")} L100,-2 Z` : `M0,102 L${pts.join(" L")} L100,102 Z`);
      svg.appendChild(p);
    };
    // the white core of the paper shows on one side of a tear, wider here, thinner there
    if (!top) path("x-fibre", () => 0);
    else path("x-fibre", (i) => 0.5 + Math.abs(fibre[i]) * 0.9);
    path("x-paper", top ? () => 0 : (i) => 0.35 + Math.abs(fibre[i]) * 0.7);
    const p = document.createElement("p");
    p.textContent = text;
    el.append(svg, p);
    inner.appendChild(el);
    return el;
  };
  const a = sheet("top", lines[0] ?? "");
  const b = sheet("bottom", lines[1] ?? "");

  const place = () => {
    const r = stage.getBoundingClientRect();
    const travel = r.height - window.innerHeight;
    const p = travel > 0 ? clamp(-r.top / travel) : 0;
    // the first tenth holds the headline still, so it can be read before it goes
    const k = reduced ? 0.42 : clamp((p - 0.1) / 0.62);
    const e = k * k * (3 - 2 * k);
    a.style.transform = `translate3d(0, ${(-104 * e).toFixed(2)}%, 0) rotate(${(-2.4 * e).toFixed(3)}deg)`;
    b.style.transform = `translate3d(0, ${(104 * e).toFixed(2)}%, 0) rotate(${(1.7 * e).toFixed(3)}deg)`;
  };

  // 100vw counts the scrollbar in, so the stage would stick out by its width
  const measure = () => {
    stage.style.setProperty("--bleed", `${document.documentElement.clientWidth}px`);
  };
  const onResize = () => {
    measure();
    onScroll();
  };

  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      place();
    });
  };
  measure();
  place();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize);

  return () => {
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onResize);
    stage.style.removeProperty("--bleed");
    a.remove();
    b.remove();
  };
}
