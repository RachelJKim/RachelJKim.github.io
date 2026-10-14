/*!
 * tape.js — procedural masking-tape graphics
 * Generates a torn-paper tape strip as inline SVG at any width,
 * so a nav label can be short ("Misc") or long ("Publications")
 * and the torn ends still look hand-ripped instead of stretched.
 *
 * Browser:  load with a plain script tag  ->  window.Tape
 * Node:     const Tape = require('./tape.js')
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.Tape = api;
})(typeof self !== 'undefined' ? self : null, function () {
  'use strict';

  /* ---------------------------------------------------------------
   * Deterministic randomness: same seed -> same tape, every reload.
   * ------------------------------------------------------------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashString(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  var DEFAULTS = {
    width: 240,        // full artwork width in px
    height: 64,        // full artwork height in px (includes shadow padding)
    seed: 1,           // number or string
    paper: '#f7f1e0',  // tape body
    shade: '#d9cfb2',  // creases / edge shading
    light: '#fffdf5',  // crease highlights
    opacity: 0.96,
    grain: 1,          // 0 – 1.5 paper fibre strength
    crinkle: 1,        // 0 – 1.5 wrinkle strength
    shadow: true,      // cast shadow under the strip
    padY: null,        // vertical breathing room for the shadow (auto from height)
    endWidth: 16       // how wide the torn end zone is
  };

  function assign(target, src) {
    for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) target[k] = src[k];
    return target;
  }

  function n(v) { return Math.round(v * 100) / 100; }
  function ptsToPath(pts, cmd) {
    var d = '';
    for (var i = 0; i < pts.length; i++) d += (i === 0 ? cmd : 'L') + n(pts[i][0]) + ' ' + n(pts[i][1]);
    return d;
  }

  /* ---------------------------------------------------------------
   * Outline
   * ------------------------------------------------------------- */

  // A hand-torn end: mostly vertical, with sawtooth nicks and the odd
  // deep bite where the paper fibres gave way.
  function tornEdge(rnd, baseX, yTop, yBot, amp, dir, lo, hi) {
    function clamp(v) { return Math.max(lo, Math.min(hi, v)); }
    var pts = [];
    var x = baseX + (rnd() * 2 - 1) * amp * 0.35;
    var y = yTop;
    pts.push([clamp(x), y]);
    var guard = 0;
    while (y < yBot - 0.5 && guard++ < 200) {
      y = Math.min(yBot, y + Math.max(2.4, (0.45 + rnd() * 1.25) * amp * 1.15));
      x += (rnd() * 2 - 1) * amp * 0.8;   // the tear wanders
      x += (baseX - x) * 0.3;             // but keeps coming back to the edge
      if (rnd() < 0.13) x += dir * amp * (0.7 + rnd() * 0.9); // fibres let go
      pts.push([clamp(x), y]);
    }
    pts[pts.length - 1][1] = yBot;
    return pts;
  }

  // Long edges: near-straight, with fibre wobble and one optional
  // "step" where the tape folded back on itself.
  function longEdge(rnd, from, to, wobble, stepMax) {
    var span = to[0] - from[0];
    var steps = Math.max(4, Math.round(span / 14));
    var bowFreq = 1.1 + rnd() * 0.5;      // one smooth bow per edge
    var bowPhase = rnd() * Math.PI;
    var bowDir = rnd() < 0.5 ? -1 : 1;
    var stepAt = stepMax > 0 && rnd() < 0.75 ? 1 + Math.floor(rnd() * (steps - 2)) : -1;
    var stepDy = (0.45 + rnd() * 0.55) * stepMax * (rnd() < 0.65 ? 1 : -1);
    var pts = [];
    for (var i = 0; i <= steps; i++) {
      var t = i / steps;
      var x = from[0] + span * t;
      var y = from[1] + (to[1] - from[1]) * t;
      y += Math.sin(bowPhase + t * Math.PI * bowFreq) * wobble * 0.9 * bowDir; // gentle bow
      y += (rnd() * 2 - 1) * wobble * 0.5;                             // fibre noise
      if (stepAt >= 0 && i >= stepAt) y += stepDy;
      pts.push([x, y]);
    }
    return pts;
  }

  function buildOutline(rnd, o) {
    var yTop = o.padY + rnd() * 1.2;
    var yBot = o.height - o.padY - rnd() * 1.2;
    var amp = Math.min(o.endWidth * 0.42, o.width * 0.05);
    var leftX = o.endWidth * 0.5;
    var rightX = o.width - o.endWidth * 0.5;

    var left = tornEdge(rnd, leftX, yTop, yBot, amp, -1, 1.2, leftX + amp * 1.2);
    var right = tornEdge(rnd, rightX, yTop, yBot, amp, 1, rightX - amp * 1.2, o.width - 1.2);
    var bodyH = yBot - yTop;
    var wobble = Math.max(0.9, Math.min(2.2, bodyH * 0.045));
    var stepMax = Math.min(bodyH * 0.13, o.padY * 0.62);
    var top = longEdge(rnd, [left[0][0], yTop], [right[0][0], yTop], wobble, 0);
    var bottom = longEdge(rnd, [left[left.length - 1][0], yBot], [right[right.length - 1][0], yBot], wobble, stepMax);

    var d =
      ptsToPath(top, 'M') +
      ptsToPath(right.slice(1), 'L') +
      ptsToPath(bottom.slice().reverse().slice(1), 'L') +
      ptsToPath(left.slice().reverse().slice(1), 'L') +
      'Z';

    return { d: d, yTop: yTop, yBot: yBot, x0: leftX, x1: rightX };
  }

  /* ---------------------------------------------------------------
   * Wrinkles: diagonal folds + vertical seams, same vocabulary as a
   * real strip pulled off the roll at an angle.
   * ------------------------------------------------------------- */
  function crinkles(rnd, o, box, uid) {
    if (o.crinkle <= 0) return '';
    var h = box.yBot - box.yTop;
    var inner = box.x1 - box.x0;
    var count = Math.max(2, Math.round(inner / 95) + 1);
    var out = '';

    for (var i = 0; i < count; i++) {
      var x = box.x0 + inner * ((i + 0.35 + rnd() * 0.4) / count);
      var lean = (rnd() * 2 - 1) * h * 0.85;
      var bow = (rnd() * 2 - 1) * h * 0.35;
      var y0 = box.yTop - 3, y1 = box.yBot + 3;
      var d = 'M' + n(x) + ' ' + n(y0) +
              'Q' + n(x + lean * 0.35 + bow) + ' ' + n(y0 + h * 0.5) + ' ' + n(x + lean) + ' ' + n(y1);
      var w = 1.2 + rnd() * 2.6;
      out += '<path d="' + d + '" fill="none" stroke="' + o.light + '" stroke-width="' + n(w) +
             '" stroke-linecap="round" opacity="' + n(0.8 * o.crinkle) + '" filter="url(#tp-soft-' + uid + ')"/>';
      out += '<path d="' + d + '" fill="none" stroke="' + o.shade + '" stroke-width="' + n(w * 1.5) +
             '" stroke-linecap="round" opacity="' + n(0.5 * o.crinkle) + '" filter="url(#tp-soft-' + uid + ')" transform="translate(' + n(2 + rnd() * 3) + ' 0)"/>';
    }

    // vertical creases where the tape was pinched
    var seams = 1 + Math.floor(rnd() * 2);
    for (var s = 0; s < seams; s++) {
      var sx = box.x0 + inner * (0.2 + rnd() * 0.6);
      out += '<path d="M' + n(sx) + ' ' + n(box.yTop - 2) + 'L' + n(sx + (rnd() * 2 - 1) * 3) + ' ' + n(box.yBot + 2) +
             '" fill="none" stroke="' + o.shade + '" stroke-width="1.6" opacity="' + n(0.42 * o.crinkle) +
             '" filter="url(#tp-soft-' + uid + ')"/>';
      out += '<path d="M' + n(sx - 2.4) + ' ' + n(box.yTop - 2) + 'L' + n(sx - 2.4 + (rnd() * 2 - 1) * 3) + ' ' + n(box.yBot + 2) +
             '" fill="none" stroke="' + o.light + '" stroke-width="1.2" opacity="' + n(0.75 * o.crinkle) +
             '" filter="url(#tp-soft-' + uid + ')"/>';
    }
    return out;
  }

  /* ---------------------------------------------------------------
   * Main: SVG markup as a string
   * ------------------------------------------------------------- */
  function toSVG(options) {
    var o = assign(assign({}, DEFAULTS), options || {});
    o.width = Math.max(o.endWidth * 2 + 20, Math.round(o.width));
    o.height = Math.max(24, Math.round(o.height));
    if (o.padY == null) o.padY = Math.max(3.5, Math.min(9, o.height * 0.12));
    o.endWidth = Math.min(o.endWidth, o.width * 0.28);

    var seedNum = typeof o.seed === 'string' ? hashString(o.seed) : (o.seed >>> 0);
    var rnd = mulberry32(seedNum || 1);
    var uid = seedNum.toString(36) + '-' + o.width;

    var box = buildOutline(rnd, o);
    var noiseSeed = seedNum % 9999;

    var svg = '';
    svg += '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + o.width + ' ' + o.height + '" ' +
           'width="' + o.width + '" height="' + o.height + '" preserveAspectRatio="none" ' +
           'role="presentation" focusable="false" class="tape-svg">';

    svg += '<defs>';
    // paper fibre: stretched horizontally, like a wound roll
    svg += '<filter id="tp-grain-' + uid + '" x="-5%" y="-20%" width="110%" height="140%">' +
           '<feTurbulence type="fractalNoise" baseFrequency="0.014 0.28" numOctaves="5" seed="' + noiseSeed + '" result="n"/>' +
           '<feColorMatrix in="n" type="saturate" values="0"/>' +
           '<feComponentTransfer><feFuncA type="linear" slope="' + n(0.34 * o.grain) + '" intercept="0"/></feComponentTransfer>' +
           '</filter>';
    // fine speckle so it does not read as a flat gradient
    svg += '<filter id="tp-speck-' + uid + '" x="-5%" y="-20%" width="110%" height="140%">' +
           '<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="' + ((noiseSeed + 41) % 9999) + '" result="n"/>' +
           '<feColorMatrix in="n" type="saturate" values="0"/>' +
           '<feComponentTransfer><feFuncA type="linear" slope="' + n(0.16 * o.grain) + '"/></feComponentTransfer>' +
           '</filter>';
    svg += '<filter id="tp-soft-' + uid + '" x="-20%" y="-30%" width="140%" height="160%">' +
           '<feGaussianBlur stdDeviation="1.5"/></filter>';
    svg += '<filter id="tp-drop-' + uid + '" x="-15%" y="-30%" width="130%" height="170%">' +
           '<feDropShadow dx="0" dy="2" stdDeviation="2.6" flood-color="#4b4334" flood-opacity="0.28"/></filter>';
    svg += '<linearGradient id="tp-sheen-' + uid + '" x1="0" y1="0" x2="0" y2="1">' +
           '<stop offset="0" stop-color="#ffffff" stop-opacity="0.4"/>' +
           '<stop offset="0.42" stop-color="#ffffff" stop-opacity="0.05"/>' +
           '<stop offset="1" stop-color="#8d8158" stop-opacity="0.12"/></linearGradient>';
    svg += '<clipPath id="tp-clip-' + uid + '"><path d="' + box.d + '"/></clipPath>';
    svg += '</defs>';

    svg += '<g opacity="' + o.opacity + '">';
    if (o.shadow) svg += '<path d="' + box.d + '" fill="' + o.paper + '" filter="url(#tp-drop-' + uid + ')"/>';
    svg += '<path d="' + box.d + '" fill="' + o.paper + '"/>';

    svg += '<g clip-path="url(#tp-clip-' + uid + ')">';
    svg += crinkles(rnd, o, box, uid);
    svg += '<rect x="0" y="0" width="' + o.width + '" height="' + o.height + '" fill="url(#tp-sheen-' + uid + ')"/>';
    // shading pushed inside the outline: lit along the top, shadowed along the bottom
    svg += '<path d="' + box.d + '" fill="none" stroke="' + o.shade + '" stroke-width="6" opacity="0.5" ' +
           'filter="url(#tp-soft-' + uid + ')" transform="translate(0 -3.5)"/>';
    svg += '<path d="' + box.d + '" fill="none" stroke="' + o.light + '" stroke-width="4.5" opacity="0.85" ' +
           'filter="url(#tp-soft-' + uid + ')" transform="translate(0 3)"/>';
    if (o.grain > 0) {
      svg += '<g style="mix-blend-mode:multiply">' +
             '<rect x="0" y="0" width="' + o.width + '" height="' + o.height + '" filter="url(#tp-grain-' + uid + ')"/>' +
             '<rect x="0" y="0" width="' + o.width + '" height="' + o.height + '" filter="url(#tp-speck-' + uid + ')"/>' +
             '</g>';
    }
    svg += '</g>';

    // torn edges are slightly translucent, like fibres pulling apart
    svg += '<path d="' + box.d + '" fill="none" stroke="' + o.shade + '" stroke-opacity="0.55" stroke-width="0.9"/>';
    svg += '</g></svg>';

    return svg;
  }

  function dataURI(options) {
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(toSVG(options));
  }

  /* ---------------------------------------------------------------
   * DOM helpers
   * ------------------------------------------------------------- */
  var hasDOM = typeof document !== 'undefined';

  // Draws a tape behind an element and keeps it in sync with its size.
  function mount(el, options) {
    if (!hasDOM || !el) return null;
    var opts = assign({}, options || {});
    if (opts.seed == null) opts.seed = (el.dataset && el.dataset.tapeSeed) || el.textContent.trim() || 'tape';

    var layer = el.querySelector(':scope > .tape-layer');
    if (!layer) {
      layer = document.createElement('span');
      layer.className = 'tape-layer';
      layer.setAttribute('aria-hidden', 'true');
      el.insertBefore(layer, el.firstChild);
    }
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';

    var last = 0;
    function render() {
      var r = el.getBoundingClientRect();
      var w = Math.round(r.width) || el.offsetWidth;
      var h = Math.round(r.height) || el.offsetHeight;
      if (!w || !h) return; // hidden for now; ResizeObserver redraws when it appears
      if (Math.abs(w - last) < 2 && layer.firstChild) return;
      last = w;
      layer.innerHTML = toSVG(assign(assign({}, opts), { width: w, height: h }));
    }

    render();
    if (typeof ResizeObserver !== 'undefined') {
      var ro = new ResizeObserver(render);
      ro.observe(el);
      el._tapeObserver = ro;
    } else {
      window.addEventListener('resize', render);
    }
    // webfonts change the measured width, so redraw once they land
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(render);
    return { update: render, destroy: function () { if (el._tapeObserver) el._tapeObserver.disconnect(); layer.remove(); } };
  }

  function init(selector, options) {
    if (!hasDOM) return [];
    var nodes = document.querySelectorAll(selector || '[data-tape]');
    return Array.prototype.map.call(nodes, function (el) {
      var o = assign({}, options || {});
      if (el.dataset.tapePaper) o.paper = el.dataset.tapePaper;
      if (el.dataset.tapeCrinkle) o.crinkle = parseFloat(el.dataset.tapeCrinkle);
      if (el.dataset.tapeGrain) o.grain = parseFloat(el.dataset.tapeGrain);
      return mount(el, o);
    });
  }

  if (hasDOM) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { init(); });
    } else {
      init();
    }
  }

  return { toSVG: toSVG, dataURI: dataURI, mount: mount, init: init, defaults: DEFAULTS };
});
