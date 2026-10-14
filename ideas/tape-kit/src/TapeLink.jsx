import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { toSVG } from '../lib/tape'
import '../styles/tape.css'

/* TapeLink — a nav link sitting on a torn strip of masking tape.

   The strip is generated at the element's real pixel size rather than stretched
   from one asset: that is the point of the tape kit, since a torn end that has
   been scaled 3× stops looking torn. So it is redrawn whenever the element's
   width changes (the whole home scene scales with the window) and once more when
   webfonts land, because the label's metrics move the box.

   Sizing is the caller's job — this component reads whatever box the CSS gives it
   and draws to fit. `seed` decides which tear it gets: same seed, same strip on
   every reload, so the composition Rachel tunes in /?edit is the one that ships. */
export default function TapeLink({
  to,
  label,
  seed,
  className = '',
  paper,
  crinkle,
  grain,
  children,
  ...rest
}) {
  const ref = useRef(null)
  const [svg, setSvg] = useState('')

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let last = 0
    const draw = () => {
      // offsetWidth, not the bounding rect: the strips are rotated on the desk and
      // a rotated rect is correspondingly inflated.
      const w = el.offsetWidth
      const h = el.offsetHeight
      if (!w || !h) return                    // not laid out yet; the observer will call back
      if (Math.abs(w - last) < 2) return      // sub-pixel resize noise — the tear wouldn't change
      last = w
      setSvg(toSVG({ width: w, height: h, seed: seed ?? label, paper, crinkle, grain }))
    }
    draw()
    const ro = new ResizeObserver(draw)
    ro.observe(el)
    document.fonts?.ready.then(draw).catch(() => {})
    return () => ro.disconnect()
  }, [crinkle, grain, label, paper, seed])

  return (
    <Link ref={ref} className={`tape-link ${className}`} to={to} {...rest}>
      {/* Generated markup, not user content: `toSVG` builds the whole string from
          numbers it computed itself. aria-hidden + pointer-events:none in tape.css,
          so it never comes between the reader and the link. */}
      <span className="tape-layer" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
      {children ?? <span className="tape-label">{label}</span>}
    </Link>
  )
}
