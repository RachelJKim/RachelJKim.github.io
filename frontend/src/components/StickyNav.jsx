import { Link } from 'react-router-dom'
import '../styles/sticky-nav.css'

/* StickyNav — one nav destination on a sticky memo stuck to the notes paper.

   Unlike the tape strips it replaced, the memo is a fixed piece of artwork, so the
   label does NOT get to set the width: each memo is sized by the scene (widthCqw)
   and the type is sized separately (fontCqw), the same split the CV polaroid uses.
   That keeps the three memos the same size whether the word is "publications" or
   "misc" — which is what the wireframe shows.

   The artwork's own aspect ratio drives the height. Each memo keeps the drop shadow it
   was photographed with, so the image is bigger than the paper and the paper is not in
   its middle — hence the colour class, which tells the CSS where that memo's paper
   actually sits. */

const ART = {
  green: '/images/home/stickymemo-green.png',
  pink: '/images/home/stickymemo-pink.png',
  yellow: '/images/home/stickymemo-yellow.png',
}

export default function StickyNav({ to, label, color = 'yellow', className = '', ...rest }) {
  const c = color in ART ? color : 'yellow'
  return (
    <Link className={`sticky-nav sticky-nav--${c} ${className}`} to={to} {...rest}>
      <img className="sticky-nav-art" src={ART[c]} alt="" draggable="false" />
      <span className="sticky-nav-label">{label}</span>
    </Link>
  )
}
