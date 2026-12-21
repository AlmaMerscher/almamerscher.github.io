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

### Five versions

`src/styles/versions.css` holds five presentations of the same content, switched by
`data-version` on `<html>` and chosen with `?v=a|b|c|d|e`. Each is derived from Alma's
subject rather than from a style shelf: **A Ties** (ink ground, hairlines running between
parts), **B Proximity** (corridor green-grey, blocks a hairline apart, never touching),
**C Signal** (broadcast: Anton caps, mono readouts, one alert red), **D Measure** (graph
paper, ruled grid, tabular numbers).

**E is the original** — the site as it stood before the redesign: petrol teal, burnt
orange, the pale teal-tinted ground. It has no token block, because `global.css` still
holds exactly those values; E is the *absence* of an override. Don't "add" E's tokens to
`versions.css` — that would duplicate the defaults and they would drift apart.

**E also keeps the other figure.** The home page renders both `ConnectionField` (the
click toggle, E only) and `ScrollField` (the pinned scroll stage, A–D only); CSS decides
which one the version shows. Version state is client-side, so neither can be chosen at
build time.

**Grounds come from the subject, not from a palette shelf.** B was `#efe9df` and D was
`#fbfbfa` — the beige and off-white the anti-default rules name outright. They are now
a corridor green-grey and graph paper. Each version also carries a trace of what makes
it: scan lines on A's lab monitor, a halftone dot grid on C's print, the ruled grid on D.
B carries none on purpose, because its subject is bare proximity and a texture would fill
the very gaps it is about.

Rules that hold the set together:

- **State lives in the URL, never in storage.** A link is shareable and nothing is written
  to the visitor's device, which is also what keeps the no-cookie position intact.
- **The version is set in an inline `<head>` script before first paint.** Without it the
  page shows A for a frame and repaints on every navigation.
- **Each version has its own portrait composite** (`alma-a-640.webp` … `alma-d-640.webp`,
  and `alma-portrait-teal-640.webp` for E), flattened onto that version's hero ground,
  loaded as a CSS background so the browser fetches only the matching one. Change a hero
  ground and you must regenerate its file, or the photo carries a rectangle of the old
  colour. Regenerate from `alma-portrait-640.webp`, the transparent original.
- **Two heroes are dark (A, C) and three are light (B, D, E)** on purpose, so the set
  reads apart rather than as five palettes of one layout.
- Tokens that only exist because a light hero broke a dark assumption: `--foot-text`
  (the footer stays dark when the hero is light) and `--on-marker` (body colour is light
  on a dark version and would vanish on the yellow marker).

Fonts are self-hosted through `@fontsource` packages, so nothing is fetched from a CDN.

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

Publications and engagements are plain arrays at the top of `research.astro` and
`engagements.astro`. Edit those arrays to add entries. If either list grows past a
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
