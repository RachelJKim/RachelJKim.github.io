#!/usr/bin/env python3
"""Turn a sticky memo photographed on white into a web asset that keeps its shadow.

    python3 cutout.py pink yellow green
    python3 cutout.py --out ../../frontend/public/images/home pink

Reads ./stickymemo-<name>.png and writes stickymemo-<name>.png to --out (default:
alongside, with a -cut suffix so nothing is clobbered by accident).

Why this is not a one-liner
---------------------------
The shots are lit on white paper, so a plain white-key gives you one of two bad
assets: key softly and the drop shadow goes with the backdrop, key hard and the
shadow survives as an opaque white slab that only ever looks right on a white page.

Instead, treat the photo as something already composited over white and invert it:

    observed = a*src + (1-a)*255        =>   a = 1 - min(r,g,b)/255

A soft grey shadow comes back as dark pixels at low alpha, and re-compositing the
result over white is pixel-exact — it looks exactly like the photograph, but the
ruled lines of the page underneath now show through the shadow.

Three corrections on top of that, each of which cost a pass to find:

  * The memo body is a solid object, not a translucent one, so a mask forces it fully
    opaque. The mask keys on saturation AND brightness: a coloured memo casts a
    COLOURED shadow, so saturation alone lumps the two together and the shadow comes
    out opaque again. Brightness is what separates them (memo V ~245, shadow V ~180).

  * That mask is dilated before use. A lit paper edge photographs as near-white, which
    the mask misses; without the dilation the rim inverts to alpha~0 and leaves a
    transparent hairline all the way round the memo.

  * Everything outside a box around the memo is discarded. The inversion is
    indiscriminate — it resurrects every mark on the backdrop, and these shots have a
    sliver of the neighbouring memo in frame.

The memo is also levelled first (they were shot at 7-8 degrees), so the label the site
puts on top sits straight and all the tilt comes from `rot` in data/homeScene.js.

Needs ImageMagick 7 (`magick`) on PATH. No Python dependencies.
"""

import argparse
import math
import pathlib
import subprocess
import sys

# px of backdrop kept around the memo, to leave room for the shadow: l, t, r, b
SHADOW_ROOM = (6, 6, 70, 70)
SAT_THRESHOLD = '12%'      # above this chroma = coloured (memo or its shadow)
VAL_THRESHOLD = '84%'      # above this brightness = the paper, not the shadow
OUT_WIDTH = 720            # ~3x the largest size a memo is drawn at


def magick(*args, stdin=None):
    return subprocess.run(['magick', *args], capture_output=True, check=True,
                          input=stdin).stdout


def size(path):
    return [int(v) for v in magick(str(path), '-format', '%w %h', 'info:').split()]


def body_mask(path, dilate=False):
    """8-bit mask of the memo's paper: saturated AND bright, largest blob only."""
    args = [
        '-write', 'mpr:src', '+delete',
        '(', 'mpr:src', '-colorspace', 'HSB', '-channel', 'G', '-separate', '+channel',
             '-blur', '0x1.5', '-threshold', SAT_THRESHOLD, ')',
        '(', 'mpr:src', '-colorspace', 'HSB', '-channel', 'B', '-separate', '+channel',
             '-blur', '0x1.5', '-threshold', VAL_THRESHOLD, ')',
        '-compose', 'Multiply', '-composite',
        '-morphology', 'Close', 'Disk:3',
        '-define', 'connected-components:area-threshold=20000',
        '-define', 'connected-components:mean-color=true',
        '-connected-components', '8',
    ]
    if dilate:
        args += ['-morphology', 'Dilate', 'Disk:2', '-blur', '0x1']
    return magick(str(path), '-alpha', 'off', *args, '-depth', '8', 'gray:-')


def tilt_degrees(path):
    """Least-squares slope of the memo's top edge."""
    w, h = size(path)
    raw = body_mask(path)
    tops = {}
    for x in range(w):
        for y in range(h):
            if raw[y * w + x] > 127:
                tops[x] = y
                break
    xs = sorted(tops)
    if len(xs) < 50:
        return 0.0
    lo, hi = xs[0], xs[-1]
    span = hi - lo
    # middle 60% only: the short left and right ends of the strip are not the top edge
    pts = [(x, tops[x]) for x in xs if lo + 0.2 * span <= x <= lo + 0.8 * span]
    mx = sum(p[0] for p in pts) / len(pts)
    my = sum(p[1] for p in pts) / len(pts)
    num = sum((p[0] - mx) * (p[1] - my) for p in pts)
    den = sum((p[0] - mx) ** 2 for p in pts)
    return math.degrees(math.atan2(num, den)) if den else 0.0


