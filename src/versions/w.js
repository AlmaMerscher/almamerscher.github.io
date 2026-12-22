// W — the panel follows what you read: colour is the kind of entry, the numeral its year.
export function start() {
  const panel = document.querySelector(".w-panel");
  if (!panel) return () => {};
  const yearHost = panel.querySelector(".w-year");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pageTone = document.querySelector("script[data-page-tone]")?.dataset.pageTone ?? "welcome";

  const text = (el, sel) => (el.querySelector(sel)?.textContent ?? "").trim();
  const yearOf = (s) => (s.match(/\b\d{4}\b/) || [""])[0];

  // same year twice in a row is printed once
  let prev = null;
  document.querySelectorAll(".pubs li").forEach((li) => {
    const y = text(li, ".year");
    li.classList.toggle("yr-same", y === prev);
    prev = y;
  });

  const items = [...document.querySelectorAll(".st, .pubs li, .rows li")].map((el) => {
    if (el.classList.contains("st")) return { el, tone: el.dataset.tone, year: el.dataset.year };
    if (el.closest(".pubs")) return { el, tone: "publication", year: yearOf(text(el, ".year")) };
    const tone = text(el, ".chip").toLowerCase();
    el.dataset.tone = tone;
    return { el, tone, year: yearOf(text(el, ".date")) };
  });

  let year = null;
  const showYear = (y) => {
    if (y === year) return;
    const up = !year || !y || y < year; // reading down goes back in time
    year = y;
    const old = yearHost.querySelector("span:last-child");
    const next = document.createElement("span");
    next.textContent = y;
    yearHost.appendChild(next);
    const done = () => {
      while (yearHost.firstChild && yearHost.firstChild !== next) yearHost.firstChild.remove();
    };
    if (reduced || !next.animate) return done();
    const d = up ? 1 : -1;
    const timing = { duration: 520, easing: "cubic-bezier(0.3, 0, 0.1, 1)", fill: "both" };
    if (old) old.animate([{ transform: "none" }, { transform: `translateY(${-100 * d}%)` }], timing);
    next.animate([{ transform: `translateY(${100 * d}%)` }, { transform: "none" }], timing).finished.then(done, done);
  };

  const read = () => {
    const line = window.innerHeight * 0.45;
    let now = null;
    for (const it of items) {
      const r = it.el.getBoundingClientRect();
      if (r.height && r.top <= line) now = it;
    }
    const tone = now ? now.tone : pageTone;
    if (panel.dataset.tone !== tone) panel.dataset.tone = tone;
    showYear(now ? now.year : "");
  };

  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      read();
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  // the filter on Engagements hides rows without scrolling
  document.addEventListener("click", onScroll);
  read();

  return () => {
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onScroll);
    document.removeEventListener("click", onScroll);
    yearHost.textContent = "";
    document.querySelectorAll(".rows li[data-tone]").forEach((li) => li.removeAttribute("data-tone"));
  };
}
