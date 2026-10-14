# Tape Nav Kit

Procedural masking-tape graphics for a navigation bar. Each strip is torn to
the exact width of its label, so short ("misc") and long ("publications")
items both get real hand-ripped ends instead of a stretched PNG.

Open `index.html` to see it. `preview.png` shows three strips at their
natural widths.

## Files

| File | What it is |
|---|---|
| `tape.js` | The generator. No dependencies. Works in the browser and in Node. |
| `tape.css` | Required layer styles plus an example nav. |
| `index.html` | Self-contained demo (js + css inlined). Open it directly. |
| `tape-*.svg` | Pre-rendered strips, in case you want static assets. |

## Quick start

```html
<link rel="stylesheet" href="tape.css">

<nav aria-label="Primary">
  <ul class="tape-nav">
    <li><a class="tape-nav__link" data-tape href="/publications">
      <span class="tape-nav__label">publications</span></a></li>
    <li><a class="tape-nav__link" data-tape href="/projects">
      <span class="tape-nav__label">projects</span></a></li>
    <li><a class="tape-nav__link" data-tape href="/misc">
      <span class="tape-nav__label">misc</span></a></li>
  </ul>
</nav>

<script src="tape.js"></script>
```

Any element with `data-tape` gets a tape drawn behind it on load. A
ResizeObserver redraws it when the width changes, and it redraws once more
after webfonts land. Elements that start hidden (a collapsed mobile menu)
draw themselves the moment they get a size.

## Per-element options

```html
<a data-tape
   data-tape-paper="#eddfc2"
   data-tape-crinkle="1.5"
   data-tape-grain="0.6"
   data-tape-seed="cv">…</a>
```

## API

```js
Tape.toSVG({ width, height, seed })   // SVG markup as a string
Tape.dataURI({ width, height, seed }) // ready for CSS url()
Tape.mount(element, options)          // draw behind one element, keep in sync
Tape.init('[data-tape]', options)     // draw behind many
```

| Option | Default | Notes |
|---|---|---|
| `width` / `height` | `240` / `64` | Artwork size in px, shadow padding included. |
| `seed` | `1` | Number or string. Same seed, same strip, every reload. |
| `paper` | `#f7f1e0` | Tape body colour. |
| `shade` / `light` | `#d9cfb2` / `#fffdf5` | Crease shadow and highlight. |
| `opacity` | `0.96` | Tape is slightly translucent, like the real thing. |
| `grain` | `1` | Paper fibre strength, 0–1.5. |
| `crinkle` | `1` | Wrinkle strength, 0–1.5. |
| `shadow` | `true` | Cast shadow under the strip. |
| `endWidth` | `16` | How wide the torn end zone is. |

## Exporting static files

```js
const fs = require('fs');
const Tape = require('./tape.js');
fs.writeFileSync('tape-cv.svg', Tape.toSVG({ width: 96, height: 52, seed: 'cv' }));
```

For a PNG, run the SVG through a rasteriser such as `@resvg/resvg-js`,
`rsvg-convert`, or `sharp`. SVG is preferable here — the texture stays sharp
at any zoom or pixel density.

## Notes

- Text must sit above the artwork. Keep labels in a child element (the
  example uses `.tape-nav__label`); `tape.css` handles the stacking.
- The tape layer is `aria-hidden` and `pointer-events: none`, so it never
  interferes with links or screen readers.
- If you inline `tape.js` into an HTML page rather than linking it, escape
  any `</script` sequences — that is what breaks inlined scripts.
- Wrinkles and grain use SVG filters. They render in every current browser,
  but on very long strips (1000px+) consider lowering `grain` for paint cost.