def process(src, dst, tmp):
    # 1. level it. The rotation's padding is filled WHITE, not left transparent: the
    #    inversion below reads transparent as RGB 0,0,0 and would turn the corners into
    #    opaque black.
    flat = ['-background', 'white', '-alpha', 'remove', '-alpha', 'off']
    lvl = tmp / f'lvl-{src.stem}.png'
    magick(str(src), *flat, str(lvl))
    angle = tilt_degrees(lvl)
    magick(str(lvl), *flat, '-rotate', f'{-angle}', '+repage', *flat, str(lvl))

    # 2. invert the white compositing, forcing the paper opaque and dropping strays
    w, h = size(lvl)
    rgb = magick(str(lvl), '-alpha', 'off', '-depth', '8', 'rgb:-')
    hard = body_mask(lvl)
    soft = body_mask(lvl, dilate=True)

    xs = [i % w for i in range(w * h) if hard[i] > 127]
    ys = [i // w for i in range(w * h) if hard[i] > 127]
    if not xs:
        sys.exit(f'{src.name}: no memo found — check SAT/VAL thresholds')
    bx0, bx1, by0, by1 = min(xs), max(xs), min(ys), max(ys)
    x0 = max(0, bx0 - SHADOW_ROOM[0]);      y0 = max(0, by0 - SHADOW_ROOM[1])
    x1 = min(w - 1, bx1 + SHADOW_ROOM[2]);  y1 = min(h - 1, by1 + SHADOW_ROOM[3])

    out = bytearray(w * h * 4)
    for i in range(w * h):
        x, y = i % w, i // w
        if not (x0 <= x <= x1 and y0 <= y <= y1):
            continue                                   # left fully transparent
        r, g, b = rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]
        t = soft[i] / 255.0                            # 1 on the paper, 0 off it
        m = min(r, g, b)
        a_s = (255 - m) / 255.0                        # shadow alpha, from darkness
        if a_s <= 0.002:
            sr = sg = sb = 0.0
        else:
            k = 255.0 / (255 - m)
            sr, sg, sb = (r - m) * k, (g - m) * k, (b - m) * k
        j = i * 4
        out[j]     = min(255, max(0, int(t * r + (1 - t) * sr + 0.5)))
        out[j + 1] = min(255, max(0, int(t * g + (1 - t) * sg + 0.5)))
        out[j + 2] = min(255, max(0, int(t * b + (1 - t) * sb + 0.5)))
        out[j + 3] = min(255, max(0, int((t + (1 - t) * a_s) * 255 + 0.5)))

    raw = tmp / f'raw-{src.stem}.png'
    magick('-size', f'{w}x{h}', '-depth', '8', 'rgba:-', str(raw), stdin=bytes(out))

    # 3. trim to what is left and scale down. No alpha threshold before the trim: it
    #    eats the shadow's falloff and crops the shadow away with it.
    magick(str(raw), '-bordercolor', 'none', '-trim', '+repage',
           '-resize', f'{OUT_WIDTH}x', '-strip', f'PNG32:{dst}')

    # 4. report where the PAPER sits inside the finished image. The site needs this to
    #    centre the memo's label — the image includes the shadow, so its middle is not
    #    the paper's middle. Goes into --memo-cx / --memo-cy in styles/sticky-nav.css.
    geo = magick(str(raw), '-bordercolor', 'none', '-format', '%@', 'info:').decode()
    tw, th, ox, oy = (int(v) for v in geo.replace('x', '+').split('+')[:4])
    fw, fh = size(dst)
    s = fw / tw
    print(f'{src.name}: tilt {angle:+.2f}deg -> {fw}x{fh}   '
          f'--memo-cx: {((bx0 + bx1) / 2 - ox) * s / fw * 100:.1f}%; '
          f'--memo-cy: {((by0 + by1) / 2 - oy) * s / fh * 100:.1f}%   '
          f'(paper is {(bx1 - bx0 + 1) * s / fw * 100:.1f}% of the image width)')


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('names', nargs='+', help='memo colours, e.g. pink yellow green')
    ap.add_argument('--out', help='directory to write into (default: alongside, -cut suffix)')
    args = ap.parse_args()

    here = pathlib.Path(__file__).parent
    tmp = here / '.tmp'
    tmp.mkdir(exist_ok=True)
    for name in args.names:
        src = here / f'stickymemo-{name}.png'
        if not src.exists():
            sys.exit(f'missing {src}')
        dst = (pathlib.Path(args.out) / src.name) if args.out else here / f'stickymemo-{name}-cut.png'
        process(src, dst, tmp)


if __name__ == '__main__':
    main()
