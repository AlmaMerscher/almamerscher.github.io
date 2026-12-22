# Personal website — Alma-Sophia Merscher

Academic/professional profile, blog, and speaking list. Built with Astro, deployed as a
static site to a German host.

## Commands

```
npm run dev      # local dev server
npm run build    # production build into dist/
npm run preview  # preview the production build
```

## Layout of the project

```
src/
  layouts/Layout.astro     shared shell: nav, footer, <head>
  pages/                   one file per route
    index.astro            Welcome — hero with photo, intro, signpost cards
    research.astro         intro prose + publication list
    engagements.astro      talks/panels/media, grouped by type
    interest-group.astro   the international loneliness interest group
    contact.astro          contact details + Impressum (#impressum anchor)
  styles/global.css        design tokens + base styles
public/images/             hero photo, exported as WebP at two sizes plus a
                           head-and-shoulders crop for small screens
```

Nav is five items: Welcome, Research, Engagements, Interest Group, Contact.

**A blog is planned but deliberately not in this version.** The working implementation
(`src/pages/blog/`, `src/content/`, `src/content.config.ts`) is in git history — recover
it with `git show cf4671d:<path>` rather than rebuilding from scratch.

## Design

Per Alma's design brief: **deep petrol teal `#174B4B` is the identity colour**, warm
ivory the type on it, **burnt orange the preferred accent**, with golden mustard and warm
red as secondary accents. Bold, contemporary, editorial. She explicitly rejected beige,
taupe, sand and cream grounds, so `--bg` is a pale teal-tinted neutral, not a cream.

Teal carries the prominent bands — the hero and the footer. Body pages stay light for
reading, with teal and orange doing the accent work.

**The brief's accents fail WCAG in several natural placements.** The header comment in
`global.css` lists the measured ratios and why each derived token exists. The ones that
bite: burnt orange is large-text/UI only on teal (3.10:1), warm red is unusable on teal
(2.10:1), and buttons take `--on-accent` dark type, never ivory (ivory on orange is
2.78:1). Use `--mustard` for small text on teal and `--accent-deep` for small accent text
on light.

The hero photo is **pre-composited onto `--teal`** (`alma-portrait-teal-*.webp`), because
the cutout's anti-aliased edge is measurably brighter than a dark ground and haloes
around the hair otherwise. **If `--teal` changes, regenerate those files** or the photo
shows a rectangle of the old colour. `alma-portrait-*.webp` is the transparent original
to regenerate from.

The hero has an explicit `height`, not `min-height`, and the photo is absolutely
positioned. With the photo in flow, `height: 100%` on a content-sized grid row is
circular and the hero grew to 1415px.

Check contrast when changing any colour. Several values here are chosen to clear 4.5:1
at small sizes and are not free to nudge: `--accent-rust-deep` exists because
`--accent-rust` is 3.83:1 on the oat tone, and `--cat-2` was darkened from `#a3781f`
(3.92:1) for the same reason.

German compound nouns overflow narrow viewports, so German text carries `lang="de"` and
hyphenates.

### Nine versions

Nine presentations of the same content, switched by `data-version` on `<html>` and
chosen with `?v=a` … `?v=i`. A–D each live in their own stylesheet
(`src/styles/v-a.css` … `v-d.css`) and each takes one method from Alma's own research
and lets it run the layout, type and motion of every section, not just the palette:

- **A Night** — the city after dark. People are lit windows; in the hero the visitor's
  pointer ties the nearest ones together, and lights go out as you scroll. Fraunces italic.
- **B Fixation** — her eye-tracking lab. Isoluminant mid-grey, a fixation cross, the name
  "centralises" (her finding on reduced gaze dispersion), a face-viewing scanpath over
  the portrait, the visitor's own scanpath, and dwell timers on what they read. Archivo
  with its width axis.
