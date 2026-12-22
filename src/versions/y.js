// Y — almost everything is CSS. Two things are not: titles are set as large as their spine
// allows, and the record a spine was opened on is marked, because :target does not follow
// a client-side navigation.
export function start() {
  const mark = () => {
    document.querySelectorAll(".pubs li.is-here").forEach((li) => li.classList.remove("is-here"));
    if (/^#pub-\d+$/.test(location.hash)) document.querySelector(location.hash)?.classList.add("is-here");
  };
  const shelf = document.querySelector(".shelf");
  const fit = () => {
    const range = document.createRange();
    shelf.querySelectorAll(".book a").forEach((a) => {
      const title = a.querySelector(".book-title");
      const year = a.querySelector(".book-year");
      const upright = getComputedStyle(a).writingMode.startsWith("vertical");
      title.style.removeProperty("--fit");
      if (!upright) return;
      const room = a.getBoundingClientRect();
      const end = year.getBoundingClientRect().top;
      range.selectNodeContents(title);
      for (let k = 1; k > 0.6; k -= 0.04) {
        title.style.setProperty("--fit", k.toFixed(2));
        const r = range.getBoundingClientRect();
        if (r.width <= room.width - 5 && r.bottom <= end - 4) break;
      }
    });
  };
  const watch = shelf && new ResizeObserver(fit);
  if (watch) {
    watch.observe(shelf);
    document.fonts.ready.then(fit);
  }
  mark();
  window.addEventListener("hashchange", mark);
  return () => {
    window.removeEventListener("hashchange", mark);
    watch?.disconnect();
    document.querySelectorAll(".pubs li.is-here").forEach((li) => li.classList.remove("is-here"));
  };
}
