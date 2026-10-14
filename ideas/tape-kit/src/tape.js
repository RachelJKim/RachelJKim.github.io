/* tape.js — procedural masking-tape graphics.

   Ported from ideas/tape-kit/tape.js. That file is a standalone UMD script that
   also mounts itself onto [data-tape] elements; here React owns mounting (see
   components/TapeLink.jsx), so only the generator comes across.

   A strip is torn to whatever width it is asked for, so a short label ("misc")
   and a long one ("publications") both get real hand-ripped ends instead of one
   stretched PNG. Same seed → same strip, every reload. */

/* ---------------- deterministic randomness ---------------- */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hashString(str) {
  let h = 2166136261 >>> 0
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/* The kit's palette is warm masking tape (#f7f1e0 body, #d9cfb2 creases, olive sheen,
   brown shadow). The home scene is cool — white desk, black ink, blue-ruled paper —
   and next to it the warm strips read as yellowed. So the defaults here are retuned
   to a cool grey-blue tape: same values, shifted off the yellow axis onto the blue
   one. Pass the warm ones back in per strip if a page ever wants them. */
export const DEFAULTS = {
  width: 240,           // full artwork width in px
  height: 64,           // full artwork height in px (includes shadow padding)
  seed: 1,              // number or string
  paper: '#eceff3',     // tape body
  shade: '#bfc8d2',     // creases / edge shading
  light: '#fdfeff',     // crease highlights
  sheen: '#7d8b99',     // bottom of the top-to-bottom sheen gradient
  shadowColor: '#39434e', // cast shadow under the strip
  opacity: 0.96,
  grain: 1,             // 0–1.5 paper fibre strength
  crinkle: 1,           // 0–1.5 wrinkle strength
  shadow: true,         // cast shadow under the strip
  padY: null,           // vertical breathing room for the shadow (auto from height)
  endWidth: 16,         // how wide the torn end zone is
}

const n = (v) => Math.round(v * 100) / 100
const ptsToPath = (pts, cmd) =>
  pts.map((p, i) => (i === 0 ? cmd : 'L') + n(p[0]) + ' ' + n(p[1])).join('')

/* ---------------- outline ---------------- */

// A hand-torn end: mostly vertical, with sawtooth nicks and the odd deep bite
// where the paper fibres gave way.
function tornEdge(rnd, baseX, yTop, yBot, amp, dir, lo, hi) {
  const clamp = (v) => Math.max(lo, Math.min(hi, v))
  const pts = []
  let x = baseX + (rnd() * 2 - 1) * amp * 0.35
  let y = yTop
  pts.push([clamp(x), y])
  let guard = 0
  while (y < yBot - 0.5 && guard++ < 200) {
    y = Math.min(yBot, y + Math.max(2.4, (0.45 + rnd() * 1.25) * amp * 1.15))
    x += (rnd() * 2 - 1) * amp * 0.8   // the tear wanders
    x += (baseX - x) * 0.3             // but keeps coming back to the edge
    if (rnd() < 0.13) x += dir * amp * (0.7 + rnd() * 0.9) // fibres let go
    pts.push([clamp(x), y])
  }
  pts[pts.length - 1][1] = yBot
  return pts
}

// Long edges: near-straight, with fibre wobble and one optional "step" where the
// tape folded back on itself.
function longEdge(rnd, from, to, wobble, stepMax) {
  const span = to[0] - from[0]
  const steps = Math.max(4, Math.round(span / 14))
  const bowFreq = 1.1 + rnd() * 0.5      // one smooth bow per edge
  const bowPhase = rnd() * Math.PI
  const bowDir = rnd() < 0.5 ? -1 : 1
  const stepAt = stepMax > 0 && rnd() < 0.75 ? 1 + Math.floor(rnd() * (steps - 2)) : -1
  const stepDy = (0.45 + rnd() * 0.55) * stepMax * (rnd() < 0.65 ? 1 : -1)
  const pts = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const x = from[0] + span * t
    let y = from[1] + (to[1] - from[1]) * t
    y += Math.sin(bowPhase + t * Math.PI * bowFreq) * wobble * 0.9 * bowDir // gentle bow
    y += (rnd() * 2 - 1) * wobble * 0.5                                     // fibre noise
    if (stepAt >= 0 && i >= stepAt) y += stepDy
    pts.push([x, y])
  }
  return pts
}