- **C Day** — ecological momentary assessment. The page is one day: the ground follows
  the light from morning to night as you scroll, a clock follows, and every block shows
  the time it is "sampled". Instrument Serif.
- **D Freeze** — psychophysiology. A journal figure: white, black axes, booktabs tables,
  numbered event markers, and a live heart-rate strip under the nav that speeds up with
  scrolling and decelerates when the visitor stops (defensive freezing). Inter.

F–I (2026-12-22, `v-f.css` … `v-i.css`) start from places where people are connected:

- **F Newsletter** — a two-ink risograph sheet on pink stock. Only paper, blue and red
  exist. The halftone portrait and the headline shadow are out of register on arrival and
  slide together with scrolling (`--mx`/`--my`). Bowlby One, Vollkorn.
- **G Fridge door** — post-its, instant photos, and headings split into magnet letters.
  Everything can be dragged. `rotate` is each thing's tilt, `translate` belongs to the
  drag, `transform` to the reveal; keep them apart. Titan One, Nanum Pen, Shantell Sans.
- **H Table** — a laid table from above, chairs pulling in on scroll. Her name and the row
  of people are cross-stitch drawn at build time (`Stitch.astro`). Caprasimo, Alegreya Sans.
- **I Overlap** — a pink and a yellow circle behind the page; the overlap is orange and she
  stands in it, researcher left, speaker right. Text must stay `--ink`, because it can lie
  on any of the four colours. Unbounded, Onest.

F–I use the shared markup plus `HeroExtras.astro` and `HomeExtras.astro` (class `.x`,
hidden unless a version turns a part on). They add no wording: the home lists come from
`src/data/engagements.ts` and `src/data/in-progress.ts`. Their pictures are made by
`node scripts/make-version-images.mjs`; rerun it if a paper, ink or backdrop colour changes.

**No small label above a heading.** Alma finds eyebrows and mini-headings a mark of
AI-made sites (2026-12-22). `versions.css` hides `.eyebrow` everywhere but E, and in F–I
status, outlet and format lines come after the title. Don't reintroduce them.

The live parts are in `src/components/VersionFX.astro` (A–D) and `VersionFX2.astro` (F–I,
registered on `window.__vfxMore`), one start function per version,
each returning its own teardown. It reruns on version switch (a MutationObserver on
`data-version`) and on `astro:page-load`, and stops on `astro:before-swap`.
**C writes colour tokens as inline style on `<html>`; its teardown must remove them**,
or switching to E leaves E with C's colours.

**Every A–D and F–I rule is written under `:root[data-version="x"]:not(#_)`.** The `:not(#_)`
adds ID weight so version rules beat the pages' scoped styles without `!important`,
and nothing written for them can reach E. The files use CSS nesting; `astro.config.mjs`
sets a `cssTarget` so the build flattens it for older iPhones.

**E is the original and must stay byte-for-byte the same.** It has no stylesheet:
`global.css` and the pages' own scoped styles ARE E. Markup added for A–D (`.hero-fx`,
`.gaze`, `.ecg`, `.fx-layer`) is hidden by default. Before shipping a change, compare
E's computed layout against the previous build — on 2026-12-21 all five pages matched
exactly (positions, colours, fonts, borders). E also keeps `ConnectionField` (the click
toggle); A–D get `ScrollField` (the pinned scroll stage), which draws people as circles
or, in A, as windows. F–I get neither.

Rules that hold the set together:

- **State lives in the URL, never in storage.** A link is shareable and nothing is written
  to the visitor's device, which is also what keeps the no-cookie position intact.
- **The version is set in an inline `<head>` script before first paint.** Without it the
  page shows A for a frame and repaints on every navigation.
- **Portraits:** A and D use a composite flattened onto their hero ground
  (`alma-a-*.webp`, `alma-d-*.webp`), E uses `alma-portrait-teal-*.webp`. B and C use the
  transparent `alma-portrait-*.webp` because C's ground changes with the hour and B's
  scanpath blends over it. Change A's or D's hero ground and you must regenerate its file.
- **A's city is kept out from behind the portrait** (VersionFX measures the figure), because
  the composite would show as a rectangle in front of any building.
- **`.intro a` colours every link in the welcome text, including the signposts and LinkedIn
  pills.** Dark pills need an `.intro a.connect-card` rule or their text takes the link
  colour; B and D have one.
- `--foot-text` and `--on-marker` exist because a light hero or a dark page broke an
  assumption the original tokens made.

Fonts are self-hosted through `@fontsource` packages, so nothing is fetched from a CDN.

### Four more versions: W, X, Y, Z

A second, separate set, chosen with `?v=w|x|y|z`. It shares the pages and their content
with A–I and nothing else, so either set can be worked on without touching the other:
styles in `src/styles/v-w.css` … `v-z.css` and `wz.css`, scripts in `src/versions/`,
markup in `src/components/wz/`. Same `:root[data-version="x"]:not(#_)` rule as A–D.

- **W Blog** — a fixed panel with her portrait. It takes the color and the year of the entry
  being read; on a page change only the right column moves. Familjen Grotesk, Literata.
- **X Newspaper** — green newsprint (F already has the pink one), black-green ink, magenta
  as the one spot color. The portrait is a line engraving made by
  `node scripts/make-wz-images.mjs`; rerun it if `--ink` or `--light` changes. The front page
  tears along the line break in "What pulls people apart, / what holds them together".
  Pages turn.
  Roboto Serif (a cut-down file in `src/fonts/`, headlines only), Newsreader.
- **Y Academia** — her publications as books on a shelf, each spine as wide as its number of
  authors. On the way to Research every book travels to its own entry. EB Garamond.
- **Z Square** — a square from above, drawn in WebGL2 without a library. `z-places.js`
  decides who stands where, `z.js` moves them, `z-render.js` draws. Groups next to
  publications have exactly as many people as the paper has authors. Alma is the one in
  red, and nobody else may wear red. Nothing is drawn while nobody moves.

Things to know before changing them:

- `WZ.astro` loads each version's script on demand; every module exports `start()` and
  returns its teardown, called with `"switch"` or `"leave"` (page change).
- The author count comes from the APA string (`wz/people.js`). Where APA shortens the list
  with "…", set `people:` on the entry in `research.astro`.
- `Shelf.astro` and `Stream.astro` read the publications exported by `research.astro` and
  `src/data/engagements.ts`, so a new entry shows up in all four versions by itself.
- Z falls back to a plain poster and no crowd without WebGL2 (`data-flat`).
- No scroll fade-ins in this set, on purpose. No small label above a title either: outlet,
  format, status and date follow it, as in F–I.
- Thirteen letters fit beside the site name only from 1361px up; below that the switch sits
  at the foot. `--switch-room` in `wz.css` keeps W–Z's own header clear of it.

### Motion and interaction

Visual language borrows from Ines Montani: a yellow marker highlight (`.hl`), hand-drawn
squiggle underlines (`.squiggle`), pill toggles filled with `--marker`. The interaction
idea — one illustration with switchable states — comes from ronacher.eu, but the
illustration is `ConnectionField.astro`, which is about Alma's own subject: twelve people
shown connected and apart.

All JavaScript is **vanilla and inline**, no framework and no dependency, because of the
no-third-party-request rule. Three things it must keep doing:

- **`<noscript>` in `Layout.astro` neutralises every reveal.** Without it, JS off means
  `[data-reveal]` stays at `opacity: 0` and the page looks empty.
- **The reveal observer also accepts `boundingClientRect.top < 0`.** A fast scroll or an
  anchor jump can carry an element from below the viewport to above it between ticks, so
  intersection alone leaves it invisible forever.
- **Tweens are time-based, never per-frame.** A per-frame lerp runs at whatever rate the
  device paints: it crawls on a throttled tab and sprints at 120Hz.