function buildOutline(rnd, o) {
  const yTop = o.padY + rnd() * 1.2
  const yBot = o.height - o.padY - rnd() * 1.2
  const amp = Math.min(o.endWidth * 0.42, o.width * 0.05)
  const leftX = o.endWidth * 0.5
  const rightX = o.width - o.endWidth * 0.5

  const left = tornEdge(rnd, leftX, yTop, yBot, amp, -1, 1.2, leftX + amp * 1.2)
  const right = tornEdge(rnd, rightX, yTop, yBot, amp, 1, rightX - amp * 1.2, o.width - 1.2)
  const bodyH = yBot - yTop
  const wobble = Math.max(0.9, Math.min(2.2, bodyH * 0.045))
  const stepMax = Math.min(bodyH * 0.13, o.padY * 0.62)
  const top = longEdge(rnd, [left[0][0], yTop], [right[0][0], yTop], wobble, 0)
  const bottom = longEdge(rnd, [left[left.length - 1][0], yBot], [right[right.length - 1][0], yBot], wobble, stepMax)

  const d =
    ptsToPath(top, 'M') +
    ptsToPath(right.slice(1), 'L') +
    ptsToPath(bottom.slice().reverse().slice(1), 'L') +
    ptsToPath(left.slice().reverse().slice(1), 'L') +
    'Z'

  return { d, yTop, yBot, x0: leftX, x1: rightX }
}

/* ---------------- wrinkles ----------------
   Diagonal folds + vertical seams: the same vocabulary as a real strip pulled off
   the roll at an angle. */
function crinkles(rnd, o, box, uid) {
  if (o.crinkle <= 0) return ''
  const h = box.yBot - box.yTop
  const inner = box.x1 - box.x0
  const count = Math.max(2, Math.round(inner / 95) + 1)
  let out = ''

  for (let i = 0; i < count; i++) {
    const x = box.x0 + inner * ((i + 0.35 + rnd() * 0.4) / count)
    const lean = (rnd() * 2 - 1) * h * 0.85
    const bow = (rnd() * 2 - 1) * h * 0.35
    const y0 = box.yTop - 3, y1 = box.yBot + 3
    const d = `M${n(x)} ${n(y0)}Q${n(x + lean * 0.35 + bow)} ${n(y0 + h * 0.5)} ${n(x + lean)} ${n(y1)}`
    const w = 1.2 + rnd() * 2.6
    out += `<path d="${d}" fill="none" stroke="${o.light}" stroke-width="${n(w)}" stroke-linecap="round" opacity="${n(0.8 * o.crinkle)}" filter="url(#tp-soft-${uid})"/>`
    out += `<path d="${d}" fill="none" stroke="${o.shade}" stroke-width="${n(w * 1.5)}" stroke-linecap="round" opacity="${n(0.5 * o.crinkle)}" filter="url(#tp-soft-${uid})" transform="translate(${n(2 + rnd() * 3)} 0)"/>`
  }

  // vertical creases where the tape was pinched
  const seams = 1 + Math.floor(rnd() * 2)
  for (let s = 0; s < seams; s++) {
    const sx = box.x0 + inner * (0.2 + rnd() * 0.6)
    out += `<path d="M${n(sx)} ${n(box.yTop - 2)}L${n(sx + (rnd() * 2 - 1) * 3)} ${n(box.yBot + 2)}" fill="none" stroke="${o.shade}" stroke-width="1.6" opacity="${n(0.42 * o.crinkle)}" filter="url(#tp-soft-${uid})"/>`
    out += `<path d="M${n(sx - 2.4)} ${n(box.yTop - 2)}L${n(sx - 2.4 + (rnd() * 2 - 1) * 3)} ${n(box.yBot + 2)}" fill="none" stroke="${o.light}" stroke-width="1.2" opacity="${n(0.75 * o.crinkle)}" filter="url(#tp-soft-${uid})"/>`
  }
  return out
}