Reveals, word entrances and stroke drawing all sit inside
`@media (prefers-reduced-motion: no-preference)`, so reduced motion gets the finished
state with no animation at all.

**All colors and fonts are CSS custom properties in `src/styles/global.css`.** Change
them there and the whole site follows. Never hardcode a hex value in a component.

Type: serif (`--font-serif`) for headings, sans (`--font-sans`) for body.

## Dependencies and assets

Alma lifted the two former hard rules on 2026-12-21: dependencies are no longer kept
near-empty, and external requests are no longer forbidden. Add whatever libraries the
design genuinely needs.

**Still prefer self-hosting fonts and libraries**, not as a rule but because it is free to
do and keeps a known risk off the table: loading Google Fonts from Google's servers has
been ruled a GDPR violation in Germany and set off a wave of warning letters. Vendoring a
file into `public/` costs nothing and avoids that entirely. Ship it from her own domain
unless there is a real reason not to.

## Legal

1. **No cookies, no tracking.** The site sets nothing, which is why it needs no cookie
   banner. Adding either reintroduces that requirement. Prefer URL parameters over
   storage for UI state.
2. **Analytics, if added, should be cookieless and EU-hosted** (GoatCounter, Plausible,
   or self-hosted Matomo). Never Google Analytics.
3. **The Impressum must be reachable from every page** (§ 5 DDG). It lives on
   `contact.astro` under the `#impressum` anchor and the footer links to it. Current law
   is DDG and TDDDG — not TMG or TTDSG. Older templates get this wrong.

   Alma decided on 2026-09-22 not to publish a Datenschutzerklärung. She was told that
   GitHub processes visitor IPs in the US and that this triggers the Art. 13 DSGVO duty
   to inform. It is her decision — don't raise it again unless she asks.

## Content

Publications are a plain array at the top of `research.astro`; engagements and work in
progress live in `src/data/`, because the home page of F–I shows them too. Edit those arrays to add entries. If either list grows past a
couple of dozen, move it to a content collection.

**Propose any user-facing copy to Alma in chat and wait for her yes before putting it in
a page.** Headlines, intros, taglines, button labels, page descriptions. Rewriting text
she supplied is fine when she asks, but flag any phrase added that was not in her
original. Structural and CSS work does not need this.

When adding an outbound link, strip tracking parameters (`utm_*`, LinkedIn's `rcm=`) and
expand shorteners such as `lnkd.in` to their real destination first.

## Conventions

- Page-specific CSS goes in that page's `<style>` block; anything shared goes in
  `global.css`.
- Every page sets its own `<title>` via the `title` prop on `Layout`.
- Write for a general reader, not an academic committee — this is a personal site.
- **American spelling** (behavior, organized, randomized, synthesize), matching Alma's
  own writing. Don't drift into British forms.
- In `.astro` markup, a newline between text and an inline `<a>` collapses to nothing
  rather than a space. Use `{" "}` or keep them on one line, or words run together.

## Hosting

**GitHub Pages**, chosen by Alma with the tradeoffs stated: US servers, visitor IPs
logged, no AVV, and the repository must be public on a free plan. Don't re-litigate this.
One consequence that does still apply: anything committed is permanently in public git
history — including the Impressum address.

Deploys run from `.github/workflows/deploy.yml` on every push to `main`. `astro.config.mjs`
assumes the site is served from a domain root; serving from a subpath would require
setting `base` *and* updating every hardcoded internal link.

## Status

Done: Welcome (hero, photo, intro text), Research (opening paragraph and eight
publications), Engagements (ten entries grouped by type).

Still placeholder: the Engagements intro paragraph, the Interest Group's "How it works"
and "Joining" sections, the Contact links, and the Impressum — which needs generating
with a German provider and pasting in.

The site is not live. The repository is private and the deploy workflow is disabled;
publishing means making the repo public and re-enabling the workflow, and Alma asks for
both deliberately.