/* ---------------- the strip, as SVG markup ---------------- */
export function toSVG(options) {
  // Skip undefined rather than spreading `options` wholesale: callers pass optional
  // props straight through, and `{paper: undefined}` would otherwise beat the default
  // and paint the strip with fill="undefined" — which browsers render black.
  const o = { ...DEFAULTS }
  for (const [k, v] of Object.entries(options || {})) if (v !== undefined) o[k] = v
  o.width = Math.max(o.endWidth * 2 + 20, Math.round(o.width))
  o.height = Math.max(24, Math.round(o.height))
  if (o.padY == null) o.padY = Math.max(3.5, Math.min(9, o.height * 0.12))
  o.endWidth = Math.min(o.endWidth, o.width * 0.28)

  const seedNum = typeof o.seed === 'string' ? hashString(o.seed) : (o.seed >>> 0)
  const rnd = mulberry32(seedNum || 1)
  // Filter ids must be unique per rendered strip or the browser reuses the first
  // one's result — the width is in the id because the strip is redrawn on resize.
  const uid = seedNum.toString(36) + '-' + o.width

  const box = buildOutline(rnd, o)
  const noiseSeed = seedNum % 9999

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${o.width} ${o.height}" width="${o.width}" height="${o.height}" preserveAspectRatio="none" role="presentation" focusable="false" class="tape-svg">`

  svg += '<defs>'
  // paper fibre: stretched horizontally, like a wound roll
  svg += `<filter id="tp-grain-${uid}" x="-5%" y="-20%" width="110%" height="140%">` +
    `<feTurbulence type="fractalNoise" baseFrequency="0.014 0.28" numOctaves="5" seed="${noiseSeed}" result="n"/>` +
    '<feColorMatrix in="n" type="saturate" values="0"/>' +
    `<feComponentTransfer><feFuncA type="linear" slope="${n(0.34 * o.grain)}" intercept="0"/></feComponentTransfer>` +
    '</filter>'
  // fine speckle so it does not read as a flat gradient
  svg += `<filter id="tp-speck-${uid}" x="-5%" y="-20%" width="110%" height="140%">` +
    `<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="${(noiseSeed + 41) % 9999}" result="n"/>` +
    '<feColorMatrix in="n" type="saturate" values="0"/>' +
    `<feComponentTransfer><feFuncA type="linear" slope="${n(0.16 * o.grain)}"/></feComponentTransfer>` +
    '</filter>'
  svg += `<filter id="tp-soft-${uid}" x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="1.5"/></filter>`
  svg += `<filter id="tp-drop-${uid}" x="-15%" y="-30%" width="130%" height="170%">` +
    `<feDropShadow dx="0" dy="2" stdDeviation="2.6" flood-color="${o.shadowColor}" flood-opacity="0.28"/></filter>`
  svg += `<linearGradient id="tp-sheen-${uid}" x1="0" y1="0" x2="0" y2="1">` +
    '<stop offset="0" stop-color="#ffffff" stop-opacity="0.4"/>' +
    '<stop offset="0.42" stop-color="#ffffff" stop-opacity="0.05"/>' +
    `<stop offset="1" stop-color="${o.sheen}" stop-opacity="0.12"/></linearGradient>`
  svg += `<clipPath id="tp-clip-${uid}"><path d="${box.d}"/></clipPath>`
  svg += '</defs>'

  svg += `<g opacity="${o.opacity}">`
  if (o.shadow) svg += `<path d="${box.d}" fill="${o.paper}" filter="url(#tp-drop-${uid})"/>`
  svg += `<path d="${box.d}" fill="${o.paper}"/>`

  svg += `<g clip-path="url(#tp-clip-${uid})">`
  svg += crinkles(rnd, o, box, uid)
  svg += `<rect x="0" y="0" width="${o.width}" height="${o.height}" fill="url(#tp-sheen-${uid})"/>`
  // shading pushed inside the outline: lit along the top, shadowed along the bottom
  svg += `<path d="${box.d}" fill="none" stroke="${o.shade}" stroke-width="6" opacity="0.5" filter="url(#tp-soft-${uid})" transform="translate(0 -3.5)"/>`
  svg += `<path d="${box.d}" fill="none" stroke="${o.light}" stroke-width="4.5" opacity="0.85" filter="url(#tp-soft-${uid})" transform="translate(0 3)"/>`
  if (o.grain > 0) {
    svg += '<g style="mix-blend-mode:multiply">' +
      `<rect x="0" y="0" width="${o.width}" height="${o.height}" filter="url(#tp-grain-${uid})"/>` +
      `<rect x="0" y="0" width="${o.width}" height="${o.height}" filter="url(#tp-speck-${uid})"/>` +
      '</g>'
  }
  svg += '</g>'

  // torn edges are slightly translucent, like fibres pulling apart
  svg += `<path d="${box.d}" fill="none" stroke="${o.shade}" stroke-opacity="0.55" stroke-width="0.9"/>`
  svg += '</g></svg>'

  return svg
}

export function dataURI(options) {
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(toSVG(options))
}
